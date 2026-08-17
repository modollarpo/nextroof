// ============================================================
// NextRoof — Predictive Arrears Engine
// Analyses payment velocity, open banking signals, employment
// status and behavioural patterns to predict rent default
// 30–90 days before it happens. Triggers early interventions.
// ============================================================

import {
  Injectable, Logger, NotFoundException, BadRequestException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import Redis from 'ioredis';
import axios from 'axios';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import {
  ArrearsRiskAssessment, OpenBankingConsent, PaymentVelocitySnapshot,
  RentScheduleEntry, Tenancy, User,
} from '../common/entities/entities';
import { ConfigService } from '@nestjs/config';
import { trueLayerAuthBase, trueLayerApiBase, trueLayerRedirectUri } from '../common/utils/truelayer.util';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskSignal {
  type: string;
  score: number;   // 0-1 contribution to risk
  label: string;
  detail: string;
}

export interface ArrearsAssessmentResult {
  assessmentId: string;
  tenancyId: string;
  riskLevel: RiskLevel;
  probability30d: number;
  probability60d: number;
  probability90d: number;
  compositeScore: number;
  signals: RiskSignal[];
  recommendedAction: string;
  actionDeadline: Date;
  agentMessage: string;        // drafted message to agent
  tenantOutreachMessage: string; // drafted message to tenant
}

export interface OpenBankingTransaction {
  date: string;
  amount: number;
  currency: string;
  description: string;
  category: string;
  balance: number;
}

@Injectable()
export class ArrearsService {
  private readonly logger = new Logger(ArrearsService.name);

  constructor(
    @InjectRepository(ArrearsRiskAssessment)   private riskRepo: Repository<ArrearsRiskAssessment>,
    @InjectRepository(OpenBankingConsent)       private consentRepo: Repository<OpenBankingConsent>,
    @InjectRepository(PaymentVelocitySnapshot)  private velocityRepo: Repository<PaymentVelocitySnapshot>,
    @InjectRepository(RentScheduleEntry)        private scheduleRepo: Repository<RentScheduleEntry>,
    @InjectRepository(Tenancy)                  private tenancyRepo: Repository<Tenancy>,
    @InjectRepository(User)                     private userRepo: Repository<User>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private config: ConfigService,
    private ds: DataSource,
  ) {}

  // ── Daily risk scan across all active tenancies ─────────────
  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async dailyRiskScan(): Promise<void> {
    this.logger.log('Starting daily arrears risk scan...');
    const activeTenancies = await this.tenancyRepo.find({ where: { status: 'active' } });

    let assessed = 0, flagged = 0;
    for (const tenancy of activeTenancies) {
      try {
        const result = await this.assessTenancy(tenancy.id);
        assessed++;
        if (result.riskLevel === 'high' || result.riskLevel === 'critical') {
          flagged++;
          await this.triggerIntervention(result);
        }
      } catch (err) {
        this.logger.error(`Failed to assess tenancy ${tenancy.id}: ${err.message}`);
      }
    }
    this.logger.log(`Daily scan complete: ${assessed} assessed, ${flagged} flagged`);
  }

  // ── Assess a single tenancy ──────────────────────────────────
  async listArrears(agencyId: string, status?: string, page = 1, limit = 50) {
    const tenancies = await this.tenancyRepo.find({ where: { agencyId } });
    const tenancyIds = tenancies.map(t => t.id);
    if (tenancyIds.length === 0) return { assessments: [], total: 0 };

    let qb = this.riskRepo
      .createQueryBuilder('r')
      .where('r.tenancyId IN (:...ids)', { ids: tenancyIds });
    if (status && status !== 'all') {
      qb = qb.andWhere('r.riskLevel = :status', { status });
    }

    const [assessments, total] = await qb
      .orderBy('r.assessmentDate', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const tenancyMap = new Map(tenancies.map(t => [t.id, t]));
    return {
      assessments: assessments.map(a => {
        const t = tenancyMap.get(a.tenancyId);
        return {
          id: a.id,
          tenancyId: a.tenancyId,
          riskLevel: a.riskLevel,
          compositeScore: Number(a.compositeScore),
          probability30d: Number(a.probability30d),
          probability60d: Number(a.probability60d),
          probability90d: Number(a.probability90d),
          recommendedAction: a.recommendedAction,
          actionDeadline: a.actionDeadline,
          assessmentDate: a.assessmentDate,
          notifiedAgent: a.notifiedAgent,
          resolved: a.resolved,
          tenancy: t ? {
            id: t.id,
            propertyId: t.propertyId,
            monthlyRent: Number(t.monthlyRent),
            arrearsBalance: Number(t.arrearsBalance),
            arrearsDays: t.arrearsDays,
            status: t.status,
          } : null,
        };
      }),
      total,
    };
  }
  async assessTenancy(tenancyId: string): Promise<ArrearsAssessmentResult> {
    const cacheKey = `arrears:assessment:${tenancyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const tenancy = await this.tenancyRepo.findOne({ where: { id: tenancyId } });
    if (!tenancy) throw new NotFoundException('Tenancy not found');

    // Fetch the primary tenant
    const primaryTenantQuery = await this.ds.query(
      `SELECT "userId" FROM tenancy.tenants WHERE "tenancyId" = $1 AND "isPrimary" = TRUE LIMIT 1`,
      [tenancyId],
    );
    const tenantUserId = primaryTenantQuery[0]?.user_id;

    // Gather all signals in parallel
    const [
      velocitySignals,
      paymentHistorySignals,
      openBankingSignals,
      seasonalSignals,
    ] = await Promise.all([
      this.computeVelocitySignals(tenancyId),
      this.computePaymentHistorySignals(tenancyId),
      tenantUserId ? this.fetchOpenBankingSignals(tenantUserId, tenancyId, Number(tenancy.monthlyRent)) : Promise.resolve(null),
      this.computeSeasonalSignals(),
    ]);

    // Combine all signals
    const allSignals: RiskSignal[] = [
      ...velocitySignals,
      ...paymentHistorySignals,
      ...(openBankingSignals ?? []),
      ...seasonalSignals,
    ];

    // Weighted composite score
    const weights: Record<string, number> = {
      payment_velocity:   0.25,
      days_late_trend:    0.20,
      missed_payments:    0.20,
      income_stability:   0.15,
      rent_to_income:     0.10,
      communication:      0.05,
      seasonal:           0.05,
    };

    let compositeScore = 0;
    const signalMap = Object.fromEntries(allSignals.map(s => [s.type, s.score]));
    for (const [type, weight] of Object.entries(weights)) {
      compositeScore += (signalMap[type] ?? 0.1) * weight;
    }
    compositeScore = Math.min(1, Math.max(0, compositeScore));

    // Non-linear probability curves (logistic function applied)
    const probability30d = this.logisticTransform(compositeScore, 0.5, 8);
    const probability60d = this.logisticTransform(compositeScore, 0.45, 7);
    const probability90d = this.logisticTransform(compositeScore, 0.4, 6);

    const riskLevel = this.computeRiskLevel(compositeScore, probability30d);

    // Use Claude to generate natural language action recommendations
    const { recommendedAction, agentMessage, tenantOutreachMessage } =
      await this.generateInterventionMessages(tenancy, riskLevel, allSignals, compositeScore);

    const actionDeadline = this.computeActionDeadline(riskLevel);

    // Persist assessment
    const assessment = await this.riskRepo.save(
      this.riskRepo.create({
        tenancyId,
        tenantUserId,
        assessmentDate:       new Date().toISOString().split('T')[0],
        riskLevel,
        probability30d,
        probability60d,
        probability90d,
        compositeScore,
        paymentVelocityScore: signalMap['payment_velocity'] ?? null,
        daysLateTrendScore:   signalMap['days_late_trend'] ?? null,
        missedPaymentsScore:  signalMap['missed_payments'] ?? null,
        incomeStabilityScore: signalMap['income_stability'] ?? null,
        rentToIncomeScore:    signalMap['rent_to_income'] ?? null,
        communicationScore:   signalMap['communication'] ?? null,
        seasonalScore:        signalMap['seasonal'] ?? null,
        signals:              allSignals,
        recommendedAction,
        actionDeadline,
        openBankingDataUsed:  openBankingSignals !== null,
      }),
    );

    const result: ArrearsAssessmentResult = {
      assessmentId:           assessment.id,
      tenancyId,
      riskLevel,
      probability30d,
      probability60d,
      probability90d,
      compositeScore,
      signals:                allSignals,
      recommendedAction,
      actionDeadline,
      agentMessage,
      tenantOutreachMessage,
    };

    // Cache for 6 hours
    await this.redis.setex(cacheKey, 6 * 3600, JSON.stringify(result));
    return result;
  }

  // ── Open Banking consent flow ────────────────────────────────
  async initiateOpenBankingConsent(
    userId: string, tenancyId: string, provider: string,
  ): Promise<{ consentUrl: string; state: string }> {
    const state        = crypto.randomUUID();
    const redirectUri  = trueLayerRedirectUri(this.config);
    const providerUrls: Record<string, string> = {
      truelayer: trueLayerAuthBase(this.config),
      plaid:     'https://api.plaid.com/link/token/create',
      mono:      'https://api.mono.co/v2/account/auth',
      okra:      'https://gate.okra.ng/v2/products/auth',
    };

    const baseUrl   = providerUrls[provider];
    const clientId  = this.config.getOrThrow(`${provider.toUpperCase()}_CLIENT_ID`);
    const params    = new URLSearchParams({
      response_type: 'code',
      client_id:     clientId,
      scope:         'info accounts balance transactions',
      redirect_uri:  redirectUri,
      state,
    });
    if (provider === 'truelayer') params.set('providers', 'uk-ob-all uk-oauth-all');
    const consentUrl = `${baseUrl}/?${params.toString()}`;

    // Store state for callback validation
    await this.redis.setex(`ob:state:${state}`, 600, JSON.stringify({ userId, tenancyId, provider, flow: 'arrears' }));

    return { consentUrl, state };
  }

  async handleOpenBankingCallback(code: string, state: string): Promise<void> {
    const stateData = await this.redis.get(`ob:state:${state}`);
    if (!stateData) throw new BadRequestException('Invalid or expired OAuth state');
    const { userId, tenancyId, provider } = JSON.parse(stateData);

    // Exchange code for access token (provider-specific)
    const tokens = await this.exchangeObCode(code, provider);

    // Encrypt tokens before storage
    const { encrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');

    await this.consentRepo.upsert(
      {
        userId,
        tenancyId,
        provider,
        providerRef:  tokens.accountId,
        accessToken:  encrypt(tokens.accessToken, encKey),
        refreshToken: undefined,
        scope:        ['info', 'accounts', 'balance', 'transactions'],
        status:       'active',
        expiresAt:    new Date(Date.now() + 3600 * 1000),
      },
      ['userId', 'tenancyId'],
    );

    await this.redis.del(`ob:state:${state}`);
    this.logger.log(`Open Banking consent saved for user ${userId}`);
  }

  // ── Signal computation ───────────────────────────────────────

  private async computeVelocitySignals(tenancyId: string): Promise<RiskSignal[]> {
    const snapshots = await this.velocityRepo.find({
      where:  { tenancyId },
      order:  { snapshotDate: 'DESC' },
      take:   6,
    });

    if (snapshots.length < 2) {
      return [{ type: 'payment_velocity', score: 0.1, label: 'Payment Velocity', detail: 'Insufficient history' }];
    }

    const latest   = snapshots[0];
    const previous = snapshots[snapshots.length - 1];

    // Worsening if avg days late is increasing
    const lateTrend   = (latest.avgDaysLate ?? 0) - (previous.avgDaysLate ?? 0);
    const velocityScore = Math.min(1, Math.max(0, (lateTrend + 5) / 30));

    return [
      {
        type:   'payment_velocity',
        score:  velocityScore,
        label:  'Payment velocity trend',
        detail: lateTrend > 0
          ? `Average days late increasing by ${lateTrend.toFixed(1)} days over 6 months`
          : `Payment timing stable or improving`,
      },
      {
        type:   'days_late_trend',
        score:  Math.min(1, (latest.avgDaysLate ?? 0) / 14),
        label:  'Current lateness',
        detail: `Current average: ${latest.avgDaysLate ?? 0} days late`,
      },
    ];
  }

  private async computePaymentHistorySignals(tenancyId: string): Promise<RiskSignal[]> {
    const entries = await this.scheduleRepo.find({
      where: { tenancyId },
      order: { dueDate: 'DESC' },
      take:  12,
    });

    if (entries.length === 0) {
      return [{ type: 'missed_payments', score: 0.1, label: 'No payment history', detail: 'New tenancy' }];
    }

    const last6  = entries.slice(0, 6);
    const missed  = last6.filter(e => ['overdue', 'written_off'].includes(e.status)).length;
    const partial = last6.filter(e => e.status === 'partially_paid').length;
    const missedScore = Math.min(1, (missed * 0.2 + partial * 0.1));

    return [{
      type:   'missed_payments',
      score:  missedScore,
      label:  'Recent payment failures',
      detail: `${missed} missed, ${partial} partial in last 6 payments`,
    }];
  }

  private async fetchOpenBankingSignals(
    userId: string, tenancyId: string, monthlyRent: number,
  ): Promise<RiskSignal[] | null> {
    const consent = await this.consentRepo.findOne({
      where: { userId, tenancyId, status: 'active' },
    });
    if (!consent) return null;

    try {
      const { decrypt } = await import('../common/utils/crypto.util');
      const encKey = this.config.getOrThrow('ENCRYPTION_KEY');
      const accessToken = decrypt(consent.accessToken, encKey);

      const transactions = await this.fetchTransactions(accessToken, consent.provider);
      return this.analyseTransactions(transactions, monthlyRent);
    } catch (err) {
      this.logger.warn(`Open Banking fetch failed for user ${userId}: ${err.message}`);
      return null;
    }
  }

  private analyseTransactions(txns: OpenBankingTransaction[], monthlyRent: number): RiskSignal[] {
    const signals: RiskSignal[] = [];
    const last3Months = txns.filter(t => {
      const d = new Date(t.date);
      return d >= new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    });

    // Income stability: check for regular income credits
    const incomeEntries = last3Months.filter(t => t.amount > 0 && t.category === 'income');
    const avgMonthlyIncome = incomeEntries.reduce((s, t) => s + t.amount, 0) / 3;
    const rentToIncome     = avgMonthlyIncome > 0 ? monthlyRent / avgMonthlyIncome : 1;

    signals.push({
      type:   'income_stability',
      score:  Math.min(1, Math.max(0, 1 - (incomeEntries.length / 3) * 0.5)),
      label:  'Income consistency',
      detail: `${incomeEntries.length} income credits in 3 months (avg £${avgMonthlyIncome.toFixed(0)}/mo)`,
    });

    signals.push({
      type:   'rent_to_income',
      score:  Math.min(1, Math.max(0, (rentToIncome - 0.3) / 0.4)),
      label:  'Rent-to-income ratio',
      detail: `Rent is ${(rentToIncome * 100).toFixed(0)}% of income (above 40% is high risk)`,
    });

    // Gambling / high-risk spending
    const gamblingSpend = last3Months.filter(t => t.category === 'gambling').reduce((s, t) => s + Math.abs(t.amount), 0);
    if (gamblingSpend > 0) {
      signals.push({
        type:   'high_risk_spending',
        score:  Math.min(1, gamblingSpend / (monthlyRent * 0.5)),
        label:  'High-risk spending detected',
        detail: `£${gamblingSpend.toFixed(0)} in gambling transactions (3 months)`,
      });
    }

    return signals;
  }

  private computeSeasonalSignals(): RiskSignal[] {
    const month  = new Date().getMonth();
    const highRiskMonths: Record<number, { score: number; detail: string }> = {
      11: { score: 0.4, detail: 'December: holiday overspending risk'  },
      0:  { score: 0.5, detail: 'January: post-holiday cash flow squeeze' },
      7:  { score: 0.2, detail: 'August: summer holiday expenditure' },
    };
    const seasonal = highRiskMonths[month] ?? { score: 0.05, detail: 'No elevated seasonal risk' };
    return [{ type: 'seasonal', score: seasonal.score, label: 'Seasonal risk factor', detail: seasonal.detail }];
  }

  private async generateInterventionMessages(
    tenancy: Tenancy,
    riskLevel: RiskLevel,
    signals: RiskSignal[],
    score: number,
  ): Promise<{ recommendedAction: string; agentMessage: string; tenantOutreachMessage: string }> {
    const prompt = `You are an expert property management advisor for NextRoof.

Tenancy details:
- Monthly rent: ${tenancy.currency} ${tenancy.monthlyRent}
- Status: ${tenancy.status}
- Risk level: ${riskLevel} (composite score: ${(score * 100).toFixed(0)}/100)

Risk signals detected:
${signals.map(s => `- ${s.label}: ${s.detail} (score: ${(s.score * 100).toFixed(0)}/100)`).join('\n')}

Generate THREE things in valid JSON:
1. "recommendedAction": A concise one-sentence action for the agent (e.g. "Schedule welfare call with tenant within 48 hours")
2. "agentMessage": A professional 2-3 sentence message to the property agent explaining the risk and suggested next steps
3. "tenantOutreachMessage": A warm, non-threatening 2-3 sentence message to the tenant offering support (do NOT mention arrears risk scores)

Respond ONLY with valid JSON, no other text.`;

    try {
      const result = await this.ai.chatCompletion(
        [{ role: 'user', content: prompt }],
        { maxTokens: 600, temperature: 0.3 },
      );
      const raw = (result.content ?? '').replace(/```json|```/g, '').trim();
      return JSON.parse(raw);
    } catch (err) {
      this.logger.warn('Azure OpenAI message generation failed, using defaults');
      const defaults: Record<RiskLevel, string> = {
        low:      'Monitor — no action required',
        medium:   'Send a friendly payment reminder 5 days before due date',
        high:     'Schedule a welfare call with the tenant within 48 hours',
        critical: 'Immediate contact required — escalate to senior property manager',
      };
      return {
        recommendedAction:       defaults[riskLevel],
        agentMessage:            `The system has flagged ${riskLevel} arrears risk for this tenancy. Please take action promptly.`,
        tenantOutreachMessage:   'Hi, we just wanted to reach out and check how everything is going with your tenancy.',
      };
    }
  }

  private async triggerIntervention(result: ArrearsAssessmentResult): Promise<void> {
    await this.riskRepo.update(result.assessmentId, {
      notifiedAgent: true,
      notifiedAt:    new Date(),
    });

    await this.kafka.emit('arrears.intervention.required', {
      tenancyId:       result.tenancyId,
      assessmentId:    result.assessmentId,
      riskLevel:       result.riskLevel,
      probability30d:  result.probability30d,
      agentMessage:    result.agentMessage,
    });
  }

  private async fetchTransactions(accessToken: string, provider: string): Promise<OpenBankingTransaction[]> {
    const tlApi = trueLayerApiBase(this.config);
    const endpoints: Record<string, string> = {
      truelayer: `${tlApi}/data/v1/accounts/{id}/transactions`,
      plaid:     'https://production.plaid.com/transactions/get',
    };
    // Simplified — real implementation would use provider-specific SDKs
    const resp = await axios.get(`${tlApi}/data/v1/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 10_000,
    });
    return resp.data?.transactions ?? [];
  }

  private logisticTransform(score: number, midpoint: number, steepness: number): number {
    return 1 / (1 + Math.exp(-steepness * (score - midpoint)));
  }

  private computeRiskLevel(score: number, p30d: number): RiskLevel {
    if (score >= 0.75 || p30d >= 0.6) return 'critical';
    if (score >= 0.55 || p30d >= 0.4) return 'high';
    if (score >= 0.35 || p30d >= 0.2) return 'medium';
    return 'low';
  }

  private computeActionDeadline(risk: RiskLevel): Date {
    const daysMap: Record<RiskLevel, number> = { critical: 1, high: 3, medium: 7, low: 30 };
    const d = new Date();
    d.setDate(d.getDate() + daysMap[risk]);
    return d;
  }
  private async exchangeObCode(code: string, provider: string): Promise<{ accessToken: string; accountId: string }> {
    switch (provider) {
      case 'truelayer': {
        const res = await axios.post(`${trueLayerAuthBase(this.config)}/connect/token`, {
          grant_type: 'authorization_code',
          client_id: this.config.getOrThrow('TRUELAYER_CLIENT_ID'),
          client_secret: this.config.getOrThrow('TRUELAYER_CLIENT_SECRET'),
          code,
          redirect_uri: this.config.getOrThrow('TRUELAYER_REDIRECT_URI'),
        });
        return { accessToken: res.data.access_token, accountId: '' };
      }
      case 'plaid': {
        const clientId = this.config.getOrThrow('PLAID_CLIENT_ID');
        const secret = this.config.getOrThrow('PLAID_SECRET');
        const baseUrl = this.config.get('PLAID_ENV', 'sandbox') === 'production'
          ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';
        const tokRes = await axios.post(`${baseUrl}/item/public_token/exchange`, {
          client_id: clientId, secret, public_token: code,
        });
        const accsRes = await axios.post(`${baseUrl}/accounts/get`, {
          client_id: clientId, secret, access_token: tokRes.data.access_token,
        });
        const accountId = accsRes.data.accounts?.[0]?.account_id ?? '';
        return { accessToken: tokRes.data.access_token, accountId };
      }
      case 'mono': {
        const secretKey = this.config.getOrThrow('MONO_SECRET_KEY');
        const res = await axios.post('https://api.withmono.com/account/auth', { code }, {
          headers: { 'mono-sec-key': secretKey },
        });
        return { accessToken: res.data.token, accountId: res.data.id ?? '' };
      }
      default:
        throw new BadRequestException(`Unsupported Open Banking provider: "${provider}"`);
    }
  }
}
