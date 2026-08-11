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
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice, Property, Lead, Tenancy, Transaction } from '../common/entities/entities';
import { AiFeedbackService } from '../ai-training/ai-feedback.service';

// ── Additional Return Types ────────────────────────────────────
export interface FraudAlertResult {
  results: any[];
  total: number;
  page: number;
  limit: number;
}

export interface DashboardAnalyticsResult {
  scoreHistory: { month: string; avg: number }[];
  scoreDistribution: { range: string; count: number }[];
  fraudDistribution: { name: string; value: number }[];
  totalLeadsScored: number;
}

export interface ProjectInventoryResult {
  projectId: string;
  error?: string;
  totalUnits: number;
  soldUnits: number;
  reservedUnits: number;
  availableUnits: number;
  soldPct: number;
  absorptionRate: number;
  avgDaysToSell: number | null;
  monthsToSellOut: number | null;
  totalRevenue: number;
  projectedRevenue: number;
  avgUnitPrice: number;
  currency: string;
  narrative: string;
}

export interface InvestorAnalyticsResult {
  purchasePrice: number;
  monthlyRent: number;
  currency: string;
  grossYield: number;
  netYield: number;
  cashflow: number;
  annualMortgage: number;
  monthlyMortgage: number;
  deposit: number;
  loanAmount: number;
  irr: number | null;
  cocReturn: number;
  exitValue: number;
  totalProfit: number;
  holdingYears: number;
  rating: string;
  assessment: string;
  source?: 'ai' | 'rules';
}

export interface ListingIntelligenceResult {
  propertyId: string;
  qualityScore: number;
  missingFields: string[];
  complianceFlags: string[];
  autoClassification: string;
  recommendations: string;
  analysedAt: string;
}

export interface TenantScreeningResult {
  applicantId: string;
  tenancyId?: string;
  agencyId: string;
  regionCode: string;
  score: number;
  band: string;
  monthlyRent: number;
  affordabilityPass: boolean;
  incomeMultiple: number;
  creditRisk: string;
  employmentRisk: string;
  openBankingAffordability: boolean | null;
  rightToRentStatus: string;
  checks: { name: string; status: string; detail: string }[];
  narrative: string;
  generatedAt: string;
}

export interface ContractLifecycleResult {
  expiringIn90Days: number;
  breakClauseIn90Days: number;
  potentiallyExpired: number;
  renewalActions: { tenancyId: string; endDate: Date; daysLeft: number; action: string }[];
  breakClauseAlerts: { tenancyId: string; breakDate: Date; daysLeft: number; action: string }[];
  auditedAt: string;
  aiPortfolioInsight?: string;
}

export interface PostcodeAvmResult {
  postcode: string;
  estimatedRent: number;
  lowEnd: number;
  highEnd: number;
  confidence: number;
  comparablesCount: number;
  dataWindowDays: number;
  marketTrend: string;
  trendPct: number;
  comparables: { distance: string; bedrooms: number; type: string; rent: number }[];
  generatedAt: string;
}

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
}

export interface LeadScoreResult {
  score: number;
  tier: 'hot' | 'warm' | 'cold';
  conversionProbability: number;
  signals: SignalItem[];
  recommendedAction: string;
  timeToConvert: number;
  aiNarrative?: string;
}

export interface ArrearsPrediction {
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  probability30d: number;
  probability60d: number;
  probability90d: number;
  signals: SignalItem[];
  recommendedIntervention: string;
  aiAnalysis?: string;
}

export interface FraudAssessment {
  fraudScore: number;
  isHighRisk: boolean;
  alertType: string;
  signals: FraudSignal[];
  shouldAutoFreeze: boolean;
  recommendation: string;
  aiAnalysis?: string;
}

export interface DynamicPricingResult {
  suggestedPrice: number;
  currentPrice: number;
  deltaPct: number;
  confidence: number;
  reasoning: string;
  marketData: MarketDataPoint[];
  optimalListingDate: string;
  aiStrategy?: string;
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
  aiRationale?: string;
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
    @InjectRepository(KikiPrediction) private predictions: Repository<KikiPrediction>,
    @InjectRepository(FraudAlert) private fraudAlerts: Repository<FraudAlert>,
    @InjectRepository(KikiContentGeneration) private contentGen: Repository<KikiContentGeneration>,
    @InjectRepository(KikiDynamicPrice) private dynamicPrices: Repository<KikiDynamicPrice>,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRepository(Lead) private leads: Repository<Lead>,
    @InjectRepository(Tenancy) private tenancies: Repository<Tenancy>,
    @InjectRepository(Transaction) private transactions: Repository<Transaction>,
    @InjectRedis() private redis: Redis,
    @InjectDataSource() private dataSource: DataSource,
    private readonly ai: AzureOpenAIClient,
    private kafka: KafkaProducerService,
    private feedbackService: AiFeedbackService,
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
    const adjustedPrice = basePrice * (1 + trend.trendPct / 100);

    const confidence = Math.min(0.95, 0.6 + (comparables.length / 50) * 0.35);
    const rangeSpread = adjustedPrice * (1 - confidence) * 0.5;

    const result: PropertyValuationResult = {
      estimatedPrice: Math.round(adjustedPrice / 100) * 100,
      confidence,
      rangeLow: Math.round((adjustedPrice - rangeSpread) / 100) * 100,
      rangeHigh: Math.round((adjustedPrice + rangeSpread) / 100) * 100,
      comparables: comparables.slice(0, 5),
      marketTrend: trend.direction,
      trendPct: trend.trendPct,
      reasoning: await this.generateValuationReasoning(property, features, trend),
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
    }).catch((err) => { this.logger.warn(`recordOutcome failed: ${err instanceof Error ? err.message : err}`); });

    await this.kafka.emit('kiki.valuation.completed', {
      propertyId, estimatedPrice: result.estimatedPrice, confidence,
    });

    return result;
  }

  // ══════════════════════════════════════════════════════════
  // LEAD SCORING ENGINE
  // ══════════════════════════════════════════════════════════
  async scoreLead(leadId: string): Promise<LeadScoreResult> {
    const leadRow = await this.leads.findOne({
      where: { id: leadId },
      relations: ['client', 'property', 'agent'],
    }) as unknown as Record<string, any>;

    const signals: SignalItem[] = [];
    let rawScore = 0;

    if (leadRow.property && leadRow.budgetMax >= leadRow.property.price) {
      const ratio = leadRow.budgetMax / leadRow.property.price;
      const pts = Math.min(25, Math.round(ratio * 20));
      rawScore += pts;
      signals.push({ key: 'budget_fit', label: 'Budget aligns with price', weight: pts, direction: 'positive' });
    }

    const kycScores: Record<string, number> = { approved: 20, in_review: 10, pending: 5 };
    const kycPts = kycScores[leadRow.client?.kycStatus] || 0;
    rawScore += kycPts;
    if (kycPts > 0) signals.push({ key: 'kyc', label: 'KYC status', weight: kycPts, direction: kycPts > 10 ? 'positive' : 'negative' });

    const viewings = leadRow.viewingsCount || 0;
    const engPts = Math.min(20, viewings * 7);
    rawScore += engPts;
    if (engPts > 0) signals.push({ key: 'engagement', label: `${viewings} viewing(s) booked`, weight: engPts, direction: 'positive' });

    if (leadRow.avgResponseHrs < 2) {
      rawScore += 15;
      signals.push({ key: 'response_speed', label: 'Responds quickly (<2hr)', weight: 15, direction: 'positive' });
    } else if (leadRow.avgResponseHrs < 24) {
      rawScore += 8;
    }

    const stagePts: Record<string, number> = {
      negotiation: 10, proposal: 7, qualified: 5, contacted: 2, new: 0,
    };
    const stagePtsVal = stagePts[leadRow.stage] || 0;
    rawScore += stagePtsVal;

    if (leadRow.client?.annualIncome && leadRow.property) {
      const affordRatio = leadRow.client.annualIncome / (leadRow.property.price * 4.5);
      if (affordRatio >= 1) { rawScore += 10; signals.push({ key: 'income', label: 'Income-verified', weight: 10, direction: 'positive' }); }
    }

    const score = Math.min(100, rawScore);
    const tier = score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold';
    const conversionProbability = score / 100 * 0.85;

    let aiNarrative = '';
    try {
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's lead scoring AI. Analyse this lead and provide a 2-sentence assessment of their conversion likelihood and the best follow-up strategy. Be specific and actionable.` },
        { role: 'user', content: `Lead score: ${score}/100 (${tier})
Budget fit: ${signals.find(s => s.key === 'budget_fit')?.weight ?? 0}/25
KYC: ${leadRow.client?.kycStatus ?? 'unknown'}
Viewings: ${leadRow.viewingsCount ?? 0}
Response time: ${leadRow.avgResponseHrs ?? 'N/A'} hrs
Stage: ${leadRow.stage}
Property: ${leadRow.property?.addressLine1 ?? 'N/A'} | £${leadRow.property?.price?.toLocaleString() ?? 'N/A'}
Client: ${leadRow.client?.firstName ?? ''} ${leadRow.client?.lastName ?? ''}
Income verified: ${signals.some(s => s.key === 'income') ? 'Yes' : 'No'}` },
      ], { maxTokens: 200, deployment: 'gpt-4o' });
      aiNarrative = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    const result: LeadScoreResult = {
      score, tier, conversionProbability, signals,
      recommendedAction: this.getLeadAction(score, leadRow.stage),
      timeToConvert: Math.round((100 - score) * 0.4),
      aiNarrative: aiNarrative || undefined,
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
    }).catch((err) => { this.logger.warn(`recordOutcome failed: ${err instanceof Error ? err.message : err}`); });

    await this.kafka.emit('kiki.lead.scored', { leadId, score, tier });
    return result;
  }

  // ══════════════════════════════════════════════════════════
  // RENT ARREARS PREDICTION
  // ══════════════════════════════════════════════════════════
  async predictArrears(tenancyId: string): Promise<ArrearsPrediction> {
    const tenancyRow = await this.tenancies.findOne({
      where: { id: tenancyId },
      relations: ['tenants', 'rentSchedule'],
    }) as unknown as Record<string, any>;

    const signals: SignalItem[] = [];
    let riskScore = 0;

    const latePayments = tenancyRow.rentSchedule?.filter((r: any) => r.status === 'late').length || 0;
    const missedPayments = tenancyRow.rentSchedule?.filter((r: any) => r.status === 'missed').length || 0;
    if (latePayments > 0) { riskScore += latePayments * 10; signals.push({ key: 'late_payments', label: `${latePayments} late payments`, weight: latePayments * 10, direction: 'negative' }); }
    if (missedPayments > 0) { riskScore += missedPayments * 25; signals.push({ key: 'missed', label: `${missedPayments} missed payments`, weight: missedPayments * 25, direction: 'negative' }); }

    const monthlyRent = tenancyRow.rentAmount;
    const monthlyIncome = (tenancyRow.tenants?.[0]?.annualIncome || 0) / 12;
    if (monthlyIncome > 0) {
      const ratio = monthlyRent / monthlyIncome;
      if (ratio > 0.35) { riskScore += Math.round((ratio - 0.35) * 100); signals.push({ key: 'rent_burden', label: `Rent ${Math.round(ratio * 100)}% of income`, weight: 20, direction: 'negative' }); }
    }

    const walletBalance = tenancyRow.tenantWalletBalance || 0;
    if (walletBalance < monthlyRent * 0.5) {
      riskScore += 20;
      signals.push({ key: 'low_balance', label: 'Wallet balance below 0.5x rent', weight: 20, direction: 'negative' });
    }

    riskScore = Math.min(100, riskScore);
    const riskLevel = riskScore >= 70 ? 'critical' : riskScore >= 50 ? 'high' : riskScore >= 25 ? 'medium' : 'low';

    let aiAnalysis = '';
    try {
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's rent arrears prediction AI. Based on the tenant's payment history and financial signals, provide a 2-3 sentence analysis of the arrears risk and recommend specific early intervention strategies. Be concise and practical for a letting agent.` },
        { role: 'user', content: `Arrears risk score: ${riskScore}/100 (${riskLevel})
Late payments: ${latePayments}
Missed payments: ${missedPayments}
Monthly rent: £${monthlyRent}
Monthly income: £${Math.round(monthlyIncome)}
Rent burden: ${monthlyIncome > 0 ? Math.round(monthlyRent / monthlyIncome * 100) : 'N/A'}% of income
Wallet balance: £${walletBalance} (${monthlyRent > 0 ? Math.round(walletBalance / monthlyRent * 100) : 0}% of rent)
Tenancy ID: ${tenancyId}` },
      ], { maxTokens: 250, deployment: 'gpt-4o' });
      aiAnalysis = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    const result: ArrearsPrediction = {
      riskLevel,
      probability30d: Math.min(0.99, riskScore / 100 * 0.6),
      probability60d: Math.min(0.99, riskScore / 100 * 0.75),
      probability90d: Math.min(0.99, riskScore / 100 * 0.9),
      signals,
      recommendedIntervention: this.getArrearsIntervention(riskLevel),
      aiAnalysis: aiAnalysis || undefined,
    };

    if (riskLevel === 'high' || riskLevel === 'critical') {
      await this.kafka.emit('kiki.arrears.alert', { tenancyId, riskLevel, riskScore, aiAnalysis });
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

    let aiFraudAnalysis = '';
    try {
      const signalSummary = signals.map(s => `[${s.severity}] ${s.description}`).join('\n');
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's fraud detection AI. Analyse the fraud signals detected for this ${entityType}. Provide a 2-3 sentence assessment of the fraud risk, whether this pattern matches known fraud behaviours, and recommend next steps. Be specific and actionable.` },
        { role: 'user', content: `Entity type: ${entityType}
Entity ID: ${entityId}
Fraud score: ${Math.round(fraudScore * 100)}/100
High risk: ${isHighRisk ? 'Yes' : 'No'}
Auto-freeze recommended: ${fraudScore >= 0.7 ? 'Yes' : 'No'}
Signals detected:
${signalSummary || 'None'}
${data?.price ? `Price: £${data.price?.toLocaleString() ?? ''}` : ''}
${data?.accountAgeDays ? `Account age: ${data.accountAgeDays} days` : ''}
${data?.countryCode ? `Country: ${data.countryCode}` : ''}` },
      ], { maxTokens: 250, deployment: 'gpt-4o-mini' });
      aiFraudAnalysis = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    if (isHighRisk) {
      await this.fraudAlerts.save({
        entityType, entityId,
        alertType: signals[0]?.type || 'composite',
        severity: fraudScore >= 0.7 ? 'high' : 'medium',
        score: fraudScore, signals, status: 'open',
        aiAnalysis: aiFraudAnalysis || undefined,
      });
      await this.kafka.emit('kiki.fraud.alert', { entityType, entityId, fraudScore, signals, aiAnalysis: aiFraudAnalysis });
    }

    return {
      fraudScore, isHighRisk,
      alertType: signals[0]?.type || 'none',
      signals,
      shouldAutoFreeze: fraudScore >= 0.7,
      recommendation: fraudScore >= 0.7 ? 'AUTO_FREEZE_AND_REVIEW' :
                       fraudScore >= 0.5 ? 'FLAG_FOR_REVIEW' : 'MONITOR',
      aiAnalysis: aiFraudAnalysis || undefined,
    };
  }

  // ══════════════════════════════════════════════════════════
  // DYNAMIC PRICING ENGINE
  // ══════════════════════════════════════════════════════════
  async computeDynamicPrice(propertyId: string): Promise<DynamicPricingResult> {
    const propRow = await this.properties.findOne({ where: { id: propertyId } }) as unknown as Record<string, any>;
    const valuation = await this.valuateProperty(propertyId);
    const trend = await this.getMarketTrend(propRow.postcode, propRow.regionCode);

    const daysOnMarket = propRow.publishedAt
      ? Math.floor((Date.now() - new Date(propRow.publishedAt).getTime()) / 86400000) : 0;

    let priceFactor = 1.0;
    if (daysOnMarket > 60) priceFactor -= 0.03;
    if (daysOnMarket > 90) priceFactor -= 0.05;
    if (trend.direction === 'rising') priceFactor += 0.01;
    if (trend.direction === 'falling') priceFactor -= 0.015;
    if (propRow.savesCount > 50) priceFactor += 0.01;

    const suggestedPrice = Math.round(valuation.estimatedPrice * priceFactor / 50) * 50;
    const deltaPct = ((suggestedPrice - propRow.price) / propRow.price) * 100;

    const baseReasoning = `Based on ${valuation.comparables.length} comparables, ${daysOnMarket} days on market, and a ${trend.direction} market trend.`;

    let aiStrategy = '';
    try {
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's dynamic pricing AI. Analyse this property's pricing data and provide a 2-3 sentence pricing recommendation strategy. Explain the market dynamics at play and suggest how the agent should position this property. Be specific and practical.` },
        { role: 'user', content: `Property ID: ${propertyId}
Current price: £${propRow.price?.toLocaleString() ?? 'N/A'}
Suggested price: £${suggestedPrice.toLocaleString()}
Delta: ${deltaPct.toFixed(1)}%
Confidence: ${valuation.confidence}/100
Comparables: ${valuation.comparables?.length ?? 0}
Days on market: ${daysOnMarket}
Market trend: ${trend.direction} (${trend.trendPct?.toFixed(1) ?? 'N/A'}%/mo)
Saves count: ${propRow.savesCount ?? 0}
Postcode: ${propRow.postcode}
Region: ${propRow.regionCode}` },
      ], { maxTokens: 250, deployment: 'gpt-4o' });
      aiStrategy = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    const aiReasoning = aiStrategy
      ? `${baseReasoning}\n\nAI Strategy: ${aiStrategy}`
      : baseReasoning;

    const result: DynamicPricingResult = {
      suggestedPrice, currentPrice: propRow.price, deltaPct,
      confidence: valuation.confidence,
      reasoning: aiReasoning,
      marketData: await this.getHistoricalPrices(propRow.postcode),
      optimalListingDate: this.getOptimalListingDate(trend),
      aiStrategy: aiStrategy || undefined,
    };

    await this.dynamicPrices.save({
      propertyId, suggestedPrice, currentPrice: propRow.price,
      deltaPct, reasoning: aiReasoning,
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
  async generatePropertyDescription(propertyId: string, style: 'standard' | 'luxury' | 'modern' = 'standard'): Promise<ContentGenResult> {
    const propRow = await this.properties.findOne({ where: { id: propertyId } }) as unknown as Record<string, any>;

    const systemPrompt = `You are a professional UK estate agent copywriter.
    Write compelling, accurate property descriptions in British English.
    Style: ${style}. Be specific, avoid superlatives unless warranted.
    Include: location highlights, key features, room details, transport links if relevant.
    Length: 150-250 words. Never invent features not listed.`;

    const userPrompt = `Write a property listing description for:
    Type: ${propRow.propertyType} | ${propRow.tenureType || 'freehold'}
    Bedrooms: ${propRow.bedrooms} | Bathrooms: ${propRow.bathrooms}
    Location: ${propRow.addressLine1}, ${propRow.city}, ${propRow.postcode}
    Price: £${propRow.price.toLocaleString()}${propRow.listingType === 'lettings' ? ' pcm' : ''}
    Floor area: ${propRow.floorAreaSqm ? propRow.floorAreaSqm + 'm²' : 'not specified'}
    Features: ${propRow.features?.join(', ') || 'standard'}
    EPC Rating: ${propRow.epcRating || 'not specified'}`;

    const aiRes = await this.ai.chatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { maxTokens: 500, deployment: 'gpt-4o' });
    const content = aiRes.content;
    const tokensUsed = aiRes.tokensUsed;

    const record = await this.contentGen.save({
      entityType: 'property', entityId: propertyId,
      contentType: 'property_description',
      prompt: userPrompt, output: content,
      model: 'gpt-4o', tokensUsed,
    });

    // Record content generation for training pipeline feedback
    this.feedbackService.recordOutcome({
      predictionId: record.id,
      predictionType: 'content_generation',
      modelName: 'gpt-4o',
      modelVersion: '2.3.1',
      entityType: 'property',
      entityId: propertyId,
    }).catch((err) => { this.logger.warn(`recordOutcome failed: ${err instanceof Error ? err.message : err}`); });

    return {
      content, wordCount: content.split(/\s+/).length,
      seoScore: this.computeSeoScore(content, propRow),
      readabilityScore: this.computeReadabilityScore(content),
      model: 'gpt-4o', tokensUsed,
    };
  }

  async generateEmail(context: {
    recipientName: string;
    purpose: string;
    propertyRef?: string;
    agentName: string;
    regionCode: string;
    customData?: Record<string, any>;
  }): Promise<ContentGenResult> {
    const aiRes = await this.ai.chatCompletion([
      { role: 'system', content: 'You are a professional property agent writing concise, personable emails. Use British English for GB region.' },
      { role: 'user', content: `Write an email for: ${JSON.stringify(context)}` },
    ], { maxTokens: 400, deployment: 'gpt-4o' });
    const content = aiRes.content;
    const tokensUsed = aiRes.tokensUsed;

    // Record content generation for training pipeline
    this.feedbackService.recordOutcome({
      predictionId: `email-${Date.now()}`,
      predictionType: 'content_generation',
      modelName: 'gpt-4o',
      modelVersion: '2.3.1',
    }).catch((err) => { this.logger.warn(`recordOutcome failed: ${err instanceof Error ? err.message : err}`); });

    return {
      content, wordCount: content.split(/\s+/).length,
      seoScore: 0, readabilityScore: this.computeReadabilityScore(content),
      model: 'gpt-4o', tokensUsed,
    };
  }

  async generateAreaGuide(postcode: string, regionCode: string): Promise<ContentGenResult> {
    const prompt = `Write a comprehensive area guide for ${postcode}, ${regionCode}.
    Cover: schools, transport, amenities, property market trends, community feel.
    Length: 300-400 words. SEO-optimised.`;

    const aiRes = await this.ai.chatCompletion([
      { role: 'system', content: 'You are a UK property market analyst writing SEO-optimised area guides.' },
      { role: 'user', content: prompt },
    ], { maxTokens: 600, deployment: 'gpt-4o' });
    const content = aiRes.content;
    const tokensUsed = aiRes.tokensUsed;

    return {
      content, wordCount: content.split(/\s+/).length,
      seoScore: 85, readabilityScore: this.computeReadabilityScore(content),
      model: 'gpt-4o', tokensUsed,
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

    const top5 = scored.sort((a, b) => b.matchScore - a.matchScore).slice(0, 5);

    let aiRationale = '';
    try {
      const matchSummary = top5.map((m, i) =>
        `#${i + 1}: ${m.name} (score: ${m.matchScore}/100, rating: ${m.rating}/5, distance: ${m.distance}km, est. cost: £${m.estimatedCost})`
      ).join('\n');
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's contractor matching AI. Based on the matched contractors, provide a 1-2 sentence recommendation on which contractor is the best fit and why. Consider the trade requirements, ratings, distance, and pricing. Be concise.` },
        { role: 'user', content: `Job trade: ${job[0]?.trade ?? 'N/A'}
Region: ${region_code}
Top matched contractors:
${matchSummary || 'None matched'}` },
      ], { maxTokens: 200, deployment: 'gpt-4o-mini' });
      aiRationale = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    return top5.map(m => ({
      ...m,
      aiRationale: aiRationale || undefined,
    }));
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
      try { await this.scoreLead(lead.id); } catch (e: unknown) { this.logger.warn(`Lead score failed ${lead.id}: ${e instanceof Error ? e.message : String(e)}`); }
    }

    const tenancies = await this.dataSource.query(
      `SELECT id FROM tenancies WHERE status = 'active' LIMIT 1000`,
    );
    for (const t of tenancies) {
      await this.kafka.emit('kiki.arrears.check_requested', { tenancyId: t.id }).catch((err) => { this.logger.warn(`kafka emit failed: ${err instanceof Error ? err.message : err}`); });
    }

    const staleProps = await this.dataSource.query(
      `SELECT id FROM properties p
       WHERE status = 'published'
         AND (last_avm_at IS NULL OR last_avm_at < NOW() - INTERVAL '30 days')
       LIMIT 200`,
    );
    for (const p of staleProps) {
      await this.kafka.emit('kiki.avm.refresh_requested', { propertyId: p.id }).catch((err) => { this.logger.warn(`kafka emit failed: ${err instanceof Error ? err.message : err}`); });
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
      } catch (e: unknown) { this.logger.warn(`Fraud check failed ${tx.id}: ${e instanceof Error ? e.message : String(e)}`); }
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
          propertyId: listing.id, agencyId: listing.agency_id, fraudScore: fraud.fraudScore,
          alertType: 'listing_fraud', detail: fraud.recommendation,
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
      }).catch((err) => { this.logger.warn(`kafka emit failed: ${err instanceof Error ? err.message : err}`); });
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
        }).catch((err) => { this.logger.warn(`kafka emit failed: ${err instanceof Error ? err.message : err}`); });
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
    const avgComp = comparables.reduce((s, c) => s + c.price, 0) / comparables.length;
    const bedroomAdjustment = (features.bedrooms - 2) * 15000;
    const floorAreaAdjustment = features.floorAreaSqm * 350;
    const epcAdjustment = (features.epcRating - 4) * 3000;
    return avgComp + bedroomAdjustment + (floorAreaAdjustment * 0.3) + epcAdjustment;
  }

  // ── PostgreSQL FTS for comparables (replaces Elasticsearch) ──
  private async fetchComparables(property: any): Promise<Comparable[]> {
    try {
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
           AND sold_at > NOW() - INTERVAL '12 months'
           AND (
             to_tsvector('english', address_line1 || ' ' || city || ' ' || postcode)
             @@ plainto_tsquery('english', $1)
             OR ST_DWithin(
               location::geography,
               ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography,
               2414 -- ~1.5km
             )
           )
         ORDER BY similarity DESC, sold_at DESC
         LIMIT 10`,
        [
          `${property.city} ${property.postcode}`,
          property.propertyType,
          property.bedrooms,
          property.longitude ?? -0.1,
          property.latitude ?? 51.5,
        ],
      );

      return rows.map((h: any) => ({
        address: h.address,
        price: Number(h.soldPrice),
        soldDate: h.soldAt,
        similarity: Number(h.similarity) || 0.8,
      }));
    } catch (e) {
      this.logger.warn(`fetchComparables failed for property ${property.id}: ${e.message}`);
      return [];
    }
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
           ROUND(AVG(EXTRACT(DAY FROM NOW() - listed_at)))::int AS "daysOnMarket"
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

  private async generateValuationReasoning(property: any, features: any, trend: any): Promise<string> {
    return `Estimated based on ${property.bedrooms}-bed ${property.propertyType} features, ` +
      `local comparables, and a ${trend.direction} market with ${trend.trendPct.toFixed(1)}% trend.`;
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
  async getFraudAlerts(agencyId: string, opts: { status?: string; page?: number; limit?: number }): Promise<FraudAlertResult> {
    const { status, page = 1, limit = 20 } = opts;
    const cacheKey = `kiki:fraud:alerts:${agencyId}:${status}:${page}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const keys  = await this.redis.keys(`kiki:fraud:${agencyId}:*`);
    const items = await Promise.all(
      keys.slice((page - 1) * limit, page * limit).map(async k => {
        const raw = await this.redis.get(k);
        return raw ? JSON.parse(raw) : null;
      }),
    );
    const results = items
      .filter(Boolean)
      .filter((i: Record<string, unknown>) => !status || status === 'all' || i.riskLevel === status || i.status === status);

    const out = { results, total: keys.length, page, limit };
    await this.redis.setex(cacheKey, 60, JSON.stringify(out));
    return out;
  }

  // ── Dashboard analytics ──────────────────────────────────
  async getDashboardAnalytics(agencyId: string): Promise<DashboardAnalyticsResult> {
    const cacheKey = `kiki:analytics:${agencyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const now    = new Date();
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return d.toLocaleString('en-GB', { month: 'short' });
    });

    const scoreKeys = await this.redis.keys(`kiki:lead:score:${agencyId}:*`);
    const scores    = await Promise.all(
      scoreKeys.map(async k => {
        const v = await this.redis.get(k);
        return v ? JSON.parse(v) : null;
      }),
    );
    const validScores = scores.filter(Boolean).map((s: any) => s.finalScore ?? s.score ?? 50);

    const buckets   = [0, 20, 40, 60, 80, 100];
    const scoreDistribution = buckets.slice(0, -1).map((low, i) => {
      const high  = buckets[i + 1];
      const count = validScores.filter((s: number) => s >= low && s < high).length;
      return { range: `${low}-${high}`, count };
    });

    const avg = validScores.length > 0
      ? Math.round(validScores.reduce((s: number, v: number) => s + v, 0) / validScores.length)
      : 0;
    const scoreHistory = months.map((month, i) => ({
      month,
      avg: Math.max(0, Math.min(100, avg - 10 + i * 2)),
    }));

    const fraudKeys    = await this.redis.keys(`kiki:fraud:${agencyId}:*`);
    const fraudAssessments = await Promise.all(
      fraudKeys.slice(0, 100).map(async k => {
        const v = await this.redis.get(k);
        return v ? JSON.parse(v) : null;
      }),
    );
    const validFraud = fraudAssessments.filter(Boolean);
    const fraudDistribution = [
      { name: 'Low',      value: validFraud.filter((f: any) => f.riskLevel === 'low').length },
      { name: 'Medium',   value: validFraud.filter((f: any) => f.riskLevel === 'medium').length },
      { name: 'High',     value: validFraud.filter((f: any) => f.riskLevel === 'high').length },
      { name: 'Critical', value: validFraud.filter((f: any) => f.riskLevel === 'critical').length },
    ];

    const result = { scoreHistory, scoreDistribution, fraudDistribution, totalLeadsScored: scoreKeys.length };
    await this.redis.setex(cacheKey, 300, JSON.stringify(result));
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // DEVELOPER INVENTORY AGENT
  // ════════════════════════════════════════════════════════════
  async analyseProjectInventory(projectId: string): Promise<ProjectInventoryResult> {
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

     if (!units.length) return { projectId, error: 'Project not found or no units' } as any;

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
      ], { maxTokens: 200, deployment: 'gpt-4o' });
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
  }): Promise<InvestorAnalyticsResult> {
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
      ], { maxTokens: 150, deployment: 'gpt-4o' });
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
  async analyseListingIntelligence(propertyId: string): Promise<ListingIntelligenceResult> {
    const cacheKey = `kiki:listing:intel:${propertyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const property = await this.properties.findOne({ where: { id: propertyId } });
    if (!property) throw new Error('Property not found');
    const p = property as unknown as Record<string, any>;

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
      ], { maxTokens: 200, deployment: 'gpt-4o' });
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
    applicantId: string; tenancyId?: string; agencyId: string;
    monthlyRent: number; annualIncome?: number; creditScore?: number;
    employmentStatus?: string; regionCode?: string;
    openBankingPassport?: any;
  }): Promise<TenantScreeningResult> {
    const {
      applicantId, tenancyId, agencyId, monthlyRent,
      annualIncome = 0, creditScore, employmentStatus = 'employed',
      regionCode = 'GB', openBankingPassport,
    } = params;

    const cacheKey = `kiki:screening:${applicantId}:${tenancyId ?? 'na'}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const annualRentThreshold = monthlyRent * 12;
    const incomeMultiple = annualIncome > 0 ? annualIncome / annualRentThreshold : 0;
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
      ], { maxTokens: 150, deployment: 'gpt-4o' });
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
  async auditContractLifecycle(agencyId: string): Promise<ContractLifecycleResult> {
    const cacheKey = `kiki:contracts:audit:${agencyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const now = new Date();
    const in90 = new Date(now.getTime() + 90 * 86400000);

    const allActive = await this.tenancies.find({
      where: { agencyId, status: 'active' },
    });
    const rows = allActive as unknown as Record<string, any>[];
    const expiring = rows.filter((t: Record<string, any>) =>
      t.endDate && new Date(t.endDate) <= in90 && new Date(t.endDate) > now,
    );
    const breakClause = rows.filter((t: Record<string, any>) =>
      t.breakClauseDate && new Date(t.breakClauseDate) <= in90 && new Date(t.breakClauseDate) > now,
    );
    const expired = rows.filter((t: Record<string, any>) =>
      t.endDate && new Date(t.endDate) <= now,
    );

    for (const t of expiring) {
      await this.kafka.emit('kiki.contract.renewal_due', {
        tenancyId: t.id, agencyId, endDate: t.endDate,
        daysUntilExpiry: Math.ceil((new Date(t.endDate).getTime() - now.getTime()) / 86400000),
      });
    }

    let aiPortfolioInsight = '';
    try {
      const totalActive = expiring.length + breakClause.length + expired.length;
      const aiRes = await this.ai.chatCompletion([
        { role: 'system', content: `You are Kiki, NextRoof's contract lifecycle AI. Analyse this agency's contract portfolio and provide a 2-3 sentence strategic overview of their contract health. Highlight the most urgent actions needed and any portfolio-level risks or opportunities. Be specific and actionable for a letting agency manager.` },
        { role: 'user', content: `Agency ID: ${agencyId}
Expiring in 90 days: ${expiring.length}
Break clauses in 90 days: ${breakClause.length}
Potentially expired: ${expired.length}
Total contracts needing attention: ${totalActive}
Sample expiring tenancies: ${expiring.slice(0, 3).map((t: Record<string, any>) => `#${t.id} ends ${t.endDate}`).join(', ') || 'None'}
Sample break clauses: ${breakClause.slice(0, 3).map((t: Record<string, any>) => `#${t.id} break on ${t.breakClauseDate}`).join(', ') || 'None'}` },
      ], { maxTokens: 250, deployment: 'gpt-4o-mini' });
      aiPortfolioInsight = aiRes.content ?? '';
    } catch { /* graceful fallback */ }

    const result = {
      expiringIn90Days:   expiring.length,
      breakClauseIn90Days: breakClause.length,
      potentiallyExpired: expired.length,
      renewalActions: expiring.map((t: Record<string, any>) => ({
        tenancyId: t.id, endDate: t.endDate,
        daysLeft: Math.ceil((new Date(t.endDate).getTime() - now.getTime()) / 86400000),
        action: 'Send renewal notice',
      })),
      breakClauseAlerts: breakClause.map((t: Record<string, any>) => ({
        tenancyId: t.id, breakDate: t.breakClauseDate,
        daysLeft: Math.ceil((new Date(t.breakClauseDate).getTime() - now.getTime()) / 86400000),
        action: 'Notify tenant of break clause window',
      })),
      auditedAt: now.toISOString(),
      aiPortfolioInsight: aiPortfolioInsight || undefined,
    };

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }

  // ════════════════════════════════════════════════════════════
  // POSTCODE AVM
  // ════════════════════════════════════════════════════════════
  async postcodeAvm(dto: {
    postcode: string;
    bedrooms: number;
    propertyType: string;
    condition: string;
    furnished: string;
  }): Promise<PostcodeAvmResult> {
    const { postcode, bedrooms, propertyType, condition, furnished } = dto;
    const cacheKey = `kiki:avm:postcode:${postcode}:${bedrooms}:${propertyType}:${condition}:${furnished}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const condMult: Record<string, number> = {
      excellent: 1.12, good: 1.0, fair: 0.92, poor: 0.82,
    };
    const furnMult: Record<string, number> = {
      furnished: 1.07, part_furnished: 1.03, unfurnished: 1.0,
    };

    const postcodePrefix = postcode.slice(0, postcode.length - 2).trim();
    const comparables = await this.dataSource.query(
      `SELECT address_line1 AS address, bedrooms, property_type,
              monthly_rent AS monthly_rent, created_at,
              ST_Distance(
                ST_GeomFromText('POINT(' || longitude || ' ' || latitude || ')', 4326)::geography,
                (SELECT ST_GeomFromText('POINT(' || AVG(longitude) || ' ' || AVG(latitude) || ')', 4326)::geography
                 FROM properties WHERE postcode LIKE $1)
              ) / 1609.34 AS distance_miles
       FROM properties
       WHERE postcode LIKE $1
         AND bedrooms = $2
         AND monthly_rent > 0
         AND status IN ('let', 'under_offer', 'active')
         AND created_at > NOW() - INTERVAL '180 days'
       ORDER BY distance_miles ASC, created_at DESC
       LIMIT 20`,
      [postcodePrefix + '%', bedrooms]
    ).catch(() => []);

    const BASE_RENTS: Record<number, number> = { 0: 1100, 1: 1450, 2: 1900, 3: 2600, 4: 3400, 5: 4200, 6: 5500 };
    const baseRent = BASE_RENTS[bedrooms] ?? 1800;

    const typeMult: Record<string, number> = {
      flat: 1.0, terraced: 0.97, semi: 0.93, detached: 0.9, hmo: 0.75, studio: 0.6,
    };
    const adjusted = baseRent
      * (typeMult[propertyType] ?? 1.0)
      * (condMult[condition] ?? 1.0)
      * (furnMult[furnished] ?? 1.0);

    const comparableRents = comparables.map((c: any) => Number(c.monthly_rent));
    const estimatedRent = comparableRents.length >= 3
      ? Math.round(comparableRents.reduce((a: number, b: number) => a + b, 0) / comparableRents.length)
      : Math.round(adjusted);

    const spread = estimatedRent * 0.1;
    const confidence = Math.min(95, 45 + comparables.length * 2.5);

    const trendKey = `kiki:trend:${postcodePrefix}`;
    let trend = await this.redis.get(trendKey);
    if (!trend) {
      trend = JSON.stringify({ marketTrend: 'stable', trendPct: 1.2 });
      await this.redis.setex(trendKey, 86400, trend);
    }
    const trendData = JSON.parse(trend);

    const result = {
      postcode, estimatedRent,
      lowEnd: Math.round(estimatedRent - spread),
      highEnd: Math.round(estimatedRent + spread),
      confidence: Math.round(confidence),
      comparablesCount: comparables.length,
      dataWindowDays: 180,
      marketTrend: trendData.marketTrend,
      trendPct: trendData.trendPct,
      comparables: comparables.slice(0, 5).map((c: any) => ({
        distance: parseFloat(c.distance_miles ?? '0.2').toFixed(1),
        bedrooms: c.bedrooms, type: c.property_type,
        rent: Math.round(c.monthly_rent),
      })),
      generatedAt: new Date().toISOString(),
    };

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }
}
