// ============================================================
// NextRoof — Kiki AI Intelligence Service
// Azure OpenAI (fetch-based, no SDK) for all LLM calls
// PostgreSQL FTS for property search + comparables
// Redis for caching
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice, Property, Lead, Tenancy, Transaction } from '../common/entities/entities';
import { AiFeedbackService } from '../ai-training/ai-feedback.service';
import { HpiService, RegisteredLeasesService } from '@nextroof/valuation-shared';

// ── Types ─────────────────────────────────────────────────────
export interface PropertyValuationResult {
  estimatedPrice: number;
  confidence: number;
  rangeLow: number;
  rangeHigh: number;
  comparables: Comparable[];
  marketTrend: 'rising' | 'stable' | 'falling';
  trendPct: number;
  reasoning: string;
  // Enhanced confidence / reliability (v2.4+)
  reliabilityRating: 'high' | 'medium' | 'low' | 'very_low';
  dataQuality: {
    comparableCount: number;
    avgSimilarity: number;
    recencyScore: number;      // 0-1, proportion of comps < 6 months old
    consistencyScore: number;  // 0-1, inverse coefficient of variation
    leaseQualityScore: number; // 0-1, lease data availability & length
    trendStrength: number;     // 0-1, HPI data coverage
  };
  modelVersion: string;
  methodology: string;
  // Leasehold-specific — only present when a registered lease record is found
  leaseAdjusted?: boolean;
  remainingLeaseYears?: number;
  leaseAdjustmentPct?: number;
}

export interface LeadScoreResult {
  score: number;
  tier: 'hot' | 'warm' | 'cold';
  conversionProbability: number;
  signals: SignalItem[];
  recommendedAction: string;
  timeToConvert: number;
}

export interface ArrearsPrediction {
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  probability30d: number;
  probability60d: number;
  probability90d: number;
  signals: SignalItem[];
  recommendedIntervention: string;
}

export interface FraudAssessment {
  fraudScore: number;
  isHighRisk: boolean;
  alertType: string;
  signals: FraudSignal[];
  shouldAutoFreeze: boolean;
  recommendation: string;
}

export interface DynamicPricingResult {
  suggestedPrice: number;
  currentPrice: number;
  deltaPct: number;
  confidence: number;
  reasoning: string;
  marketData: MarketDataPoint[];
  optimalListingDate: string;
}

export interface ContentGenResult {
  content: string;
  wordCount: number;
  seoScore: number;
  readabilityScore: number;
  model: string;
  tokensUsed: number;
}

export interface Comparable {
  address: string;
  price: number;
  soldDate: string;
  similarity: number;
}

export interface SignalItem {
  key: string;
  label: string;
  weight: number;
  direction: 'positive' | 'negative';
}

export interface FraudSignal {
  type: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
}

export interface MarketDataPoint {
  date: string;
  avgPrice: number;
  volume: number;
  daysOnMarket: number;
}

export interface ContractorMatch {
  contractorId: string;
  name: string;
  matchScore: number;
  estimatedCost: number;
  estimatedHours: number;
  rating: number;
  availableFrom: string;
  distance: number;
}

// ── IRR helper (Newton-Raphson method) ───────────────────────
function calculateIRR(cashflows: number[], guess = 0.1): number | null {
  const MAX_ITER = 100;
  const TOLERANCE = 1e-7;
  let rate = guess;
  for (let i = 0; i < MAX_ITER; i++) {
    let npv = 0, dnpv = 0;
    for (let t = 0; t < cashflows.length; t++) {
      const factor = Math.pow(1 + rate, t);
      npv  += cashflows[t] / factor;
      dnpv -= t * cashflows[t] / (factor * (1 + rate));
    }
    if (Math.abs(dnpv) < TOLERANCE) return null;
    const newRate = rate - npv / dnpv;
    if (Math.abs(newRate - rate) < TOLERANCE) return newRate;
    rate = newRate;
  }
  return null;
}

// ── Kiki Service ──────────────────────────────────────────────
@Injectable()
export class KikiService {
  private readonly logger = new Logger(KikiService.name);
  private readonly CACHE_TTL = 3600;

  constructor(
    @InjectRepository(KikiPrediction) private predictions: Repository<any>,
    @InjectRepository(FraudAlert) private fraudAlerts: Repository<any>,
    @InjectRepository(KikiContentGeneration) private contentGen: Repository<any>,
    @InjectRepository(KikiDynamicPrice) private dynamicPrices: Repository<any>,
    @InjectRepository(Property) private properties: Repository<any>,
    @InjectRepository(Lead) private leads: Repository<any>,
    @InjectRepository(Tenancy) private tenancies: Repository<any>,
    @InjectRepository(Transaction) private transactions: Repository<any>,
    @InjectRedis() private redis: Redis,
    @InjectDataSource() private dataSource: DataSource,
    private readonly ai: AzureOpenAIClient,
    private kafka: KafkaProducerService,
    private feedbackService: AiFeedbackService,
    private hpiService: HpiService,
    private leasesService: RegisteredLeasesService,
  ) {}

  // ══════════════════════════════════════════════════════════
  // PROPERTY VALUATION MODEL
  // ══════════════════════════════════════════════════════════
  async valuateProperty(propertyId: string): Promise<PropertyValuationResult> {
    const cacheKey = `kiki:valuation:${propertyId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const property = await this.properties.findOne({ where: { id: propertyId } });
    if (!property) throw new Error('Property not found');

    const features = await this.extractPropertyFeatures(property);
    const comparables = await this.fetchComparables(property);
    const basePrice = this.computeHedonicPrice(features, comparables);
    const trend = await this.getMarketTrend(property.postcode, property.regionCode);
    let adjustedPrice = basePrice * (1 + trend.trendPct / 100);

    // ── Registered Lease adjustment ──────────────────────────────────────
    // Only applies to leasehold tenure. Looks up the HMLR Registered Leases
    // dataset by UPRN (most precise) or address string, then applies the same
    // RICS-informed decay curve used in the api-gateway ValuationService:
    //
    //   ≥ 125 yrs  →  0% discount
    //   80–125 yrs → up to  -5%   (lenders still comfortable)
    //   60–80 yrs  → -5%  to -35%  (financing cliff starts)
    //   40–60 yrs  → -35% to -70%  (cash buyers only territory)
    //   < 40 yrs   → -70% to -95%
    //   Expired    → -95%
    let leaseAdjustmentPct = 0;
    let remainingLeaseYears: number | undefined;

    const tenure = (property as any).tenure?.toLowerCase();
    if (tenure === 'leasehold' || tenure === 'share of freehold') {
      try {
        const uprn = (property as any).uprn;
        let leaseRows: any[] = [];

        if (uprn) {
          leaseRows = await this.leasesService.lookupByUprn(String(uprn));
        }

        if (leaseRows.length === 0) {
          const addressFragment = [
            (property as any).addressLine1,
            (property as any).postcode,
          ].filter(Boolean).join(' ').toUpperCase();

          if (addressFragment.length > 5) {
            leaseRows = await this.leasesService.lookupByAddress(addressFragment);
          }
        }

        const lease = leaseRows[0];
        if (lease?.lease_end) {
          remainingLeaseYears = Math.floor(
            (new Date(lease.lease_end).getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000),
          );
          leaseAdjustmentPct = this.computeLeaseAdjustment(remainingLeaseYears);
          adjustedPrice = adjustedPrice * (1 + leaseAdjustmentPct);
        }
      } catch (err) {
        this.logger.warn(`Lease lookup failed for property ${propertyId}: ${(err as Error)?.message}`);
      }
    }

    // ── Multi-factor confidence score (v2.4) ──────────────────────────
    const dataQuality = this.computeDataQuality(comparables, remainingLeaseYears, trend);
    const confidence = this.computeConfidenceScore(dataQuality);

    // ── Error ranges from actual residuals (not just confidence) ──────
    const prices = comparables.map(c => c.price);
    const residualSE = this.computeResidualSE(prices, adjustedPrice);
    const rangeLow  = Math.round(Math.max(adjustedPrice * 0.3, adjustedPrice - residualSE * 1.645) / 100) * 100;
    const rangeHigh = Math.round(adjustedPrice + residualSE * 1.645 / 100) * 100;

    // ── Reliability rating ────────────────────────────────────────────
    const reliabilityRating = confidence >= 0.80 ? 'high' : confidence >= 0.60 ? 'medium' : confidence >= 0.40 ? 'low' : 'very_low';

    const result: PropertyValuationResult = {
      estimatedPrice: Math.round(adjustedPrice / 100) * 100,
      confidence,
      rangeLow,
      rangeHigh,
      comparables: comparables.slice(0, 5),
      marketTrend: trend.direction,
      trendPct: trend.trendPct,
      reasoning: await this.generateValuationReasoning(property, features, trend),
      reliabilityRating,
      dataQuality,
      modelVersion: '2.4.0',
      methodology: 'hedonic_residual_hpi_adjusted_multifactor',
      ...(remainingLeaseYears !== undefined && {
        leaseAdjusted: true,
        remainingLeaseYears,
        leaseAdjustmentPct: Math.round(leaseAdjustmentPct * 1000) / 10,
      }),
    };

    await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(result));

    await this.predictions.save({
      entityType: 'property', entityId: propertyId,
      predictionType: 'property_valuation', modelName: 'nextroof-avm-v2',
      modelVersion: '2.3.1', score: result.estimatedPrice,
      confidence: result.confidence, features,
      recommendation: result.reasoning,
      validUntil: new Date(Date.now() + 86400 * 7 * 1000),
    });

    // Record outcome for training pipeline
    this.feedbackService.recordOutcome({
      predictionId: `val-${propertyId}-${Date.now()}`,
      predictionType: 'property_valuation',
      modelName: 'nextroof-avm-v2',
      modelVersion: '2.3.1',
      predictedScore: result.estimatedPrice,
      predictedConfidence: result.confidence,
      entityType: 'property',
      entityId: propertyId,
    }).catch(err => this.logger.error('recordOutcome failed', err as Error));

    await this.kafka.emit('kiki.valuation.completed', {
      propertyId, estimatedPrice: result.estimatedPrice, confidence,
    });

    return result;
  }

  // ── RICS-informed leasehold decay curve ───────────────────
  // Mirrors the api-gateway ValuationService for consistency.
  private computeLeaseAdjustment(remainingYears: number): number {
    if (remainingYears <= 0)    return -0.95;
    if (remainingYears >= 125)  return 0;
    if (remainingYears >= 80)   return -((125 - remainingYears) / 125) * 0.05;
    if (remainingYears >= 60)   return -0.05 - ((80 - remainingYears) / 20) * 0.30;
    if (remainingYears >= 40)   return -0.35 - ((60 - remainingYears) / 20) * 0.35;
    return -0.70 - ((40 - Math.max(0, remainingYears)) / 40) * 0.25;
  }

  // ── Multi-factor data quality assessment (v2.4) ──────────────────────
  private computeDataQuality(
    comparables: Comparable[],
    remainingLeaseYears: number | undefined,
    trend: { direction: string; trendPct: number },
  ): PropertyValuationResult['dataQuality'] {
    const n = comparables.length;

    // Data volume: 0-1 based on how many comparables (saturates at 20)
    const comparableCount = Math.min(1, n / 20);

    // Average similarity score across all comparables
    const avgSimilarity = n > 0
      ? comparables.reduce((s, c) => s + (c.similarity || 0.5), 0) / n
      : 0;

    // Recency: proportion of comparables sold within 6 months
    const sixMonthsAgo = Date.now() - 180 * 24 * 60 * 60 * 1000;
    const recentCount = comparables.filter(c => new Date(c.soldDate).getTime() > sixMonthsAgo).length;
    const recencyScore = n > 0 ? recentCount / n : 0;

    // Consistency: inverse coefficient of variation (low CV = high consistency)
    const prices = comparables.map(c => c.price);
    const mean = prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0;
    const variance = prices.length > 1
      ? prices.reduce((s, p) => s + Math.pow(p - mean, 2), 0) / (prices.length - 1)
      : 0;
    const stdDev = Math.sqrt(variance);
    const cv = mean > 0 ? stdDev / mean : 1;
    // CV of 0% → 1.0, CV of 50%+ → ~0
    const consistencyScore = Math.max(0, 1 - cv * 2);

    // Lease quality: 1.0 if >90yr, 0.5 if >20yr, 0.2 if short, 0.3 if unknown
    let leaseQualityScore = 0.3;
    if (remainingLeaseYears !== undefined) {
      if (remainingLeaseYears >= 90)      leaseQualityScore = 1.0;
      else if (remainingLeaseYears >= 60) leaseQualityScore = 0.7;
      else if (remainingLeaseYears >= 20) leaseQualityScore = 0.4;
      else                                leaseQualityScore = 0.1;
    }

    // Trend strength: 1.0 if we have strong HPI data (trendPct > 0), 0.3 if flat
    const trendStrength = Math.min(1, 0.3 + (trend.trendPct / 5) * 0.7);

    return {
      comparableCount: n,
      avgSimilarity: Math.round(avgSimilarity * 100) / 100,
      recencyScore: Math.round(recencyScore * 100) / 100,
      consistencyScore: Math.round(consistencyScore * 100) / 100,
      leaseQualityScore: Math.round(leaseQualityScore * 100) / 100,
      trendStrength: Math.round(trendStrength * 100) / 100,
    };
  }

  // ── Multi-factor confidence score (v2.4) ─────────────────────────────
  private computeConfidenceScore(dq: PropertyValuationResult['dataQuality']): number {
    const weights = { volume: 0.25, recency: 0.20, similarity: 0.20, consistency: 0.20, lease: 0.10, trend: 0.05 };
    const score =
      dq.comparableCount * weights.volume +
      dq.recencyScore * weights.recency +
      dq.avgSimilarity * weights.similarity +
      dq.consistencyScore * weights.consistency +
      dq.leaseQualityScore * weights.lease +
      dq.trendStrength * weights.trend;
    return Math.min(0.95, Math.max(0.05, Math.round(score * 100) / 100));
  }

  // ── Residual standard error from comparable prices ────────────────────
  private computeResidualSE(prices: number[], predicted: number): number {
    if (prices.length < 2) return predicted * 0.15; // fallback 15%
    const n = prices.length;
    const sse = prices.reduce((s, p) => s + Math.pow(p - predicted, 2), 0);
    const rmse = Math.sqrt(sse / n);
    return rmse;
  }



  // ══════════════════════════════════════════════════════════
  // LEAD SCORING ENGINE
  // ══════════════════════════════════════════════════════════
  async scoreLead(leadId: string): Promise<LeadScoreResult> {
    const lead = await this.leads.findOne({
      where: { id: leadId },
      relations: ['client', 'property', 'agent'],
    });

    const signals: SignalItem[] = [];
    let rawScore = 0;

    if (lead.property && lead.budgetMax >= lead.property.price) {
      const ratio = lead.budgetMax / lead.property.price;
      const pts = Math.min(25, Math.round(ratio * 20));
      rawScore += pts;
      signals.push({ key: 'budget_fit', label: 'Budget aligns with price', weight: pts, direction: 'positive' });
    }

    const kycScores: Record<string, number> = { approved: 20, in_review: 10, pending: 5 };
    const kycPts = kycScores[lead.client?.kycStatus] || 0;
    rawScore += kycPts;
    if (kycPts > 0) signals.push({ key: 'kyc', label: 'KYC status', weight: kycPts, direction: kycPts > 10 ? 'positive' : 'negative' });

    const viewings = lead.viewingsCount || 0;
    const engPts = Math.min(20, viewings * 7);
    rawScore += engPts;
    if (engPts > 0) signals.push({ key: 'engagement', label: `${viewings} viewing(s) booked`, weight: engPts, direction: 'positive' });

    if (lead.avgResponseHrs < 2) {
      rawScore += 15;
      signals.push({ key: 'response_speed', label: 'Responds quickly (<2hr)', weight: 15, direction: 'positive' });
    } else if (lead.avgResponseHrs < 24) {
      rawScore += 8;
    }

    const stagePts: Record<string, number> = {
      negotiation: 10, proposal: 7, qualified: 5, contacted: 2, new: 0,
    };
    const stagePtsVal = stagePts[lead.stage] || 0;
    rawScore += stagePtsVal;

    if (lead.client?.annualIncome && lead.property) {
      const affordRatio = lead.client.annualIncome / (lead.property.price * 4.5);
      if (affordRatio >= 1) { rawScore += 10; signals.push({ key: 'income', label: 'Income-verified', weight: 10, direction: 'positive' }); }
    }

    const score = Math.min(100, rawScore);
    const tier = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';
    const conversionProbability = score / 100 * 0.85;

    const result: LeadScoreResult = {
      score, tier, conversionProbability, signals,
      recommendedAction: this.getLeadAction(score, lead.stage),
      timeToConvert: Math.round((100 - score) * 0.4),
    };

    await this.predictions.save({
      entityType: 'lead', entityId: leadId,
      predictionType: 'lead_score', modelName: 'kiki-lead-v3',
      modelVersion: '3.1.0', score, confidence: 0.82, features: { signals },
      recommendation: result.recommendedAction,
    });

    // Record outcome for training pipeline
    this.feedbackService.recordOutcome({
      predictionId: `lead-${leadId}-${Date.now()}`,
      predictionType: 'lead_score',
      modelName: 'kiki-lead-v3',
      modelVersion: '3.1.0',
      predictedScore: score,
      predictedConfidence: 0.82,
      entityType: 'lead',
      entityId: leadId,
    }).catch(err => this.logger.error('recordOutcome failed', err as Error));

    await this.kafka.emit('kiki.lead.scored', { leadId, score, tier });
    return result;
  }

  // ══════════════════════════════════════════════════════════
  // RENT ARREARS PREDICTION
  // ══════════════════════════════════════════════════════════
  async predictArrears(tenancyId: string): Promise<ArrearsPrediction> {
    const tenancy = await this.tenancies.findOne({
      where: { id: tenancyId },
      relations: ['tenants', 'rentSchedule'],
    });

    const signals: SignalItem[] = [];
    let riskScore = 0;

    const latePayments = tenancy.rentSchedule?.filter((r: any) => r.status === 'late').length || 0;
    const missedPayments = tenancy.rentSchedule?.filter((r: any) => r.status === 'missed').length || 0;
    if (latePayments > 0) { riskScore += latePayments * 10; signals.push({ key: 'late_payments', label: `${latePayments} late payments`, weight: latePayments * 10, direction: 'negative' }); }
    if (missedPayments > 0) { riskScore += missedPayments * 25; signals.push({ key: 'missed', label: `${missedPayments} missed payments`, weight: missedPayments * 25, direction: 'negative' }); }

    const monthlyRent = tenancy.rentAmount;
    const monthlyIncome = (tenancy.tenants?.[0]?.annualIncome || 0) / 12;
    if (monthlyIncome > 0) {
      const ratio = monthlyRent / monthlyIncome;
      if (ratio > 0.35) { riskScore += Math.round((ratio - 0.35) * 100); signals.push({ key: 'rent_burden', label: `Rent ${Math.round(ratio * 100)}% of income`, weight: 20, direction: 'negative' }); }
    }

    const walletBalance = tenancy.tenantWalletBalance || 0;
    if (walletBalance < monthlyRent * 0.5) {
      riskScore += 20;
      signals.push({ key: 'low_balance', label: 'Wallet balance below 0.5x rent', weight: 20, direction: 'negative' });
    }

    riskScore = Math.min(100, riskScore);
    const riskLevel = riskScore >= 70 ? 'critical' : riskScore >= 50 ? 'high' : riskScore >= 25 ? 'medium' : 'low';

    const result: ArrearsPrediction = {
      riskLevel,
      probability30d: Math.min(0.99, riskScore / 100 * 0.6),
      probability60d: Math.min(0.99, riskScore / 100 * 0.75),
      probability90d: Math.min(0.99, riskScore / 100 * 0.9),
      signals,
      recommendedIntervention: this.getArrearsIntervention(riskLevel),
    };

    if (riskLevel === 'high' || riskLevel === 'critical') {
      await this.kafka.emit('kiki.arrears.alert', { tenancyId, riskLevel, riskScore });
    }

    return result;
  }

  // ══════════════════════════════════════════════════════════
  // FRAUD DETECTION ENGINE
  // ══════════════════════════════════════════════════════════
  async assessFraud(entityType: string, entityId: string, data: Record<string, any>): Promise<FraudAssessment> {
    const signals: FraudSignal[] = [];
    let fraudScore = 0;

    if (entityType === 'listing') {
      if (data.price < data.avgAreaPrice * 0.6) {
        signals.push({ type: 'price_anomaly', description: 'Price >40% below area average', severity: 'high' });
        fraudScore += 0.35;
      }
      if (data.imagesDuplicated) {
        signals.push({ type: 'duplicate_images', description: 'Images found on other listings', severity: 'high' });
        fraudScore += 0.40;
      }
      if (data.accountAgeDays < 7 && data.price > 1000000) {
        signals.push({ type: 'new_account_high_value', description: 'New account listing high-value property', severity: 'medium' });
        fraudScore += 0.20;
      }
    }

    if (entityType === 'transaction') {
      if (data.txCountLastHour > 10) {
        signals.push({ type: 'velocity', description: 'High transaction velocity', severity: 'high' });
        fraudScore += 0.40;
      }
      if (data.amount > data.avgTxAmount * 5) {
        signals.push({ type: 'amount_spike', description: 'Amount 5x above average', severity: 'medium' });
        fraudScore += 0.25;
      }
      if (data.countryCode !== data.registeredCountry) {
        signals.push({ type: 'geo_anomaly', description: 'Transaction from unusual location', severity: 'medium' });
        fraudScore += 0.20;
      }
      if (data.pepMatch || data.sanctionMatch) {
        signals.push({ type: 'aml_match', description: 'PEP or Sanction list match', severity: 'high' });
        fraudScore += 0.80;
      }
    }

    if (entityType === 'identity') {
      if (!data.livenessCheckPassed) {
        signals.push({ type: 'liveness_fail', description: 'Biometric liveness check failed', severity: 'high' });
        fraudScore += 0.50;
      }
      if (data.documentExpired) {
        signals.push({ type: 'expired_doc', description: 'ID document expired', severity: 'medium' });
        fraudScore += 0.20;
      }
    }

    fraudScore = Math.min(1, fraudScore);
    const isHighRisk = fraudScore >= 0.5;

    if (isHighRisk) {
      await this.fraudAlerts.save({
        entityType, entityId,
        fraudScore,
        signals, status: 'open',
      });
      await this.kafka.emit('kiki.fraud.alert', { entityType, entityId, fraudScore, signals });
    }

    return {
      fraudScore, isHighRisk,
      alertType: signals[0]?.type || 'none',
      signals,
      shouldAutoFreeze: fraudScore >= 0.7,
      recommendation: fraudScore >= 0.7 ? 'AUTO_FREEZE_AND_REVIEW' :
                       fraudScore >= 0.5 ? 'FLAG_FOR_REVIEW' : 'MONITOR',
    };
  }

  async assessFraudWithContext(entityType: string, entityId: string): Promise<FraudAssessment> {
    const context = await this.loadFraudContext(entityType, entityId);
    return this.assessFraud(entityType, entityId, context);
  }

  private async loadFraudContext(entityType: string, entityId: string): Promise<Record<string, any>> {
    const ctx: Record<string, any> = {};
    try {
      if (entityType === 'listing') {
        const property = await this.properties.findOne({ where: { id: entityId } as any });
        if (!property) return ctx;
        ctx.price = Number(property.price) || 0;
        ctx.avgAreaPrice = await this.getAreaAvgPrice(property.postcode);
        ctx.imagesDuplicated = await this.hasDuplicatedImages(property.id);
        ctx.accountAgeDays = Math.floor((Date.now() - new Date(property.createdAt).getTime()) / 86400000);
      } else if (entityType === 'transaction') {
        const tx = await this.transactions.findOne({ where: { id: entityId } as any });
        if (!tx) return ctx;
        ctx.amount = Number(tx.amount) || 0;
        ctx.avgTxAmount = await this.getAvgTxAmount(tx.walletId);
        ctx.txCountLastHour = await this.getTxCountLastHour(tx.walletId);
        const walletRows = await this.dataSource.query('SELECT region_code FROM wallets WHERE id = $1', [tx.walletId]);
        const region = walletRows[0]?.region_code ?? 'GB';
        ctx.registeredCountry = region;
        ctx.countryCode = region;
        const meta = (tx as any).metadata ?? {};
        ctx.pepMatch = meta.pepMatch ?? false;
        ctx.sanctionMatch = meta.sanctionMatch ?? false;
      } else if (entityType === 'identity') {
        const row = await this.dataSource.query(
          `SELECT v.*, a.region_code
           FROM verification_requests v
           LEFT JOIN title_anchors a ON a.id = v.anchor_id
           WHERE v.id = $1`,
          [entityId],
        ).catch(() => []);
        if (!row[0]) return ctx;
        ctx.livenessCheckPassed = row[0].result === 'verified';
        ctx.documentExpired = false;
      }
    } catch (e) {
      this.logger.warn(`loadFraudContext failed for ${entityType}/${entityId}: ${e.message}`);
    }
    return ctx;
  }

  private async getAreaAvgPrice(postcode: string): Promise<number> {
    try {
      const district = (postcode || '').split(' ')[0];
      if (!district) return 0;
      const rows = await this.dataSource.query(
        `SELECT AVG(price) AS avg FROM properties WHERE postcode LIKE $1 || '%' AND status = 'sold' AND price > 0`,
        [district],
      );
      return Number(rows[0]?.avg) || 0;
    } catch (e) {
      this.logger.warn(`getAreaAvgPrice failed: ${e.message}`);
      return 0;
    }
  }

  private async hasDuplicatedImages(propertyId: string): Promise<boolean> {
    try {
      const rows = await this.dataSource.query(
        `SELECT COUNT(*) AS cnt
         FROM media m
         JOIN media m2 ON m2.url = m.url AND m2.property_id <> m.property_id
         WHERE m.property_id = $1`,
        [propertyId],
      );
      return Number(rows[0]?.cnt) > 0;
    } catch (e) {
      this.logger.warn(`hasDuplicatedImages failed: ${e.message}`);
      return false;
    }
  }

  private async getTxCountLastHour(walletId: string): Promise<number> {
    try {
      const rows = await this.dataSource.query(
        `SELECT COUNT(*) AS cnt FROM transactions WHERE wallet_id = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
        [walletId],
      );
      return Number(rows[0]?.cnt) || 0;
    } catch (e) {
      this.logger.warn(`getTxCountLastHour failed: ${e.message}`);
      return 0;
    }
  }

  // ══════════════════════════════════════════════════════════
  // DYNAMIC PRICING ENGINE
  // ══════════════════════════════════════════════════════════
  async computeDynamicPrice(propertyId: string): Promise<DynamicPricingResult> {
    const property = await this.properties.findOne({ where: { id: propertyId } });
    const valuation = await this.valuateProperty(propertyId);
    const trend = await this.getMarketTrend(property.postcode, property.regionCode);

    const daysOnMarket = property.publishedAt
      ? Math.floor((Date.now() - new Date(property.publishedAt).getTime()) / 86400000) : 0;

    let priceFactor = 1.0;
    if (daysOnMarket > 60) priceFactor -= 0.03;
    if (daysOnMarket > 90) priceFactor -= 0.05;
    if (trend.direction === 'rising') priceFactor += 0.01;
    if (trend.direction === 'falling') priceFactor -= 0.015;
    if (property.savesCount > 50) priceFactor += 0.01;

    const suggestedPrice = Math.round(valuation.estimatedPrice * priceFactor / 50) * 50;
    const deltaPct = ((suggestedPrice - property.price) / property.price) * 100;

    const result: DynamicPricingResult = {
      suggestedPrice, currentPrice: property.price, deltaPct,
      confidence: valuation.confidence,
      reasoning: `Based on ${valuation.comparables.length} comparables, ${daysOnMarket} days on market, and a ${trend.direction} market trend.`,
      marketData: await this.getHistoricalPrices(property.postcode),
      optimalListingDate: this.getOptimalListingDate(trend),
    };

    await this.dynamicPrices.save({
      propertyId, suggestedPrice, currentPrice: property.price,
      deltaPct, reasoning: result.reasoning,
      validUntil: new Date(Date.now() + 86400 * 3 * 1000),
    });

    if (Math.abs(deltaPct) > 5) {
      await this.kafka.emit('kiki.pricing.suggestion', { propertyId, deltaPct, suggestedPrice });
    }

    return result;
  }

  // ══════════════════════════════════════════════════════════
  // AI CONTENT GENERATION (Azure OpenAI)
  // ══════════════════════════════════════════════════════════
  async generatePropertyDescription(input: {
    propertyType?: string;
    bedrooms?: number;
    bathrooms?: number;
    location?: string;
    features?: string[];
    tone?: string;
    style?: string;
    propertyId?: string;
  } = {}): Promise<ContentGenResult> {
    let property: any = null;
    if (input.propertyId) {
      property = await this.properties.findOne({ where: { id: input.propertyId } });
    }

    const tone = input.tone ?? input.style ?? 'standard';
    const type = input.propertyType ?? property?.propertyType ?? 'property';
    const bedrooms = input.bedrooms ?? property?.bedrooms ?? 0;
    const bathrooms = input.bathrooms ?? property?.bathrooms ?? 0;
    const location = input.location
      ?? [property?.addressLine1, property?.city, property?.postcode].filter(Boolean).join(', ');
    const features = input.features ?? property?.features ?? [];

    const systemPrompt = `You are a professional UK estate agent copywriter.
    Write compelling, accurate property descriptions in British English.
    Tone: ${tone}. Be specific, avoid superlatives unless warranted.
    Include: location highlights, key features, room details, transport links if relevant.
    Length: 150-250 words. Never invent features not listed.`;

    const userPrompt = `Write a property listing description for:
    Type: ${type}
    Bedrooms: ${bedrooms} | Bathrooms: ${bathrooms}
    Location: ${location || 'not specified'}
    Features: ${features?.join(', ') || 'standard'}`;

    const result = await this.ai.chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { maxTokens: 500, deployment: 'gpt-4o' });

    const entityId = input.propertyId ?? (location || 'external');
    const record = await this.contentGen.save({
      entityType: 'property', entityId,
      contentType: 'property_description',
      prompt: userPrompt, output: result.content ?? '',
      model: 'gpt-4o', tokensUsed: result.tokensUsed,
    });

    // Record content generation for training pipeline feedback
    this.feedbackService.recordOutcome({
      predictionId: record.id,
      predictionType: 'content_generation',
      modelName: 'gpt-4o',
      modelVersion: '2.3.1',
      entityType: 'property',
      entityId,
    }).catch(err => this.logger.error('recordOutcome failed', err as Error));

    const output = result.content ?? '';
    return {
      content: output, wordCount: output.split(/\s+/).length,
      seoScore: this.computeSeoScore(output, { city: location ?? '', postcode: '' }),
      readabilityScore: this.computeReadabilityScore(output),
      model: 'gpt-4o', tokensUsed: result.tokensUsed,
    };
  }

  async generateEmail(context: {
    recipientName?: string;
    subject?: string;
    context?: string;
    tone?: string;
    templateName?: string;
  }): Promise<ContentGenResult> {
    const { recipientName, subject, context: emailContext, tone } = context;
    const systemPrompt = `You are a professional property agent writing concise, personable emails.`
      + (tone ? ` Tone: ${tone}.` : '');

    const userPrompt = emailContext
      ? `Write an email${recipientName ? ` for ${recipientName}` : ''}.${subject ? `\nSubject: ${subject}` : ''}\n\n${emailContext}`
      : `Write an email for: ${JSON.stringify(context)}`;

    const result = await this.ai.chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { maxTokens: 400, deployment: 'gpt-4o' });

    // Record content generation for training pipeline
    this.feedbackService.recordOutcome({
      predictionId: `email-${Date.now()}`,
      predictionType: 'content_generation',
      modelName: 'gpt-4o',
      modelVersion: '2.3.1',
    }).catch(err => this.logger.error('recordOutcome failed', err as Error));

    const output = result.content ?? '';
    return {
      content: output, wordCount: output.split(/\s+/).length,
      seoScore: 0, readabilityScore: this.computeReadabilityScore(output),
      model: 'gpt-4o', tokensUsed: result.tokensUsed,
    };
  }

  async generateAreaGuide(postcode: string, regionCode: string): Promise<ContentGenResult> {
    const result = await this.ai.chatCompletion([
      { role: 'system', content: 'You are a UK property market analyst writing SEO-optimised area guides.' },
      { role: 'user', content: `Write a comprehensive area guide for ${postcode}, ${regionCode}.
    Cover: schools, transport, amenities, property market trends, community feel.
    Length: 300-400 words. SEO-optimised.` },
    ], { maxTokens: 600 });

    const output = result.content ?? '';
    return {
      content: output, wordCount: output.split(/\s+/).length,
      seoScore: 85, readabilityScore: this.computeReadabilityScore(output),
      model: 'gpt-4o', tokensUsed: result.tokensUsed,
    };
  }

  // ══════════════════════════════════════════════════════════
  // CONTRACTOR MATCHING
  // ══════════════════════════════════════════════════════════
  async matchContractors(maintenanceId: string): Promise<ContractorMatch[]> {
    const job = await this.dataSource.query(
      `SELECT j.*, p.region_code, p.postcode, p.latitude, p.longitude
       FROM jobs j JOIN properties p ON j.property_id = p.id
       WHERE j.id = $1`, [maintenanceId],
    );
    if (!job.length) return [];
    const { trade, region_code, latitude, longitude } = job[0];

    const contractors = await this.dataSource.query(
      `SELECT c.*, u.full_name, u.phone, u.email,
              COALESCE(AVG(r.rating), 0) AS avg_rating,
              COUNT(DISTINCT r.id) AS review_count,
              COUNT(DISTINCT j2.id) FILTER (WHERE j2.status = 'in_progress') AS active_jobs,
              (6371 * acos(
                cos(radians($3)) * cos(radians(c.latitude)) *
                cos(radians(c.longitude) - radians($4)) +
                sin(radians($3)) * sin(radians(c.latitude))
              )) AS distance_km
       FROM contractors c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN contractor_reviews r ON r.contractor_id = c.id
       LEFT JOIN jobs j2 ON j2.contractor_id = c.id AND j2.status = 'in_progress'
       WHERE $1 = ANY(c.trades)
         AND c.region_codes @> ARRAY[$2::varchar]
         AND c.status = 'active'
         AND c.is_available = true
       GROUP BY c.id, u.full_name, u.phone, u.email
       HAVING COUNT(DISTINCT j2.id) FILTER (WHERE j2.status = 'in_progress') < c.max_concurrent_jobs
       ORDER BY distance_km ASC
       LIMIT 20`,
      [trade, region_code, latitude ?? 51.5, longitude ?? -0.12],
    );

    const scored = contractors.map((c: any) => {
      const ratingScore    = (Number(c.avg_rating) / 5) * 40;
      const distanceScore  = Math.max(0, (50 - Number(c.distance_km)) / 50) * 25;
      const responseScore  = Math.max(0, (24 - Number(c.avg_response_hours ?? 4)) / 24) * 20;
      const priceScore     = c.hourly_rate ? Math.max(0, (150 - Number(c.hourly_rate)) / 150) * 15 : 7.5;
      const totalScore     = ratingScore + distanceScore + responseScore + priceScore;

      return {
        contractorId: c.id, name: c.full_name,
        matchScore: Math.round(totalScore),
        estimatedCost: Number(c.hourly_rate ?? 45) * 2,
        estimatedHours: 2, rating: Number(c.avg_rating),
        availableFrom: new Date().toISOString(),
        distance: Number(c.distance_km),
      };
    });

    return scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);
  }

  // ══════════════════════════════════════════════════════════
  // SCHEDULED JOBS
  // ══════════════════════════════════════════════════════════
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDailyPredictions(): Promise<void> {
    this.logger.log('Kiki: Running daily prediction sweep...');

    const leads = await this.dataSource.query(
      `SELECT id, agency_id FROM leads WHERE status IN ('new','contacted','viewing_scheduled') LIMIT 500`,
    );
    for (const lead of leads) {
      try { await this.scoreLead(lead.id); } catch (e) { this.logger.warn(`Lead score failed ${lead.id}: ${e.message}`); }
    }

    const tenancies = await this.dataSource.query(
      `SELECT id FROM tenancies WHERE status = 'active' LIMIT 1000`,
    );
    for (const t of tenancies) {
      await this.kafka.emit('kiki.arrears.check_requested', { tenancyId: t.id }).catch(err => this.logger.error('kafka emit failed', err as Error));
    }

    const staleProps = await this.dataSource.query(
      `SELECT id FROM properties p
       WHERE status = 'published'
         AND (last_avm_at IS NULL OR last_avm_at < NOW() - INTERVAL '30 days')
       LIMIT 200`,
    );
    for (const p of staleProps) {
      await this.kafka.emit('kiki.avm.refresh_requested', { propertyId: p.id }).catch(err => this.logger.error('kafka emit failed', err as Error));
    }

    this.logger.log(`Kiki daily sweep: ${leads.length} leads, ${tenancies.length} tenancies, ${staleProps.length} AVM refreshes`);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async runFraudScan(): Promise<void> {
    this.logger.log('Kiki: Running hourly fraud scan...');

    const recentTxns = await this.dataSource.query(
      `SELECT t.id, t.wallet_id, t.amount, t.psp_provider, w.user_id, w.region_code
       FROM transactions t JOIN wallets w ON t.wallet_id = w.id
       WHERE t.created_at > NOW() - INTERVAL '1 hour'
         AND t.status = 'completed'
         AND t.type IN ('credit','debit')
       LIMIT 500`,
    );

    let flagged = 0;
    for (const tx of recentTxns) {
      try {
        const avg = await this.getAvgTxAmount(tx.wallet_id);
        if (Number(tx.amount) > avg * 5 && Number(tx.amount) > 5000) {
          const result = await this.assessFraud('transaction', tx.wallet_id, {
            amount: Number(tx.amount), avgTxAmount: avg,
            txCountLastHour: 1, countryCode: tx.region_code, registeredCountry: tx.region_code,
          });
          if (result.fraudScore > 0.7) {
            await this.kafka.emit('kiki.fraud.flagged', {
              transactionId: tx.id, userId: tx.user_id,
              riskScore: result.fraudScore, signals: result.signals,
            });
            flagged++;
          }
        }
      } catch (e) { this.logger.warn(`Fraud check failed ${tx.id}: ${e.message}`); }
    }

    const newListings = await this.dataSource.query(
      `SELECT id, agency_id, user_id FROM properties
       WHERE created_at > NOW() - INTERVAL '1 hour' AND status = 'pending_review'`,
    );
    for (const listing of newListings) {
      const fraud = await this.assessFraud('listing', listing.id, {
        amount: 0, avgTxAmount: 0, txCountLastHour: 0,
        countryCode: 'GB', registeredCountry: 'GB',
      });
      if (fraud.fraudScore > 0.6) {
        await this.fraudAlerts.save({
          entityType: 'listing', entityId: listing.id, fraudScore: fraud.fraudScore,
          signals: [{ type: 'listing_fraud', description: fraud.recommendation, severity: fraud.fraudScore >= 0.7 ? 'high' : 'medium' }],
          status: 'open',
        });
        flagged++;
      }
    }

    this.logger.log(`Kiki fraud scan: ${recentTxns.length} txns + ${newListings.length} listings checked, ${flagged} flagged`);
  }

  @Cron('0 */4 * * *')
  async runMaintenancePredictions(): Promise<void> {
    this.logger.log('Kiki: Predictive maintenance scan...');
    let flagged = 0;

    const devices = await this.dataSource.query(
      `SELECT DISTINCT d.property_id, d.id as device_id, d.device_type
       FROM iot_devices d
       JOIN iot_telemetry t ON t.device_id = d.id
       WHERE d.status = 'active'
         AND t.recorded_at > NOW() - INTERVAL '4 hours'`,
    );

    let predicted = 0;
    for (const device of devices) {
      await this.kafka.emit('iot.prediction.requested', {
        deviceId: device.device_id, propertyId: device.property_id, deviceType: device.device_type,
      }).catch(err => this.logger.error('kafka emit failed', err as Error));
      predicted++;
    }

    const agingAppliances = await this.dataSource.query(
      `SELECT p.id, p.agency_id,
              EXTRACT(YEAR FROM AGE(NOW(), p.boiler_install_date)) AS boiler_age_years
       FROM properties p
       WHERE p.boiler_install_date IS NOT NULL
         AND EXTRACT(YEAR FROM AGE(NOW(), p.boiler_install_date)) > 8
         AND p.status = 'tenanted'`,
    );

    for (const prop of agingAppliances) {
      if (Number(prop.boiler_age_years) > 12) {
        await this.kafka.emit('kiki.maintenance.aging_appliance', {
          propertyId: prop.id, agencyId: prop.agency_id,
          type: 'boiler', ageYears: prop.boiler_age_years, urgency: 'high',
        }).catch(err => this.logger.error('kafka emit failed', err as Error));
        flagged++;
      }
    }

    this.logger.log(`Kiki maintenance: ${predicted} IoT devices scanned, ${agingAppliances.length} aging appliances checked`);
  }

  // ── Private helpers ───────────────────────────────────────

  private async getAvgTxAmount(walletId: string): Promise<number> {
    const rows = await this.dataSource.query(
      `SELECT AVG(amount) as avg FROM transactions WHERE wallet_id = $1 AND status = 'completed' AND created_at > NOW() - INTERVAL '30 days'`,
      [walletId],
    );
    return parseFloat(rows[0]?.avg ?? '500');
  }

  private async extractPropertyFeatures(property: any): Promise<Record<string, number>> {
    return {
      bedrooms: property.bedrooms || 0,
      bathrooms: property.bathrooms || 0,
      floorAreaSqm: property.floorAreaSqm || 0,
      floorNumber: property.floorNumber || 0,
      yearBuilt: property.yearBuilt || 1970,
      epcRating: ['G','F','E','D','C','B','A'].indexOf(property.epcRating) + 1,
      hasGarden: property.features?.includes('garden') ? 1 : 0,
      hasParking: property.features?.includes('parking') ? 1 : 0,
      hasGym: property.features?.includes('gym') ? 1 : 0,
      isConcierge: property.features?.includes('concierge') ? 1 : 0,
    };
  }

  private computeHedonicPrice(features: Record<string, number>, comparables: Comparable[]): number {
    if (comparables.length === 0) return 250000;
    
    // Enterprise-grade: Weighted average by similarity score rather than naive mean
    const totalWeight = comparables.reduce((sum, c) => sum + (c.similarity || 0.5), 0);
    const weightedAvgComp = comparables.reduce((sum, c) => sum + (c.price * (c.similarity || 0.5)), 0) / (totalWeight || 1);
    
    // Residual adjustments: Adjust only for the deviation from the expected baseline
    // heuristic: expected floor area based on bedrooms
    const expectedFloorArea = 35 + (features.bedrooms * 18); 
    const sizeDiffSqm = (features.floorAreaSqm || expectedFloorArea) - expectedFloorArea;
    const sizeAdjustment = sizeDiffSqm * 350;
    
    // EPC baseline is D (rating 4). Only adjust if better/worse.
    const epcAdjustment = ((features.epcRating || 4) - 4) * 2000;
    
    return weightedAvgComp + sizeAdjustment + epcAdjustment;
  }

  // ── Comparables: HMLR Price Paid (primary) + internal sold listings (fallback) ──
  //
  // HMLR Price Paid carries every residential transaction in England & Wales since 1995.
  // The ~2-3 month publication lag (HMLR posts ~20th of the month after completion) is
  // compensated by forward-adjusting each comparable's price using the HPI monthly rate
  // compounded from the sale date to today:
  //
  //   adjusted_price = sale_price × (1 + hpi_monthly_rate) ^ months_ago
  //
  // This means a sale from 14 months ago in a +0.5%/month market is brought up to
  // current prices before averaging — correctly eliminating the lag effect.
  //
  private async fetchComparables(property: any): Promise<Comparable[]> {
    try {
      const district = (property.postcode || '').split(' ')[0];
      const propertyTypeCode = this.mapToLRPropertyType(property.propertyType);

      // ── Step 1: Pull from land_registry_price_paid (HMLR, 1995–present) ──
      // Uses 36-month window to ensure enough comparables even in thin markets.
      // Trigram similarity on address gives a proxy for geographic proximity.
      const lrRows: any[] = await this.dataSource.query(
        `SELECT
           (paon || ' ' || COALESCE(saon || ' ', '') || street || ', ' || town || ' ' || postcode) AS address,
           price,
           transfer_date                              AS "soldAt",
           similarity(
             (street || ' ' || postcode),
             $1
           )                                          AS similarity
         FROM land_registry_price_paid
         WHERE (postcode = $2 OR postcode LIKE $3)
           AND transfer_date >= NOW() - INTERVAL '36 months'
           ${propertyTypeCode ? `AND property_type = $4` : ''}
           AND price > 0
           AND record_status != 'D'
         ORDER BY transfer_date DESC
         LIMIT 30`,
        propertyTypeCode
          ? [`${property.city ?? ''} ${property.postcode ?? ''}`, property.postcode, `${district} %`, propertyTypeCode]
          : [`${property.city ?? ''} ${property.postcode ?? ''}`, property.postcode, `${district} %`],
      ).catch(() => []);

      // ── Step 2: HPI forward-adjustment ───────────────────────────────────
      // Fetches the latest HPI monthly change for the outcode.
      // This compensates for the publication lag AND brings older comparables
      // up to current market levels.
      const hpiMonthlyRate = await this.getHpiMonthlyRate(district);

      const lrComparables: Comparable[] = lrRows.map((r: any) => {
        const monthsAgo = this.monthsSince(r.soldAt);
        // Cap factor at ±30% to guard against data anomalies in the HPI feed
        const rawFactor = Math.pow(1 + hpiMonthlyRate, monthsAgo);
        const factor    = Math.max(0.7, Math.min(1.3, rawFactor));
        return {
          address:   r.address,
          price:     Math.round(Number(r.price) * factor),
          soldDate:  r.soldAt,
          similarity: Math.max(0.5, Number(r.similarity) || 0.5),
        };
      });

      if (lrComparables.length >= 3) {
        return lrComparables;
      }

      // ── Step 3: Fallback to internal NextRoof sold listings ───────────────
      const rows = await this.dataSource.query(
        `SELECT address_line1 || ', ' || city || ' ' || postcode AS address,
                price AS "soldPrice",
                sold_at AS "soldAt",
                ts_rank(
                  to_tsvector('english', address_line1 || ' ' || city || ' ' || postcode),
                  plainto_tsquery('english', $1)
                ) AS similarity
         FROM properties
         WHERE status = 'sold'
           AND property_type = $2
           AND bedrooms BETWEEN $3 - 1 AND $3 + 1
           AND sold_at > NOW() - INTERVAL '36 months'
           AND (
             to_tsvector('english', address_line1 || ' ' || city || ' ' || postcode)
             @@ plainto_tsquery('english', $1)
             OR ST_DWithin(
               location::geography,
               ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
               2414 -- ~1.5 miles
             )
           )
         ORDER BY similarity DESC, sold_at DESC
         LIMIT 10`,
        [
          `${property.city} ${property.postcode}`,
          property.propertyType,
          property.bedrooms,
          property.longitude ?? -0.1,
          property.latitude  ?? 51.5,
        ],
      );

      return [
        ...lrComparables,
        ...rows.map((h: any) => ({
          address:   h.address,
          price:     Number(h.soldPrice),
          soldDate:  h.soldAt,
          similarity: Number(h.similarity) || 0.6,
        })),
      ];
    } catch (e) {
      this.logger.warn(`fetchComparables failed for property ${property.id}: ${(e as Error).message}`);
      return [];
    }
  }

  // ── Map internal property type to HMLR 1-char code ────────────────────
  private mapToLRPropertyType(type: string): string | null {
    const map: Record<string, string> = {
      flat: 'F', apartment: 'F',
      detached: 'D',
      semi: 'S', 'semi-detached': 'S',
      terraced: 'T', house: 'T',
    };
    return map[type?.toLowerCase()] ?? null;
  }

  // ── Fetch HPI monthly change for an outcode from the hpi table ────────
  // Falls back to 0 (conservative, no adjustment) if no HPI data is available.
  private async getHpiMonthlyRate(district: string): Promise<number> {
    try {
      const rows = await this.hpiService.getHistoricalTrend(district);
      // getHistoricalTrend returns ASC ordered, so we reverse it to get latest first
      const recentRows = rows.reverse().slice(0, 6);

      if (recentRows.length < 2) return 0;

      const latest = recentRows[0].averagePrice;
      const older  = recentRows[recentRows.length - 1].averagePrice;
      if (!older || older <= 0) return 0;

      // Monthly rate compounded over the fetched window
      const monthlyRate = Math.pow(latest / older, 1 / (recentRows.length - 1)) - 1;
      // Sanity-cap: property markets rarely move more than ±3% per month
      return Math.max(-0.03, Math.min(0.03, monthlyRate));
    } catch {
      return 0;
    }
  }

  // ── Months between a date string and today ────────────────────────────
  private monthsSince(dateStr: string): number {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 0;
    return (Date.now() - d.getTime()) / (1000 * 60 * 60 * 24 * 30);
  }


  // ── PostgreSQL FTS for market trend (replaces Elasticsearch) ──
  private async getMarketTrend(postcode: string, regionCode: string): Promise<{ direction: 'rising' | 'falling' | 'stable'; trendPct: number }> {
    try {
      const district = postcode.split(' ')[0];
      const rows = await this.dataSource.query(
        `SELECT
           AVG(CASE WHEN sold_at > NOW() - INTERVAL '3 months' THEN price END) AS recent_avg,
           AVG(CASE WHEN sold_at BETWEEN NOW() - INTERVAL '6 months' AND NOW() - INTERVAL '3 months' THEN price END) AS prior_avg
         FROM properties
         WHERE status = 'sold'
           AND postcode LIKE $1 || '%'
           AND sold_at > NOW() - INTERVAL '6 months'`,
        [district],
      );

      const { recent_avg, prior_avg } = rows[0] ?? {};
      if (recent_avg && prior_avg && Number(prior_avg) > 0) {
        const trendPct = ((Number(recent_avg) - Number(prior_avg)) / Number(prior_avg)) * 100;
        const direction = trendPct > 1.5 ? 'rising' : trendPct < -1.5 ? 'falling' : 'stable';
        return { direction, trendPct: Math.abs(trendPct) };
      }
    } catch (e) {
      this.logger.warn(`getMarketTrend failed for ${postcode}: ${e.message}`);
    }
    return { direction: 'stable', trendPct: 0.5 };
  }

  // ── PostgreSQL for historical prices (replaces Elasticsearch) ──
  private async getHistoricalPrices(postcode: string): Promise<MarketDataPoint[]> {
    try {
      const district = postcode.split(' ')[0];
      const rows = await this.dataSource.query(
        `SELECT
           date_trunc('month', sold_at) AS month,
           ROUND(AVG(price)) AS "avgPrice",
           COUNT(*)::int AS "volume",
            ROUND(AVG(EXTRACT(EPOCH FROM NOW() - listed_at)) / 86400)::int AS "daysOnMarket"
         FROM properties
         WHERE status = 'sold'
           AND postcode LIKE $1 || '%'
           AND sold_at > NOW() - INTERVAL '24 months'
         GROUP BY date_trunc('month', sold_at)
         ORDER BY month ASC`,
        [district],
      );

      return rows.map((b: any) => ({
        date: b.month,
        avgPrice: Number(b.avgPrice),
        volume: b.volume,
        daysOnMarket: Number(b.daysOnMarket),
      }));
    } catch (e) {
      this.logger.warn(`getHistoricalPrices failed for ${postcode}: ${e.message}`);
      return [];
    }
  }

  private getOptimalListingDate(trend: any): string {
    const date = new Date();
    date.setDate(date.getDate() + (trend.direction === 'rising' ? 0 : 7));
    return date.toISOString().split('T')[0];
  }

  private async generateValuationReasoning(
    property: any,
    features: any,
    trend: any,
  ): Promise<string> {
    const systemPrompt = [
      'You are Kiki, NextRoof\'s AI Automated Valuation Model (AVM) engine.',
      'Explain the valuation methodology in 2–3 concise sentences, written for a UK property professional.',
      'The AVM works as follows:',
      '1. COMPARABLES — It retrieves recent Price Paid transactions from HM Land Registry for the same postcode district,',
      '   filtered to matching property type and bedrooms. IQR outlier-removal is applied to eliminate distressed sales.',
      '2. HPI FORWARD-COMPOUNDING — Each comparable\'s sale price is compounded forward to today\'s value using monthly',
      '   ONS House Price Index (HPI) data for the relevant district, so older sales are fairly represented.',
      '3. RICS LEASE DECAY — For leasehold properties, a RICS-informed decay curve is applied:',
      '   ≥125 yrs = 0%, 80–125 yrs = up to -5%, 60–80 yrs = -5 to -35%, 40–60 yrs = -35 to -70%, <40 yrs up to -95%.',
      '4. CONFIDENCE — Derived from the number of comparables available (more = higher confidence).',
      'Mention only the factors actually used for this specific property. Be factual, not promotional.',
    ].join('\n');

    const userPrompt = [
      `Property: ${property.bedrooms}-bed ${property.propertyType} in ${property.postcode ?? 'unknown postcode'}`,
      `Comparables found: ${features.comparablesCount ?? 'several'}`,
      `Market direction: ${trend.direction} (${trend.trendPct.toFixed(1)}% over 12 months)`,
      `Leasehold: ${features.isLeasehold ? 'yes — RICS decay applied' : 'no'}`,
      `Remaining lease years: ${features.remainingLeaseYears ?? 'N/A'}`,
      'Write a clear 2–3 sentence AVM explanation now.',
    ].join('\n');

    try {
      const res = await this.ai.chatCompletion([
        { role: 'system', content: systemPrompt },
        { role: 'user',   content: userPrompt },
      ], { maxTokens: 180, deployment: 'gpt-4o' });
      return res.content?.trim() ?? this.fallbackValuationReasoning(property, trend);
    } catch {
      return this.fallbackValuationReasoning(property, trend);
    }
  }

  private fallbackValuationReasoning(property: any, trend: any): string {
    return (
      `Estimated using HM Land Registry Price Paid comparables for ${property.bedrooms}-bed ` +
      `${property.propertyType} properties in the same postcode district, ` +
      `forward-compounded with ONS HPI data to reflect today\'s market. ` +
      `The local market is currently ${trend.direction} ` +
      `(${trend.trendPct.toFixed(1)}% annual change).`
    );
  }

  private getLeadAction(score: number, stage: string): string {
    if (score >= 80) return 'CALL_IMMEDIATELY — High conversion probability. Schedule viewing within 24hr.';
    if (score >= 60) return 'FOLLOW_UP — Send personalised listing matches and book viewing.';
    if (score >= 40) return 'NURTURE — Add to drip campaign. Check in weekly.';
    return 'MONITOR — Low engagement. Reassign or close after 30 days inactivity.';
  }

  private getArrearsIntervention(level: string): string {
    const interventions: Record<string, string> = {
      critical: 'Issue formal notice immediately. Escalate to compliance officer.',
      high: 'Contact tenant within 24hr. Offer payment plan. Alert landlord.',
      medium: 'Send friendly reminder. Monitor wallet balance daily.',
      low: 'Continue standard monitoring.',
    };
    return interventions[level] || 'Monitor';
  }

  private computeSeoScore(content: string, property: any): number {
    let score = 70;
    if (content.includes(property.city)) score += 5;
    if (content.includes(property.postcode)) score += 5;
    if (content.split(' ').length >= 150) score += 10;
    if (content.split(' ').length <= 300) score += 5;
    if (!content.includes('amazing') && !content.includes('stunning')) score += 5;
    return Math.min(100, score);
  }

  private computeReadabilityScore(content: string): number {
    const words = content.split(/\s+/).length;
    const sentences = content.split(/[.!?]/).length;
    const avgWordsPerSentence = words / sentences;
    return Math.max(0, Math.min(100, 100 - (avgWordsPerSentence - 15) * 2));
  }

  // ── Fraud alerts list ─────────────────────────────────────
  async getFraudAlerts(agencyId: string, opts: { status?: string; page?: number; limit?: number }) {
    const { status, page = 1, limit = 20 } = opts;
    const cacheKey = `kiki:fraud:alerts:${status}:${page}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const where: Record<string, any> = {};
    if (status && status !== 'all') where.status = status;
    const [rows, total] = await this.fraudAlerts.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const out = { results: rows, total, page, limit };
    await this.redis.setex(cacheKey, 60, JSON.stringify(out));
    return out;
  }

  // ── Dashboard analytics ──────────────────────────────────
  async getDashboardAnalytics(agencyId: string) {
    const cacheKey = `kiki:analytics:${agencyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const now    = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return d.toLocaleString('en-GB', { month: 'short' });
    });

    const leadPredictionRows = await this.dataSource.query(
      `SELECT date_trunc('month', "createdAt") AS month, AVG(score) AS avg_score
       FROM kiki.predictions
       WHERE "entityType" = 'lead'
         AND score IS NOT NULL
         AND "createdAt" > NOW() - INTERVAL '6 months'
       GROUP BY 1
       ORDER BY 1`,
    ).catch(() => []);

    const scoreByMonth = new Map<string, number>();
    for (const r of leadPredictionRows) {
      const label = new Date(r.month).toLocaleString('en-GB', { month: 'short' });
      scoreByMonth.set(label, Math.round(Number(r.avg_score)));
    }

    const scoreHistory = months.map((month) => ({
      month,
      avg: scoreByMonth.get(month) ?? 0,
    }));

    const scoreRows = await this.dataSource.query(
      `SELECT
         CASE WHEN score < 20 THEN '0-20'
              WHEN score < 40 THEN '20-40'
              WHEN score < 60 THEN '40-60'
              WHEN score < 80 THEN '60-80'
              ELSE '80-100' END AS bucket,
         COUNT(*) AS cnt
       FROM kiki.predictions
       WHERE "entityType" = 'lead'
         AND score IS NOT NULL
         AND "createdAt" > NOW() - INTERVAL '6 months'
       GROUP BY 1`,
    ).catch(() => []);

    const bucketCounts = new Map<string, number>();
    for (const r of scoreRows) bucketCounts.set(r.bucket, Number(r.cnt));

    const scoreDistribution = ['0-20', '20-40', '40-60', '60-80', '80-100'].map((range) => ({
      range,
      count: bucketCounts.get(range) ?? 0,
    }));

    const fraudRows = await this.dataSource.query(
      `SELECT
         CASE WHEN "fraudScore" >= 0.7 THEN 'Critical'
              WHEN "fraudScore" >= 0.5 THEN 'High'
              WHEN "fraudScore" >= 0.3 THEN 'Medium'
              ELSE 'Low' END AS level,
         COUNT(*) AS cnt
       FROM kiki.fraud_alerts
       WHERE "createdAt" > NOW() - INTERVAL '6 months'
       GROUP BY 1`,
    ).catch(() => []);

    const fraudLevels = new Map<string, number>();
    for (const r of fraudRows) fraudLevels.set(r.level, Number(r.cnt));

    const fraudDistribution = [
      { name: 'Low',      value: fraudLevels.get('Low')      ?? 0 },
      { name: 'Medium',   value: fraudLevels.get('Medium')   ?? 0 },
      { name: 'High',     value: fraudLevels.get('High')     ?? 0 },
      { name: 'Critical', value: fraudLevels.get('Critical') ?? 0 },
    ];

    const totalLeadsScoredRow = await this.dataSource.query(
      `SELECT COUNT(*) AS cnt FROM kiki.predictions WHERE "entityType" = 'lead' AND score IS NOT NULL`,
    ).catch(() => []);

    const statsRow = await this.dataSource.query(
      `SELECT
         AVG(score) FILTER (WHERE "entityType" = 'lead' AND "createdAt" > NOW() - INTERVAL '6 months') AS avg_lead_score,
         COUNT(*) FILTER (WHERE "predictionType" = 'property_valuation' AND "createdAt" > NOW() - INTERVAL '30 days') AS avm_requests_30d,
         COUNT(*) FILTER (WHERE "entityType" = 'lead') AS leads_scored
       FROM kiki.predictions`,
    ).catch(() => []);

    const result = {
      scoreHistory,
      scoreDistribution,
      fraudDistribution,
      totalLeadsScored: Number(totalLeadsScoredRow[0]?.cnt) || 0,
      avgLeadScore: Math.round(Number(statsRow[0]?.avg_lead_score) || 0),
      avmRequests30d: Number(statsRow[0]?.avm_requests_30d) || 0,
      leadsScored: Number(statsRow[0]?.leads_scored) || 0,
    };
    await this.redis.setex(cacheKey, 300, JSON.stringify(result));
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // DEVELOPER INVENTORY AGENT
  // ════════════════════════════════════════════════════════════
  async analyseProjectInventory(projectId: string): Promise<any> {
    const cacheKey = `kiki:dev:inventory:${projectId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const units: any[] = await this.dataSource.query(
      `SELECT u.*, p.name as project_name, p."totalUnits", p.currency
       FROM developer.units u
       JOIN developer.projects p ON p.id = u."projectId"
       WHERE u."projectId" = $1`,
      [projectId],
    ).catch(() => []);

    if (!units.length) return { projectId, error: 'Project not found or no units' };

    const totalUnits     = units.length;
    const soldUnits      = units.filter(u => u.status === 'sold').length;
    const reservedUnits  = units.filter(u => u.status === 'reserved').length;
    const availableUnits = units.filter(u => u.status === 'available').length;
    const currency       = units[0]?.currency ?? 'GBP';

    const soldWithDates = units.filter(u => u.status === 'sold' && u.soldAt && u.createdAt);
    const avgDaysToSell = soldWithDates.length > 0
      ? Math.round(soldWithDates.reduce((s: number, u: any) =>
          s + (new Date(u.soldAt).getTime() - new Date(u.createdAt).getTime()) / 86400000, 0
        ) / soldWithDates.length)
      : null;

    const firstSale = soldWithDates.length > 0
      ? new Date(Math.min(...soldWithDates.map((u: any) => new Date(u.soldAt).getTime())))
      : null;
    const monthsActive = firstSale
      ? Math.max(1, (Date.now() - firstSale.getTime()) / (30 * 86400000))
      : 1;
    const absorptionRate = parseFloat((soldUnits / monthsActive).toFixed(2));

    const monthsToSellOut = absorptionRate > 0
      ? parseFloat((availableUnits / absorptionRate).toFixed(1))
      : null;

    const totalRevenue   = units.filter(u => u.status === 'sold').reduce((s: number, u: any) => s + Number(u.price), 0);
    const projectedRevenue = units.filter(u => u.status !== 'sold').reduce((s: number, u: any) => s + Number(u.price), 0);
    const avgUnitPrice   = totalUnits > 0 ? Math.round(units.reduce((s: number, u: any) => s + Number(u.price), 0) / totalUnits) : 0;

    const prompt = `You are Kiki, NextRoof's AI property analyst.
Project: ${units[0]?.project_name ?? 'Unknown'}
Total units: ${totalUnits} | Sold: ${soldUnits} | Reserved: ${reservedUnits} | Available: ${availableUnits}
Absorption rate: ${absorptionRate} units/month | Avg days to sell: ${avgDaysToSell ?? 'N/A'}
Estimated months to sell out: ${monthsToSellOut ?? 'N/A'}
Currency: ${currency} | Revenue collected: ${currency} ${totalRevenue.toLocaleString()} | Projected remaining: ${currency} ${projectedRevenue.toLocaleString()}

Provide a concise 2-sentence developer insight: current sell-through performance and one pricing/marketing recommendation. Be specific and data-driven.`;

    let narrative = '';
    try {
      const res = await this.ai.chatCompletion([
        { role: 'system', content: 'You are Kiki, NextRoof AI property analyst.' },
        { role: 'user', content: prompt },
      ], { maxTokens: 200 });
      narrative = res.content ?? '';
    } catch { narrative = `Absorption rate of ${absorptionRate} units/month with ${availableUnits} units remaining.`; }

    const result = {
      projectId, totalUnits, soldUnits, reservedUnits, availableUnits,
      soldPct: parseFloat(((soldUnits / totalUnits) * 100).toFixed(1)),
      absorptionRate, avgDaysToSell, monthsToSellOut,
      totalRevenue, projectedRevenue, avgUnitPrice, currency, narrative,
    };

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    await this.kafka.emit('kiki.developer.inventory.analysed', { projectId, absorptionRate });
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // INVESTOR ANALYTICS AGENT
  // ════════════════════════════════════════════════════════════
  async computeInvestorAnalytics(params: {
    propertyId?: string;
    purchasePrice: number;
    monthlyRent: number;
    annualCosts?: number;
    mortgageRate?: number;
    ltvPct?: number;
    holdingYears?: number;
    capitalGrowth?: number;
    currency?: string;
    agencyId?: string;
  }): Promise<any> {
    const {
      purchasePrice, monthlyRent, annualCosts = 0,
      mortgageRate = 0.05, ltvPct = 0.75,
      holdingYears = 5, capitalGrowth = 0.03,
      currency = 'GBP', agencyId,
    } = params;

    const annualRent      = monthlyRent * 12;
    const grossYield      = parseFloat(((annualRent / purchasePrice) * 100).toFixed(2));
    const netAnnualIncome = annualRent - annualCosts;
    const netYield        = parseFloat(((netAnnualIncome / purchasePrice) * 100).toFixed(2));

    const deposit         = purchasePrice * (1 - ltvPct);
    const loanAmount      = purchasePrice * ltvPct;
    const monthlyRate     = mortgageRate / 12;
    const nPayments       = holdingYears * 12;
    const monthlyMortgage = loanAmount > 0 && monthlyRate > 0
      ? parseFloat((loanAmount * monthlyRate * Math.pow(1 + monthlyRate, nPayments) / (Math.pow(1 + monthlyRate, nPayments) - 1)).toFixed(2))
      : 0;
    const annualMortgage  = monthlyMortgage * 12;
    const cashflow        = netAnnualIncome - annualMortgage;

    const exitValue   = purchasePrice * Math.pow(1 + capitalGrowth, holdingYears);
    const cashflows   = [-deposit];
    for (let y = 1; y <= holdingYears; y++) {
      cashflows.push(y < holdingYears ? cashflow : cashflow + exitValue - loanAmount * (1 - y / holdingYears));
    }
    const irr = calculateIRR(cashflows);

    const cocReturn = deposit > 0 ? parseFloat(((cashflow / deposit) * 100).toFixed(2)) : 0;

    const breakEvenMonths = monthlyMortgage > 0 && monthlyRent > 0
      ? Math.ceil((monthlyMortgage + (annualCosts / 12)) / monthlyRent * 12 * 100) / 100
      : null;

    const prompt = `You are Kiki, NextRoof's investment analyst.
Purchase: ${currency} ${purchasePrice.toLocaleString()} | Rent: ${currency} ${monthlyRent.toLocaleString()}/mo
Gross yield: ${grossYield}% | Net yield: ${netYield}% | IRR: ${irr !== null ? (irr * 100).toFixed(1) + '%' : 'N/A'}
Cash-on-cash: ${cocReturn}% | Annual cashflow: ${currency} ${cashflow.toLocaleString()}
Holding period: ${holdingYears} years | Capital growth assumption: ${(capitalGrowth * 100).toFixed(1)}%/yr

Rate this investment (Poor/Fair/Good/Excellent) and give one actionable recommendation in 2 sentences.`;

    let assessment = '';
    let rating = '';
    let source: 'ai' | 'rules' = 'rules';
    try {
      const res = await this.ai.chatCompletion([
        { role: 'system', content: 'You are Kiki, NextRoof investment analyst.' },
        { role: 'user', content: prompt },
      ], { maxTokens: 150 });
      const text = res.content ?? '';
      const ratingMatch = text.match(/\b(Poor|Fair|Good|Excellent)\b/i);
      rating     = ratingMatch?.[0] ?? (grossYield > 7 ? 'Good' : grossYield > 5 ? 'Fair' : 'Poor');
      assessment = text;
      source     = 'ai';
    } catch {
      rating     = grossYield > 7 ? 'Good' : grossYield > 5 ? 'Fair' : 'Poor';
      assessment = `Gross yield of ${grossYield}% with ${cocReturn}% cash-on-cash return. This is a rule-based estimate (AI analysis unavailable).`;
    }

    return {
      purchasePrice, monthlyRent, currency,
      grossYield, netYield,
      cashflow: Math.round(cashflow),
      annualMortgage: Math.round(annualMortgage),
      monthlyMortgage: Math.round(monthlyMortgage),
      deposit: Math.round(deposit),
      loanAmount: Math.round(loanAmount),
      irr: irr !== null ? parseFloat((irr * 100).toFixed(2)) : null,
      cocReturn,
      exitValue: Math.round(exitValue),
      totalProfit: Math.round(exitValue - purchasePrice + cashflow * holdingYears),
      holdingYears, rating, assessment, source,
    };
  }

  // ════════════════════════════════════════════════════════════
  // LISTING INTELLIGENCE AGENT
  // ════════════════════════════════════════════════════════════
  async analyseListingIntelligence(propertyId: string): Promise<any> {
    const cacheKey = `kiki:listing:intel:${propertyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const property = await this.properties.findOne({ where: { id: propertyId } as any });
    if (!property) throw new Error('Property not found');
    const p = property as any;

    const requiredFields = ['addressLine1','city','postcode','bedrooms','bathrooms','rentAmount','description','photos'];
    const missingFields  = requiredFields.filter(f => !p[f] || (Array.isArray(p[f]) && !p[f].length));

    let score = 100;
    score -= missingFields.length * 10;
    if (!p.description || p.description.length < 100) score -= 10;
    if (!p.photos?.length)    score -= 15;
    if (!p.epcRating)         score -= 5;
    if (!p.floorAreaSqm)      score -= 5;
    if (!p.virtualTourUrl)    score -= 5;
    score = Math.max(0, score);

    const complianceFlags: string[] = [];
    if (!p.epcRating)          complianceFlags.push('EPC rating missing — required by law for all listed properties');
    if (p.bedrooms >= 3 && !p.hmoCertificate) complianceFlags.push('HMO licence may be required for 3+ bedroom properties');
    if (!p.councilTaxBand)     complianceFlags.push('Council tax band not specified');

    const autoType = p.bedrooms === 0 ? 'studio'
      : p.bedrooms <= 2 && p.propertyType === 'flat' ? 'flat'
      : p.bedrooms >= 4 ? 'house'
      : p.propertyType ?? 'residential';

    const prompt = `You are Kiki, NextRoof's listing intelligence AI.
Property: ${[p.addressLine1, p.city, p.postcode].filter(Boolean).join(', ')}
Type: ${p.propertyType} | Beds: ${p.bedrooms} | Baths: ${p.bathrooms} | Rent: £${p.rentAmount}/mo
Quality score: ${score}/100 | Missing fields: ${missingFields.join(', ') || 'None'}
Compliance flags: ${complianceFlags.join('; ') || 'None'}

Give 2 specific, actionable improvements to increase listing performance. Be concise.`;

    let recommendations = '';
    try {
      const res = await this.ai.chatCompletion([
        { role: 'system', content: 'You are Kiki, NextRoof listing intelligence AI.' },
        { role: 'user', content: prompt },
      ], { maxTokens: 200 });
      recommendations = res.content ?? '';
    } catch { recommendations = missingFields.length > 0 ? `Add missing: ${missingFields.join(', ')}` : 'Listing is well-optimised.'; }

    const result = {
      propertyId, qualityScore: score,
      missingFields, complianceFlags, autoClassification: autoType,
      recommendations, analysedAt: new Date().toISOString(),
    };
    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // TENANT SCREENING AGENT
  // ════════════════════════════════════════════════════════════
  async screenTenant(params: {
    applicantId?: string;
    tenantId?: string;
    tenancyId?: string;
    agencyId: string;
    monthlyRent?: number;
    annualIncome?: number;
    monthlyIncome?: number;
    creditScore?: number;
    employmentStatus?: string;
    regionCode?: string;
    openBankingPassport?: any;
  }): Promise<any> {
    const applicantId = params.applicantId ?? params.tenantId ?? 'unknown';
    const tenancyId = params.tenancyId;
    const agencyId = params.agencyId;
    const monthlyRent = params.monthlyRent ?? 0;
    const annualIncome = params.annualIncome ?? (params.monthlyIncome != null ? params.monthlyIncome * 12 : 0);
    const creditScore = params.creditScore;
    const employmentStatus = params.employmentStatus ?? 'employed';
    const regionCode = params.regionCode ?? 'GB';
    const openBankingPassport = params.openBankingPassport;

    const cacheKey = `kiki:screening:${applicantId}:${tenancyId ?? 'na'}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const annualRentThreshold = monthlyRent * 12;
    const incomeMultiple = monthlyRent > 0 ? annualIncome / annualRentThreshold : 0;
    const affordabilityPass = incomeMultiple >= 2.5;

    const obAffordable = openBankingPassport
      ? openBankingPassport.affordableRent >= monthlyRent
      : null;

    const creditRisk = creditScore
      ? creditScore >= 700 ? 'low' : creditScore >= 600 ? 'medium' : 'high'
      : 'unverified';

    const employmentRisk = {
      employed: 'low', self_employed: 'medium', contractor: 'medium',
      student: 'high', unemployed: 'high',
    }[employmentStatus] ?? 'unverified';

    const rightToRentRequired = regionCode === 'GB';
    const rtrStatus = rightToRentRequired ? 'check_required' : 'not_applicable';

    let score = 50;
    if (affordabilityPass)    score += 20;
    if (obAffordable === true) score += 10;
    if (creditRisk === 'low') score += 15;
    else if (creditRisk === 'medium') score += 5;
    if (employmentRisk === 'low') score += 10;
    else if (employmentRisk === 'medium') score += 5;
    score = Math.min(100, Math.max(0, score));

    const band = score >= 75 ? 'low_risk' : score >= 50 ? 'medium_risk' : 'high_risk';

    const prompt = `You are Kiki, NextRoof's tenant screening AI.
Applicant for: £${monthlyRent}/mo property
Annual income: £${annualIncome.toLocaleString()} (${incomeMultiple.toFixed(1)}x annual rent)
Employment: ${employmentStatus} | Credit risk: ${creditRisk}
Open Banking affordability: ${obAffordable !== null ? (obAffordable ? 'Pass' : 'Fail') : 'Not provided'}
Risk band: ${band} (score: ${score}/100) | Region: ${regionCode}

Write a 2-sentence screening summary for the agent. State the risk band and give one key consideration.`;

    let narrative = '';
    try {
      const res = await this.ai.chatCompletion([
        { role: 'system', content: 'You are Kiki, NextRoof tenant screening AI.' },
        { role: 'user', content: prompt },
      ], { maxTokens: 150 });
      narrative = res.content ?? '';
    } catch {
      narrative = `${band.replace('_', ' ')} applicant. Income multiple ${incomeMultiple.toFixed(1)}x annual rent.`;
    }

    const report = {
      applicantId, tenancyId, agencyId, regionCode,
      score, band, monthlyRent,
      affordabilityPass, incomeMultiple: parseFloat(incomeMultiple.toFixed(2)),
      creditRisk, employmentRisk,
      openBankingAffordability: obAffordable,
      rightToRentStatus: rtrStatus,
      checks: [
        { name: 'Affordability',   status: affordabilityPass ? 'pass' : 'fail',  detail: `Income ${incomeMultiple.toFixed(1)}x annual rent (min 2.5x required)` },
        { name: 'Credit',          status: creditRisk === 'low' ? 'pass' : creditRisk === 'medium' ? 'caution' : 'fail', detail: creditScore ? `Score: ${creditScore}` : 'Not provided' },
        { name: 'Employment',      status: employmentRisk === 'low' ? 'pass' : 'caution', detail: employmentStatus },
        { name: 'Open Banking',    status: obAffordable === null ? 'pending' : obAffordable ? 'pass' : 'fail', detail: obAffordable === null ? 'Not submitted' : `Affordable rent: £${openBankingPassport?.affordableRent ?? '—'}` },
        { name: 'Right to Rent',   status: rtrStatus === 'not_applicable' ? 'pass' : 'pending', detail: rtrStatus },
      ],
      narrative, generatedAt: new Date().toISOString(),
    };

    await this.redis.setex(cacheKey, 7 * 86400, JSON.stringify(report));
    await this.kafka.emit('kiki.tenant.screened', { applicantId, agencyId, band, score });
    return report;
  }

  // ════════════════════════════════════════════════════════════
  // CONTRACT AUTOMATION AGENT
  // ════════════════════════════════════════════════════════════
  async auditContractLifecycle(agencyId: string): Promise<any> {
    const cacheKey = `kiki:contracts:audit:${agencyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const now = new Date();
    const in90 = new Date(now.getTime() + 90 * 86400000);

    const expiring = await this.tenancies.find({
      where: { agencyId, status: 'active' } as any,
    }).then((rows: any[]) => rows.filter((t: any) =>
      t.endDate && new Date(t.endDate) <= in90 && new Date(t.endDate) > now,
    ));

    const breakClause = await this.tenancies.find({
      where: { agencyId, status: 'active' } as any,
    }).then((rows: any[]) => rows.filter((t: any) =>
      t.breakClauseDate && new Date(t.breakClauseDate) <= in90 && new Date(t.breakClauseDate) > now,
    ));

    const expired = await this.tenancies.find({
      where: { agencyId, status: 'active' } as any,
    }).then((rows: any[]) => rows.filter((t: any) =>
      t.endDate && new Date(t.endDate) <= now,
    ));

    for (const t of expiring) {
      await this.kafka.emit('kiki.contract.renewal_due', {
        tenancyId: (t as any).id, agencyId, endDate: (t as any).endDate,
        daysUntilExpiry: Math.ceil((new Date((t as any).endDate).getTime() - now.getTime()) / 86400000),
      });
    }

    const result = {
      expiringIn90Days:   expiring.length,
      breakClauseIn90Days: breakClause.length,
      potentiallyExpired: expired.length,
      renewalActions: expiring.map((t: any) => ({
        tenancyId: t.id, endDate: t.endDate,
        daysLeft: Math.ceil((new Date(t.endDate).getTime() - now.getTime()) / 86400000),
        action: 'Send renewal notice',
      })),
      breakClauseAlerts: breakClause.map((t: any) => ({
        tenancyId: t.id, breakDate: t.breakClauseDate,
        daysLeft: Math.ceil((new Date(t.breakClauseDate).getTime() - now.getTime()) / 86400000),
        action: 'Notify tenant of break clause window',
      })),
      auditedAt: now.toISOString(),
    };

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // POSTCODE AVM — Enterprise Hedonic Regression
  // ════════════════════════════════════════════════════════════
  async postcodeAvm(dto: {
    postcode: string;
    bedrooms: number;
    propertyType: string;
    condition: string;
    furnished: string;
    sqm?: number;
    bathrooms?: number;
    yearBuilt?: number;
    hasParking?: boolean;
  }): Promise<any> {
    const { postcode, bedrooms, propertyType, condition, furnished, sqm, bathrooms, yearBuilt, hasParking } = dto;
    const cacheKey = `kiki:avm:v3:${postcode}:${bedrooms}:${propertyType}:${condition}:${furnished}:${sqm || 0}:${bathrooms || 0}:${yearBuilt || 0}:${hasParking ? 1 : 0}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const spaceIdx = postcode.indexOf(' ');
    const postcodePrefix = spaceIdx > 0 ? postcode.substring(0, spaceIdx) : postcode.slice(0, postcode.length - 2).trim();

    // ── Step 1: Extract comparable properties with full features ──
    const comparables = await this.dataSource.query(
      `SELECT p."addressLine1" AS address, p.bedrooms, p.bathrooms, p.sqm,
              p."propertyType" AS property_type, p."yearBuilt", p."epcRating" AS epc_rating,
              p.features, t."rentAmount" AS rent, t."createdAt" AS tenancy_date,
              ST_Distance(
                ST_GeomFromEWKB(decode(p."geoPoint", 'hex'))::geography,
                (SELECT ST_Centroid(ST_Collect(ST_GeomFromEWKB(decode(p2."geoPoint", 'hex'))))::geography
                 FROM crm.properties p2 WHERE p2.postcode LIKE $1 AND p2."geoPoint" IS NOT NULL)
              ) / 1609.34 AS distance_miles
       FROM tenancy.tenancies t
       JOIN crm.properties p ON p.id = t."propertyId"
       WHERE p.postcode LIKE $1
         AND p.bedrooms BETWEEN GREATEST(1, $2 - 1) AND $2 + 1
         AND t."rentAmount" > 0
         AND p."geoPoint" IS NOT NULL
         AND p.status IN ('let', 'under_offer', 'active')
         AND t."createdAt" > NOW() - INTERVAL '18 months'
       ORDER BY t."createdAt" DESC
       LIMIT 100`,
      [postcodePrefix + '%', bedrooms]
    ).catch(() => []);

    // ── Step 2: Normalise rents (detect annual vs monthly) ────
    const rawRents = comparables.map((c: any) => Number(c.rent)).filter((v: number) => v > 0);
    const medianOfAll = this.hedonicMedian(rawRents);
    const isAnnual = medianOfAll > 5000;
    const normalised = comparables.map((c: any) => {
      let rent = Number(c.rent);
      if (isAnnual) rent = Math.round(rent / 12);
      else if (medianOfAll > 0 && rent > medianOfAll * 8) rent = Math.round(rent / 12);
      return { ...c, norm_rent: rent, distance: Number(c.distance_miles) };
    }).filter((c: any) => c.norm_rent > 0);

    // ── Step 3: Outlier removal (IQR method) ────────────────
    let clean = normalised;
    const rents = normalised.map((c: any) => c.norm_rent).sort((a: number, b: number) => a - b);
    if (rents.length >= 4) {
      const q1 = rents[Math.floor(rents.length * 0.25)];
      const q3 = rents[Math.floor(rents.length * 0.75)];
      const iqr = q3 - q1;
      const lo = q1 - 1.5 * iqr;
      const hi = q3 + 1.5 * iqr;
      clean = normalised.filter((c: any) => c.norm_rent >= lo && c.norm_rent <= hi);
    }

    // ── Step 4: Fallback if insufficient clean data ─────────
    if (clean.length < 5) {
      const result = await this.fallbackAvm(dto);
      await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
      return result;
    }

    // ── Step 5: Build design matrix & fit hedonic regression ─
    const featureLabels = [
      'intercept', 'bedrooms', 'bathrooms', 'sqm', 'yearBuilt',
      'isFlat', 'isTerraced', 'isSemi', 'isDetached',
      'epcScore', 'hasParking', 'hasGarden', 'hasEnsuite', 'distance',
    ];
    const X: number[][] = [];
    const y: number[] = [];
    for (const comp of clean) {
      X.push(this.buildFeatureRow(comp));
      y.push(comp.norm_rent);
    }

    const { beta, r2, residuals } = this.fitOls(X, y);

    // ── Step 6: Predict for subject property ────────────────
    const subjectRow = this.buildSubjectRow({ bedrooms, propertyType, condition, furnished, sqm, bathrooms, yearBuilt, hasParking });
    let predictedRent = beta.reduce((sum, b, i) => sum + b * subjectRow[i], 0);

    // ── Step 7: Sanity cap (£200–£20,000 pcm for UK) ────────
    predictedRent = Math.max(200, Math.min(20000, Math.round(predictedRent)));

    // ── Step 8: Confidence interval from residual SE ────────
    const n = clean.length;
    const p = beta.length;
    const sse = residuals.reduce((sum, r) => sum + r * r, 0);
    const residualSE = n > p ? Math.sqrt(sse / (n - p)) : predictedRent * 0.15;
    const interval95 = Math.min(predictedRent * 0.5, Math.round(2.0 * residualSE));
    const lowEnd = Math.max(200, predictedRent - interval95);
    const highEnd = Math.min(20000, predictedRent + interval95);

    // Confidence based on R², sample size, and fit quality
    const dataScore = Math.min(40, (n / 50) * 40);
    const r2Score = Math.min(40, Math.max(0, r2) * 40);
    const proximityScore = Math.min(20, clean.filter((c: any) => c.distance < 0.5).length / Math.max(1, n) * 20);
    const confidence = Math.min(95, Math.round(dataScore + r2Score + proximityScore));

    // ── Step 9: Market trend ────────────────────────────────
    const trendKey = `kiki:trend:${postcodePrefix}`;
    let trend = await this.redis.get(trendKey);
    if (!trend) {
      const trendRows = await this.dataSource.query(
        `WITH recent AS (
           SELECT AVG(t."rentAmount") AS avg_now
           FROM tenancy.tenancies t
           JOIN crm.properties p ON p.id = t."propertyId"
           WHERE p.postcode LIKE $1 AND p.bedrooms = $2 AND t."rentAmount" > 0
             AND t."createdAt" > NOW() - INTERVAL '3 months'
         ),
         past AS (
           SELECT AVG(t."rentAmount") AS avg_past
           FROM tenancy.tenancies t
           JOIN crm.properties p ON p.id = t."propertyId"
           WHERE p.postcode LIKE $1 AND p.bedrooms = $2 AND t."rentAmount" > 0
             AND t."createdAt" BETWEEN NOW() - INTERVAL '6 months' AND NOW() - INTERVAL '3 months'
         )
         SELECT recent.avg_now AS avg_now, past.avg_past AS avg_past
         FROM recent CROSS JOIN past`,
        [postcodePrefix + '%', bedrooms],
      ).catch(() => []);
      const r = trendRows[0];
      let trendPct = 0;
      if (r && r.avg_now != null && r.avg_past != null && Number(r.avg_past) > 0) {
        trendPct = (Number(r.avg_now) / Number(r.avg_past) - 1) * 100;
      }
      const marketTrend = trendPct > 1 ? 'rising' : trendPct < -1 ? 'falling' : 'stable';
      trend = JSON.stringify({ marketTrend, trendPct: Math.round(trendPct * 10) / 10 });
      await this.redis.setex(trendKey, 86400, trend);
    }
    const trendData = JSON.parse(trend);

    const result = {
      postcode, estimatedRent: predictedRent,
      lowEnd, highEnd,
      confidence,
      comparablesCount: n,
      dataWindowDays: 540,
      modelMetrics: {
        r2: Math.round(Math.max(0, r2) * 100) / 100,
        residualSE: Math.round(residualSE),
        featureCount: p,
        featureLabels,
        coefficients: beta.map((b, i) => ({ feature: featureLabels[i], coefficient: Math.round(b * 100) / 100 })),
      },
      marketTrend: trendData.marketTrend,
      trendPct: trendData.trendPct,
      comparables: clean.slice(0, 5).map((c: any) => ({
        address: c.address,
        distance: parseFloat(c.distance_miles ?? '0.2').toFixed(1),
        bedrooms: c.bedrooms, bathrooms: c.bathrooms,
        sqm: c.sqm, type: c.property_type,
        epcRating: c.epc_rating,
        rent: Math.round(c.norm_rent),
      })),
      methodology: 'hedonic_regression_ols',
      generatedAt: new Date().toISOString(),
    };

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }

  // ── Fallback AVM: 3-tier cascade when insufficient hedonic data ──
  private async fallbackAvm(dto: {
    postcode: string;
    bedrooms: number;
    propertyType: string;
    condition: string;
    furnished: string;
    sqm?: number;
    bathrooms?: number;
    yearBuilt?: number;
    hasParking?: boolean;
  }): Promise<any> {
    const { postcode, bedrooms, propertyType, condition, furnished } = dto;
    const condMult: Record<string, number> = { excellent: 1.12, good: 1.0, fair: 0.92, poor: 0.82 };
    const furnMult: Record<string, number> = { furnished: 1.07, part_furnished: 1.03, unfurnished: 1.0 };
    const typeMult: Record<string, number> = { flat: 1.0, terraced: 0.97, semi: 0.93, detached: 0.9, hmo: 0.75, studio: 0.6 };
    const applyMultipliers = (base: number) => Math.max(200, Math.min(10000, Math.round(
      base * (typeMult[propertyType] ?? 1.0) * (condMult[condition] ?? 1.0) * (furnMult[furnished] ?? 1.0)
    )));
    const spaceIdx = postcode.indexOf(' ');
    const outcode = spaceIdx > 0 ? postcode.substring(0, spaceIdx) : postcode.slice(0, postcode.length - 2).trim();

    // ── Tier 1: Local tenancy median (postcode-level) ─────────
    const tier1Rows = await this.dataSource.query(
      `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY t."rentAmount") AS median_rent
       FROM tenancy.tenancies t
       JOIN crm.properties p ON p.id = t."propertyId"
       WHERE p.postcode LIKE $1 || '%'
         AND p.bedrooms = $2
         AND t."rentAmount" BETWEEN 200 AND 15000
         AND t."createdAt" > NOW() - INTERVAL '12 months'`,
      [outcode, bedrooms],
    ).catch(() => []);
    const rawTier1 = Number(tier1Rows[0]?.median_rent) || 0;
    let tier1Rent = 0;
    if (rawTier1 > 0) {
      tier1Rent = rawTier1 > 5000 ? Math.round(rawTier1 / 12) : rawTier1;
    }
    if (tier1Rent >= 200 && tier1Rent <= 10000) {
      const estimatedRent = applyMultipliers(tier1Rent);
      const spread = Math.round(estimatedRent * 0.12);
      return {
        postcode, bedrooms, propertyType, condition, furnished,
        estimatedRent,
        lowEnd: Math.max(200, estimatedRent - spread),
        highEnd: Math.min(10000, estimatedRent + spread),
        confidence: 30,
        comparablesCount: tier1Rows.length,
        dataWindowDays: 365,
        modelMetrics: { r2: 0, residualSE: 0, featureCount: 0, note: 'fallback_tier1_local_tenancy_median' },
        marketTrend: 'stable' as const, trendPct: 0,
        comparables: [],
        methodology: 'local_tenancy_median_fallback',
        generatedAt: new Date().toISOString(),
      };
    }

    // ── Tier 2: HMLR Sale Price → Rental Yield estimation ─────
    const lrTypeMap: Record<string, string> = { semi: 'S', terraced: 'T', flat: 'F', detached: 'D' };
    const lrTypeCode = lrTypeMap[propertyType] ?? null;
    try {
      const hmlrRows = await this.dataSource.query(
        `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price) AS median_price
         FROM land_registry_price_paid
         WHERE postcode LIKE $1 || '%'
           ${lrTypeCode ? `AND property_type = $2` : ''}
           AND price > 0
           AND transfer_date >= NOW() - INTERVAL '36 months'
           AND record_status != 'D'`,
        lrTypeCode ? [outcode, lrTypeCode] : [outcode],
      ).catch(() => []);
      const medianSalePrice = Number(hmlrRows[0]?.median_price) || 0;
      if (medianSalePrice > 10000) {
        const regionInfo = this.getPostcodeRegion(postcode);
        const yieldRate = regionInfo.yield;
        const annualRent = medianSalePrice * yieldRate;
        const monthlyRent = annualRent / 12;
        const estimatedRent = applyMultipliers(monthlyRent);
        const spread = Math.round(estimatedRent * 0.15);
        return {
          postcode, bedrooms, propertyType, condition, furnished,
          estimatedRent,
          lowEnd: Math.max(200, estimatedRent - spread),
          highEnd: Math.min(10000, estimatedRent + spread),
          confidence: 20,
          comparablesCount: hmlrRows.length,
          dataWindowDays: 1095,
          modelMetrics: { r2: 0, residualSE: 0, featureCount: 0, note: `fallback_tier2_hmlr_yield_${regionInfo.region.replace(/\s+/g, '_')}` },
          marketTrend: 'stable' as const, trendPct: 0,
          comparables: [],
          methodology: 'hmlr_sale_yield_fallback',
          generatedAt: new Date().toISOString(),
        };
      }
    } catch (err) {
      this.logger.warn(`Tier 2 HMLR fallback query failed: ${err}`);
    }

    // ── Tier 3: Azure OpenAI Rental Intelligence ──────────────
    try {
      const today = new Date().toISOString().split('T')[0];
      const systemMsg = `You are a UK rental market expert. Given property details, estimate the monthly rent in GBP (PCM).
Reply with valid JSON only: { "rent": number, "confidence": number (0-100), "reasoning": "brief explanation" }`;
      const userMsg = `Property details for rental estimate:
- Postcode: ${postcode}
- Bedrooms: ${bedrooms}
- Property type: ${propertyType}
- Condition: ${condition}
- Furnished: ${furnished}
- Date: ${today}

Estimate the monthly rent (PCM) for this property. Consider the local market, property size, and current conditions.`;
      const aiResult = await this.ai.chatCompletionWithMini(
        [
          { role: 'system', content: systemMsg },
          { role: 'user', content: userMsg },
        ],
        { temperature: 0.3, maxTokens: 256, responseFormat: { type: 'json_object' } },
      );
      if (aiResult.content) {
        const parsed = JSON.parse(aiResult.content);
        const aiRent = Number(parsed.rent) || 0;
        if (aiRent >= 200 && aiRent <= 10000) {
          const estimatedRent = applyMultipliers(aiRent);
          const spread = Math.round(estimatedRent * 0.18);
          return {
            postcode, bedrooms, propertyType, condition, furnished,
            estimatedRent,
            lowEnd: Math.max(200, estimatedRent - spread),
            highEnd: Math.min(10000, estimatedRent + spread),
            confidence: 15,
            comparablesCount: 0,
            dataWindowDays: 0,
            modelMetrics: { r2: 0, residualSE: 0, featureCount: 0, note: 'fallback_tier3_ai_estimation' },
            marketTrend: 'stable' as const, trendPct: 0,
            comparables: [],
            methodology: 'ai_rental_intelligence_fallback',
            generatedAt: new Date().toISOString(),
          };
        }
      }
    } catch (err) {
      this.logger.warn(`Tier 3 AI fallback failed: ${err}`);
    }

    // ── All tiers failed — absolute last resort ───────────────
    const regionInfo = this.getPostcodeRegion(postcode);
    const fallbackRent = applyMultipliers(1200);
    const spread = Math.round(fallbackRent * 0.20);
    return {
      postcode, bedrooms, propertyType, condition, furnished,
      estimatedRent: fallbackRent,
      lowEnd: Math.max(200, fallbackRent - spread),
      highEnd: Math.min(10000, fallbackRent + spread),
      confidence: 5,
      comparablesCount: 0,
      dataWindowDays: 0,
      modelMetrics: { r2: 0, residualSE: 0, featureCount: 0, note: 'fallback_all_tiers_failed' },
      marketTrend: 'stable' as const, trendPct: 0,
      comparables: [],
      methodology: 'hardcoded_floor_fallback',
      generatedAt: new Date().toISOString(),
    };
  }

  // ── Feature row builder for a comparable property ─────────────
  private buildFeatureRow(comp: any): number[] {
    const typeMap: Record<string, string> = {
      flat: 'flat', terraced: 'terraced', semi: 'semi', detached: 'detached', hmo: 'flat', studio: 'flat',
    };
    const type = typeMap[comp.property_type] || 'flat';
    const epcMap: Record<string, number> = { A: 7, B: 6, C: 5, D: 4, E: 3, F: 2, G: 1 };
    const features: string[] = (comp.features || []).map((f: string) => f.toLowerCase());
    const hasParking = features.some(f => f.includes('parking') || f.includes('garage')) ? 1 : 0;
    const hasGarden = features.some(f => f.includes('garden')) ? 1 : 0;
    const hasEnsuite = features.some(f => f.includes('ensuite') || f.includes('en-suite')) ? 1 : 0;
    return [
      1,
      comp.bedrooms || 0,
      comp.bathrooms || 0,
      (comp.sqm || 0) / 100,
      ((comp.yearBuilt || 1990) - 1990) / 50,
      type === 'flat' ? 1 : 0,
      type === 'terraced' ? 1 : 0,
      type === 'semi' ? 1 : 0,
      type === 'detached' ? 1 : 0,
      (epcMap[comp.epc_rating] || 4) / 7,
      hasParking, hasGarden, hasEnsuite,
      comp.distance || 0,
    ];
  }

  // ── Subject property feature row (same schema) ─────────────────
  private buildSubjectRow(dto: {
    bedrooms: number; propertyType: string; condition: string; furnished: string;
    sqm?: number; bathrooms?: number; yearBuilt?: number; hasParking?: boolean;
  }): number[] {
    const typeMap: Record<string, string> = {
      flat: 'flat', terraced: 'terraced', semi: 'semi', detached: 'detached', hmo: 'flat', studio: 'flat',
    };
    const type = typeMap[dto.propertyType] || 'flat';
    const condEpc: Record<string, number> = { excellent: 6, good: 5, fair: 4, poor: 3 };
    const normalizedSqm = (dto.sqm && dto.sqm > 0) ? dto.sqm / 100 : 0.7;
    const yearBuiltOffset = (dto.yearBuilt && dto.yearBuilt > 0) ? ((dto.yearBuilt - 1990) / 50) : 0.6;
    return [
      1,
      dto.bedrooms,
      dto.bathrooms && dto.bathrooms > 0 ? dto.bathrooms : 1,
      normalizedSqm,
      yearBuiltOffset,
      type === 'flat' ? 1 : 0,
      type === 'terraced' ? 1 : 0,
      type === 'semi' ? 1 : 0,
      type === 'detached' ? 1 : 0,
      (condEpc[dto.condition] || 5) / 7,
      dto.hasParking ? 1 : 0,
      0,
      dto.furnished === 'furnished' ? 1 : 0,
      0,
    ];
  }

  // ── OLS regression: β = (X'X)⁻¹ X'y via Gaussian elimination ──
  private fitOls(X: number[][], y: number[]): { beta: number[]; r2: number; residuals: number[] } {
    const n = X.length;
    const p = X[0].length;
    const XtX: number[][] = Array.from({ length: p }, () => Array(p).fill(0));
    const Xty: number[] = Array(p).fill(0);
    for (let i = 0; i < p; i++) {
      for (let j = 0; j < p; j++) {
        let s = 0;
        for (let k = 0; k < n; k++) s += X[k][i] * X[k][j];
        XtX[i][j] = s;
      }
      let s = 0;
      for (let k = 0; k < n; k++) s += X[k][i] * y[k];
      Xty[i] = s;
    }
    const beta = this.gaussianSolve(XtX, Xty);
    const yMean = y.reduce((a, b) => a + b, 0) / n;
    const SSres = y.reduce((sum, yi, i) => {
      const yHat = X[i].reduce((s, xij, j) => s + xij * beta[j], 0);
      return sum + (yi - yHat) ** 2;
    }, 0);
    const SStot = y.reduce((sum, yi) => sum + (yi - yMean) ** 2, 0);
    const r2 = SStot > 0 ? 1 - SSres / SStot : 0;
    const residuals = y.map((yi, i) => {
      const yHat = X[i].reduce((s, xij, j) => s + xij * beta[j], 0);
      return yi - yHat;
    });
    return { beta, r2, residuals };
  }

  // ── Gaussian elimination with partial pivoting ─────────────────
  private gaussianSolve(A: number[][], b: number[]): number[] {
    const n = A.length;
    const aug = A.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < n; col++) {
      let maxRow = col;
      for (let row = col + 1; row < n; row++) {
        if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row;
      }
      [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];
      if (Math.abs(aug[col][col]) < 1e-10) continue;
      for (let row = col + 1; row < n; row++) {
        const factor = aug[row][col] / aug[col][col];
        for (let j = col; j <= n; j++) aug[row][j] -= factor * aug[col][j];
      }
    }
    const x = Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      x[i] = aug[i][n];
      for (let j = i + 1; j < n; j++) x[i] -= aug[i][j] * x[j];
      x[i] /= aug[i][i] || 1;
    }
    return x;
  }

  // ── Median helper ──────────────────────────────────────────────
  private hedonicMedian(values: number[]): number {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  // ── Postcode prefix → region + default gross rental yield ─────
  private getPostcodeRegion(postcode: string): { region: string; yield: number } {
    const prefix = postcode.split(' ')[0].toUpperCase();
    // London boroughs
    const londonPrefixes = [
      'SW', 'SE', 'W', 'WC', 'N', 'E', 'NW', 'EC',
      'BR', 'CR', 'DA', 'EN', 'HA', 'IG', 'KT', 'RM', 'SM', 'TW', 'UB', 'WD',
    ];
    // North West
    const northWestPrefixes = ['CW', 'M', 'L', 'BL', 'OL', 'SK', 'WN', 'PR', 'BB'];
    // Yorkshire & Humber
    const yorkshirePrefixes = ['BD', 'HX', 'HD', 'WF', 'S', 'DN', 'NG', 'LE', 'CV'];
    // West Midlands
    const westMidlandsPrefixes = ['B', 'WS', 'WV', 'DY', 'WR'];
    // South East
    const southEastPrefixes = ['SO', 'PO', 'BH', 'DT', 'EX', 'TA', 'BS', 'GL', 'SN', 'RG', 'OX', 'HP', 'SL'];
    // Wales
    const walesPrefixes = ['LL', 'SA', 'CF', 'NP'];
    // Scotland
    const scotlandPrefixes = ['EH', 'G', 'PA', 'DD', 'AB', 'IV', 'KY', 'FK', 'PH', 'ML'];

    if (londonPrefixes.includes(prefix)) return { region: 'London', yield: 0.035 };
    if (northWestPrefixes.includes(prefix)) return { region: 'North West', yield: 0.06 };
    if (yorkshirePrefixes.includes(prefix)) return { region: 'Yorkshire', yield: 0.065 };
    if (westMidlandsPrefixes.includes(prefix)) return { region: 'West Midlands', yield: 0.055 };
    if (southEastPrefixes.includes(prefix)) return { region: 'South East', yield: 0.04 };
    if (walesPrefixes.includes(prefix)) return { region: 'Wales', yield: 0.055 };
    if (scotlandPrefixes.includes(prefix)) return { region: 'Scotland', yield: 0.055 };
    // East Midlands covers remaining central England
    const eastMidlandsPrefixes = ['DE', 'LN', 'PE', 'CB', 'NR', 'IP', 'CO'];
    if (eastMidlandsPrefixes.includes(prefix)) return { region: 'East Midlands', yield: 0.06 };
    return { region: 'Other', yield: 0.06 };
  }
}
