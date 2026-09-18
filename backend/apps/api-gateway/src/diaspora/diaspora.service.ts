// ============================================================
// NextRoof — Diaspora Cross-Border Transfer Service
// Compliant FX and international transfer layer for diaspora
// buyers. Handles CBN Form A (Nigeria), BoG approvals (Ghana),
// FIRA declarations (South Africa), FATF AML checks, and
// sanctions screening before funds move.
// ============================================================

import {
  Injectable, Logger, BadRequestException,
  NotFoundException, ForbiddenException, InternalServerErrorException, ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { TransferIntent, FxRateCache, User, DiasporaSavedRecipient } from '../common/entities/entities';
import { FlutterwaveProvider } from '../payments/providers/flutterwave.provider';
import { CurrencyService } from '../common/services/currency.service';
import { SanctionsScreenerService } from '../compliance/sanctions-screener.service';

export type TransferType = 'property_purchase' | 'rental_payment' | 'deposit' | 'investment' | 'remittance';
export type TransferStatus = 'draft' | 'quoted' | 'kyc_pending' | 'compliance_review' | 'approved' | 'submitted' | 'completed' | 'failed' | 'cancelled';

export interface FxQuote {
  fromCurrency: string;
  toCurrency:   string;
  sourceAmount: number;
  destAmount:   number;
  fxRate:       number;
  fee:          number;
  totalCost:    number;
  provider:     string;
  quoteId:      string;
  expiresAt:    Date;
  breakdown:    QuoteBreakdown[];
  warnings:     string[];
}

export interface QuoteBreakdown {
  label: string;
  amount: number;
  currency: string;
}

export interface ComplianceCheck {
  sanctionsResult:  'clear' | 'match' | 'review';
  amlResult:        'low' | 'medium' | 'high' | 'blocked';
  requiresManualReview: boolean;
  requiredDocuments: string[];
  regulatoryNotes:  string[];
  approvalRef?:     string;
}

export interface TransferInitiation {
  intentId:    string;
  status:      TransferStatus;
  nextStep:    string;
  quoteId?:    string;
  complianceRequirements?: ComplianceCheck;
  estimatedCompletion: string;  // "1-2 business days"
}

// Supported corridors and their providers
const CORRIDOR_PROVIDERS: Record<string, string[]> = {
  'GBP-NGN': ['flutterwave', 'wise'],
  'GBP-GHS': ['flutterwave', 'wise'],
  'GBP-KES': ['flutterwave', 'wise'],
  'GBP-ZAR': ['wise'],
  'GBP-AED': ['wise'],
  'USD-NGN': ['flutterwave', 'rapyd'],
  'USD-GHS': ['flutterwave', 'wise'],
  'USD-KES': ['flutterwave', 'rapyd'],
  'USD-ZAR': ['wise', 'rapyd'],
  'EUR-NGN': ['flutterwave'],
  'EUR-ZAR': ['wise'],
};

// Regulatory thresholds (triggers additional review)
const REVIEW_THRESHOLDS: Record<string, number> = {
  NGN: 75_000_000,   // ~£50,000 — CBN Form A required above this
  GHS: 120_000,      // ~£10,000 — BoG approval
  KES: 5_000_000,    // ~£35,000 — CBK reporting
  ZAR: 1_000_000,    // R1M — SARB / FIRA declaration
  GBP: 25_000,
  USD: 10_000,
};

@Injectable()
export class DiasporaService {
  private readonly logger = new Logger(DiasporaService.name);

  constructor(
    @InjectRepository(TransferIntent) private intentRepo: Repository<TransferIntent>,
    @InjectRepository(FxRateCache)    private fxCacheRepo: Repository<FxRateCache>,
    @InjectRepository(User)           private userRepo: Repository<User>,
    @InjectRepository(DiasporaSavedRecipient) private savedRecipientRepo: Repository<DiasporaSavedRecipient>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private config: ConfigService,
    private flutterwave: FlutterwaveProvider,
    private currencyService: CurrencyService,
    private sanctions: SanctionsScreenerService,
  ) {}

  // ── Get FX quote ─────────────────────────────────────────────
  async getQuote(
    fromCurrency: string, toCurrency: string, sourceAmount: number, userId: string,
  ): Promise<FxQuote> {
    const pair = `${fromCurrency}-${toCurrency}`;
    const providers = CORRIDOR_PROVIDERS[pair];
    if (!providers?.length) {
      throw new BadRequestException(`Corridor ${pair} not yet supported`);
    }

    const cacheKey = `fx:quote:${pair}:${Math.floor(sourceAmount / 100) * 100}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // Fetch live rate from best available provider
    let quote: FxQuote | null = null;
    for (const provider of providers) {
      try {
        quote = await this.fetchQuoteFromProvider(provider, fromCurrency, toCurrency, sourceAmount);
        break;
      } catch (err) {
        this.logger.warn(`${provider} quote failed for ${pair}: ${err.message}`);
      }
    }

    if (!quote) throw new InternalServerErrorException('Unable to obtain FX quote at this time');

    // Add regulatory warnings
    quote.warnings = this.buildRegulatoryWarnings(toCurrency, quote.destAmount, quote);

    await this.redis.setex(cacheKey, 30, JSON.stringify(quote));
    return quote;
  }

  // ── Converter used by the dashboard (mirrors the Diaspora FX page) ──
  // Same rate source as GET /diaspora/rates and the same 0.5% fee model so
  // both surfaces always agree. OER market rate for unsupported corridors.
  async convertFx(from: string, to: string, amount: number): Promise<{
    from: string; to: string; amount: number; converted: number; rate: number; provider: string; fee: number; timestamp: number;
  }> {
    const fromUp = (from || '').toUpperCase();
    const toUp   = (to || '').toUpperCase();
    const pair   = `${fromUp}-${toUp}`;
    if (CORRIDOR_PROVIDERS[pair]?.includes('wise') && amount > 0) {
      try {
        const live = await this.fetchLiveRate(fromUp, toUp);
        const fee  = Math.round(amount * 0.005 * 100) / 100; // NextRoof 0.5% — same as Diaspora FX page
        return {
          from:      fromUp,
          to:        toUp,
          amount,
          converted: parseFloat((amount * live.mid).toFixed(2)),
          rate:      live.mid,
          provider:  'wise',
          fee,
          timestamp: Date.now(),
        };
      } catch (err) {
        this.logger.warn(`Provider rate unavailable for ${pair}; falling back to OER: ${err.message}`);
      }
    }
    const oer = await this.currencyService.convert(amount, fromUp, toUp);
    return { ...oer, provider: 'oer', fee: 0 };
  }

  // ── Initiate a transfer ──────────────────────────────────────
  async initiateTransfer(
    userId:       string,
    type:         TransferType,
    sourceCurrency: string,
    sourceAmount:   number,
    destCurrency:   string,
    destCountry:    string,
    propertyId?:    string,
    tenancyId?:     string,
  ): Promise<TransferInitiation> {

    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // Get live quote
    const quote = await this.getQuote(sourceCurrency, destCurrency, sourceAmount, userId);

    // Run compliance checks
    const compliance = await this.runComplianceChecks(user, sourceAmount, sourceCurrency, destCurrency, destCountry);

    if (compliance.amlResult === 'blocked') {
      throw new ForbiddenException('Transfer blocked due to compliance screening');
    }

    const status: TransferStatus = compliance.requiresManualReview ? 'compliance_review' : 'quoted';

    const intent = await this.intentRepo.save(
      this.intentRepo.create({
        userId,
        propertyId,
        tenancyId,
        transferType:       type,
        sourceCurrency,
        sourceAmount,
        sourceCountry:      user.regionCode ?? 'GB',
        destCurrency,
        destAmount:         quote.destAmount,
        destCountry,
        fxRate:             quote.fxRate,
        fxProvider:         quote.provider,
        fxQuoteId:          quote.quoteId,
        fxQuoteExpiresAt:   quote.expiresAt,
        fxFee:              quote.fee,
        totalCost:          quote.totalCost,
        sanctionsChecked:   true,
        sanctionsResult:    compliance.sanctionsResult,
        amlChecked:         true,
        amlResult:          compliance.amlResult,
        status,
      }),
    );

    await this.kafka.emit('diaspora.transfer.initiated', {
      intentId: intent.id, userId, sourceAmount, sourceCurrency, destCurrency, status,
    });

    const nextStep = this.determineNextStep(status, compliance);

    return {
      intentId:                intent.id,
      status,
      nextStep,
      quoteId:                 quote.quoteId,
      complianceRequirements:  compliance.requiresManualReview ? compliance : undefined,
      estimatedCompletion:     this.estimateCompletion(destCurrency, compliance),
    };
  }

  // ── Submit approved transfer ─────────────────────────────────
  async submitTransfer(intentId: string, userId: string, bankDetails: {
    bankName: string; accountNumber: string; routingCode: string;
  }): Promise<{ providerRef: string; status: TransferStatus }> {

    const intent = await this.intentRepo.findOne({ where: { id: intentId, userId } });
    if (!intent) throw new NotFoundException('Transfer intent not found');
    if (!['approved', 'quoted', 'compliance_review'].includes(intent.status)) {
      throw new BadRequestException(`Cannot submit transfer in status: ${intent.status}`);
    }

    // Encrypt bank details
    const { encrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');

    await this.intentRepo.update(intentId, {
      destBankName:   bankDetails.bankName,
      destAccountEnc: encrypt(bankDetails.accountNumber, encKey),
      destRoutingEnc: encrypt(bankDetails.routingCode, encKey),
      status:         'submitted',
      submittedAt:    new Date(),
    });

    // Submit to provider
    const providerRef = await this.submitToProvider(intent, bankDetails);
    await this.intentRepo.update(intentId, { providerRef });

    await this.kafka.emit('diaspora.transfer.submitted', { intentId, providerRef, userId });

    return { providerRef, status: 'submitted' };
  }

  // ── Store recipient bank details on an intent (frontend flow) ──
  async saveRecipientDetails(intentId: string, recipient: { name?: string; bankName?: string; accountNumber?: string; sortCode?: string }): Promise<void> {
    if (!recipient?.accountNumber) return;
    const { encrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');
    await this.intentRepo.update(intentId, {
      destBankName:   recipient.bankName ?? null,
      destAccountEnc: encrypt(recipient.accountNumber, encKey),
      destRoutingEnc: encrypt(recipient.sortCode ?? '', encKey),
    });
  }

  // ── Saved recipients (per-user address book) ──
  private maskAccount(accountNumber: string): string {
    const digits = (accountNumber || '').replace(/\D/g, '');
    return digits.length >= 4 ? `****${digits.slice(-4)}` : (accountNumber || '');
  }

  async getSavedRecipients(userId: string): Promise<any[]> {
    const rows = await this.savedRecipientRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map(r => ({
      id: r.id, name: r.name, bankName: r.bankName, swift: r.swift,
      accountMasked: r.accountMasked, currency: r.currency, createdAt: r.createdAt,
    }));
  }

  async getSavedRecipient(userId: string, id: string): Promise<any> {
    const r = await this.savedRecipientRepo.findOne({ where: { id, userId } });
    if (!r) throw new NotFoundException('Saved recipient not found');
    const { decrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');
    return {
      id: r.id, name: r.name, bankName: r.bankName, swift: r.swift,
      accountNumber: r.accountNumberEnc ? decrypt(r.accountNumberEnc, encKey) : '',
      currency: r.currency, createdAt: r.createdAt,
    };
  }

  async createSavedRecipient(
    userId: string,
    dto: { name?: string; bankName?: string; swift?: string; accountNumber?: string; currency?: string },
  ): Promise<any> {
    if (!dto?.accountNumber || !dto?.name) {
      throw new BadRequestException('name and accountNumber are required');
    }
    const { encrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');
    const entity = this.savedRecipientRepo.create({
      userId,
      name: dto.name,
      bankName: dto.bankName ?? null,
      swift: dto.swift ?? null,
      accountNumberEnc: encrypt(dto.accountNumber, encKey),
      accountMasked: this.maskAccount(dto.accountNumber),
      currency: dto.currency ?? null,
      meta: {},
    });
    const saved = await this.savedRecipientRepo.save(entity);
    return {
      id: saved.id, name: saved.name, bankName: saved.bankName, swift: saved.swift,
      accountMasked: saved.accountMasked, currency: saved.currency, createdAt: saved.createdAt,
    };
  }

  async deleteSavedRecipient(userId: string, id: string): Promise<void> {
    const r = await this.savedRecipientRepo.findOne({ where: { id, userId } });
    if (!r) throw new NotFoundException('Saved recipient not found');
    await this.savedRecipientRepo.remove(r);
  }

  // ── Confirm an intent using previously stored recipient details ──
  async confirmTransfer(intentId: string, userId: string): Promise<{ providerRef: string; status: TransferStatus }> {
    const intent = await this.intentRepo
      .createQueryBuilder('i')
      .addSelect('i.destAccountEnc')
      .addSelect('i.destRoutingEnc')
      .where('i.id = :id AND i.userId = :userId', { id: intentId, userId })
      .getOne();
    if (!intent) throw new NotFoundException('Transfer intent not found');

    const { decrypt } = await import('../common/utils/crypto.util');
    const encKey = this.config.getOrThrow('ENCRYPTION_KEY');

    return this.submitTransfer(intentId, userId, {
      bankName:       intent.destBankName ?? 'NextRoof Transfer',
      accountNumber:  decrypt(intent.destAccountEnc, encKey),
      routingCode:    decrypt(intent.destRoutingEnc, encKey),
    });
  }

  // ── Refresh FX rates cache ───────────────────────────────────
  @Cron(CronExpression.EVERY_30_MINUTES)
  async refreshFxRates(): Promise<void> {
    const pairs = Object.keys(CORRIDOR_PROVIDERS);
    for (const pair of pairs) {
      const [from, to] = pair.split('-');
      try {
        const rate = await this.fetchLiveRate(from, to);
        await this.fxCacheRepo.upsert(
          {
            fromCurrency: from,
            toCurrency:   to,
            rate:         rate.mid,
            bid:          rate.bid,
            ask:          rate.ask,
            provider:     CORRIDOR_PROVIDERS[`${from}-${to}`]?.includes('wise') ? 'wise' : 'flutterwave',
            expiresAt:    new Date(Date.now() + 31 * 60 * 1000), // 31 minutes
          },
          ['fromCurrency', 'toCurrency', 'provider'],
        );
      } catch (err) {
        this.logger.warn(`Failed to refresh ${pair}: ${err.message}`);
      }
    }
  }

  // ── Compliance checks ────────────────────────────────────────
  private async runComplianceChecks(
    user: User, amount: number, fromCurrency: string, toCurrency: string, destCountry: string,
  ): Promise<ComplianceCheck> {

    const threshold           = REVIEW_THRESHOLDS[toCurrency] ?? REVIEW_THRESHOLDS[fromCurrency] ?? Infinity;
    const destAmount          = await this.estimateDestAmount(amount, fromCurrency, toCurrency);
    const aboveThreshold      = destAmount > threshold;
    const requiredDocuments: string[] = [];
    const regulatoryNotes: string[]   = [];

    // Determine required documents by destination country
    if (destCountry === 'NG' && aboveThreshold) {
      requiredDocuments.push('CBN Form A (PTA/BTA)', 'Proof of purpose (sale agreement / tenancy contract)', 'BVN verification');
      regulatoryNotes.push('CBN approval required for transfers above ₦75M. Processing: 3–5 business days.');
    }
    if (destCountry === 'GH' && aboveThreshold) {
      requiredDocuments.push('BoG Form R8', 'Inward Investment Declaration', 'Proof of source of funds');
      regulatoryNotes.push('Bank of Ghana approval required for transfers above GH₵120,000.');
    }
    if (destCountry === 'ZA' && aboveThreshold) {
      requiredDocuments.push('FIRA Declaration (SARB)', 'Proof of property purchase', 'Source of funds declaration');
      regulatoryNotes.push('SARB requires FIRA declaration for transfers into SA above R1,000,000. SA is currently FATF grey-listed — enhanced due diligence applies.');
    }
    if (destCountry === 'KE' && aboveThreshold) {
      requiredDocuments.push('CBK Form IV', 'KRA Tax Compliance Certificate', 'Property sale agreement');
      regulatoryNotes.push('CBK reporting required for property transfers above KES 5M.');
    }

    // Real sanctions screening against the OFAC SDN and UK OFSI consolidated
    // lists. Fail-closed: an empty/not-yet-loaded index returns 'review'.
    const subjectName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    const screen = subjectName
      ? await this.sanctions.screenIndividual(subjectName)
      : { result: 'review' as const, matched: [], sources: [], notes: 'No subject name available for screening' };
    this.logger.log(`Sanctions screen "${subjectName}": ${screen.result} (${screen.sources.join('+') || 'no feeds'})`);

    const sanctionsResult: 'clear' | 'match' | 'review' = screen.result;

    // AML risk based on amount and corridor (sanctions match → blocked)
    let amlResult: 'low' | 'medium' | 'high' | 'blocked' = 'low';
    if (aboveThreshold) amlResult = 'medium';
    if (destAmount > threshold * 10) amlResult = 'high';
    if (sanctionsResult === 'match') {
      amlResult = 'blocked';
      regulatoryNotes.push(`Sanctions match(es): ${screen.matched.join(', ') || subjectName} — transfer blocked`);
    }
    if (sanctionsResult === 'review') {
      regulatoryNotes.push(`Sanctions screening flagged for manual review: ${screen.matched.join(', ') || screen.notes}`);
    }

    return {
      sanctionsResult,
      amlResult,
      requiresManualReview: aboveThreshold || amlResult !== 'low' || sanctionsResult === 'review',
      requiredDocuments,
      regulatoryNotes,
    };
  }

  // ── Provider integrations ────────────────────────────────────

  private async fetchQuoteFromProvider(
    provider: string, from: string, to: string, amount: number,
  ): Promise<FxQuote> {
    if (provider === 'wise') {
      return this.fetchWiseQuote(from, to, amount);
    }
    if (provider === 'flutterwave') {
      this.requireConfigured(this.config.get('FLUTTERWAVE_SECRET_KEY'), 'FLUTTERWAVE_SECRET_KEY');
    } else if (provider === 'rapyd') {
      this.requireConfigured(this.config.get('RAPYD_ACCESS_KEY'), 'RAPYD_ACCESS_KEY');
      this.requireConfigured(this.config.get('RAPYD_SECRET_KEY'), 'RAPYD_SECRET_KEY');
    }

    const quoteId = `${provider}-${from}-${to}-${Date.now()}`;
    const liveRate = await this.fetchLiveRate(from, to);

    // Provider-specific fee structures
    const feeRates: Record<string, number> = {
      wise:           0.0035,  // ~0.35%
      flutterwave:    0.015,   // 1.5%
      rapyd:          0.020,   // 2.0%
      currencycloud:  0.012,   // 1.2%
    };
    const feeRate = feeRates[provider] ?? 0.02;
    const fee     = Math.round(amount * feeRate * 100) / 100;
    const netAmount = amount - fee;
    const destAmount = Math.round(netAmount * liveRate.mid * 100) / 100;

    return {
      fromCurrency: from,
      toCurrency:   to,
      sourceAmount: amount,
      destAmount,
      fxRate:       liveRate.mid,
      fee,
      totalCost:    amount,
      provider,
      quoteId,
      expiresAt:    new Date(Date.now() + 5 * 60 * 1000),
      breakdown:    [
        { label: 'Transfer amount', amount, currency: from },
        { label: 'Transfer fee',    amount: fee, currency: from },
        { label: `You receive`,     amount: destAmount, currency: to },
      ],
      warnings: [],
    };
  }

  private async fetchWiseQuote(from: string, to: string, amount: number): Promise<FxQuote> {
    const apiKey = this.requireConfigured(this.config.get<string>('WISE_API_KEY'), 'WISE_API_KEY');
    const profileId = this.config.get<string>('WISE_PROFILE_ID')?.trim();
    if (!profileId || !/^\d+$/.test(profileId)) {
      throw new BadRequestException('WISE_PROFILE_ID is not configured');
    }

    const res = await axios.post(
      `https://api.wise.com/v3/profiles/${profileId}/quotes`,
      {
        sourceCurrency: from,
        targetCurrency: to,
        sourceAmount: Number(amount),
        payOut: 'BANK_TRANSFER',
        preferredPayIn: 'BALANCE',
        type: 'REGULAR',
      },
      { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 40000 },
    );

    const q = res.data;
    const opts: any[] = Array.isArray(q.paymentOptions) ? q.paymentOptions : [];
    const pick = opts.find((o: any) => o.payIn === 'BALANCE') ?? opts[0];
    const destAmount = Number(pick?.targetAmount ?? q.targetAmount ?? 0);
    const fee = Number(pick?.fee?.total ?? q.fee?.fee?.total ?? q.fee ?? 0);

    if (!q.id || !Number.isFinite(destAmount) || !Number.isFinite(fee)) {
      throw new ServiceUnavailableException('Wise quote returned an incomplete response');
    }

    return {
      fromCurrency: from,
      toCurrency:   to,
      sourceAmount: amount,
      destAmount,
      fxRate:       Number(q.rate ?? 0) || destAmount / amount,
      fee,
      totalCost:    amount,
      provider:     'wise',
      quoteId:      String(q.id),
      expiresAt:    new Date(q.expirationTime ?? Date.now() + 5 * 60 * 1000),
      breakdown: [
        { label: 'Transfer amount', amount, currency: from },
        { label: 'Transfer fee',    amount: fee, currency: from },
        { label: 'You receive',     amount: destAmount, currency: to },
      ],
      warnings: [],
    };
  }

  private requireConfigured(key: string | undefined, name: string): string {
    const val = (key ?? '').trim();
    if (!val || /^(dummy|changeme|change_me|your-|your_|placeholder|xxx)/i.test(val)) {
      throw new ServiceUnavailableException(
        `${name} is not configured — replace the placeholder with live credentials to enable real transfers`,
      );
    }
    return val;
  }

  private async fetchLiveRate(from: string, to: string): Promise<{ mid: number; bid: number; ask: number }> {
    const cached = await this.fxCacheRepo.findOne({ where: { fromCurrency: from, toCurrency: to } });
    const wisePrimary = CORRIDOR_PROVIDERS[`${from}-${to}`]?.includes('wise');

    // 1. DB cache (only trusted when no live provider is primary for this corridor)
    if (!wisePrimary && cached && cached.expiresAt > new Date()) {
      return { mid: Number(cached.rate), bid: Number(cached.bid ?? cached.rate), ask: Number(cached.ask ?? cached.rate) };
    }

    // 2. Primary: live provider quote for supported corridors
    //    (Wise — use the actual exchange rate (q.rate), like wise.com shows;
    //     provider fees are shown separately, not baked into the rate)
    if (wisePrimary) {
      try {
        const wiseQuote = await this.fetchWiseQuote(from, to, 100);
        const raw = Number(wiseQuote.fxRate);
        const mid = Number.isFinite(raw) && raw > 0 ? raw : Number((wiseQuote.destAmount / wiseQuote.sourceAmount).toFixed(6));
        return { mid, bid: mid * 0.999, ask: mid * 1.001 };
      } catch (wiseErr) {
        this.logger.debug(`Wise live rate unavailable for ${from}/${to}: ${wiseErr.message}`);
      }
      // If Wise is down, fall back to the last known cached rate
      if (cached && cached.expiresAt > new Date()) {
        return { mid: Number(cached.rate), bid: Number(cached.bid ?? cached.rate), ask: Number(cached.ask ?? cached.rate) };
      }
    }

    // 3. Fallback: Open Exchange Rates (via CurrencyService — always available)
    try {
      const result = await this.currencyService.convert(1, from, to);
      return { mid: result.rate, bid: result.rate * 0.999, ask: result.rate * 1.001 };
    } catch (oerErr) {
      this.logger.debug(`OER rate unavailable for ${from}/${to}: ${oerErr.message}`);
    }

    // 4. Fallback: Flutterwave rates API (only if key is configured)
    const apiKey = this.config.get('FLUTTERWAVE_SECRET_KEY');
    if (apiKey && !apiKey.startsWith('your-')) {
      try {
        const resp = await axios.get(
          `https://api.flutterwave.com/v3/transfers/rates?amount=1&destination_currency=${to}&source_currency=${from}`,
          { headers: { Authorization: `Bearer ${apiKey}` }, timeout: 8_000 },
        );
        const rate = resp.data?.data?.rate ?? 1;
        return { mid: rate, bid: rate * 0.999, ask: rate * 1.001 };
      } catch (fwErr) {
        this.logger.debug(`Flutterwave rate unavailable for ${from}/${to}: ${fwErr.message}`);
      }
    }

    throw new Error(`Unable to fetch live rate for ${from}/${to}`);
  }

  private async submitToProvider(intent: TransferIntent, bankDetails: any): Promise<string> {
    const provider = intent.fxProvider ?? 'flutterwave';

    switch (provider) {
      case 'flutterwave': {
        const fwKey = this.requireConfigured(this.config.get('FLUTTERWAVE_SECRET_KEY'), 'FLUTTERWAVE_SECRET_KEY');
        const result = await this.flutterwave.initiateDiasporaTransfer({
          amount:          Number(intent.sourceAmount),
          sourceCurrency:  intent.sourceCurrency,
          destCurrency:    intent.destCurrency,
          accountNumber:   bankDetails.accountNumber,
          bankCode:        bankDetails.routingCode,
          beneficiaryName: bankDetails.beneficiaryName ?? 'NextRoof Transfer',
          reference:       `NR-DIA-${intent.id}-${Date.now()}`,
        });
        return result.id?.toString() ?? result.reference;
      }

      case 'wise': {
        const apiKey = this.requireConfigured(this.config.get<string>('WISE_API_KEY'), 'WISE_API_KEY');
        const profileId = this.config.get<string>('WISE_PROFILE_ID')?.trim();
        if (!profileId || !/^\d+$/.test(profileId)) {
          throw new BadRequestException('WISE_PROFILE_ID is not configured');
        }
        const recipientId = bankDetails.wiseRecipientId ?? bankDetails.targetAccount;
        if (!recipientId || !/^\d+$/.test(String(recipientId))) {
          throw new BadRequestException('A Wise recipient account id (wiseRecipientId) is required to execute a Wise transfer');
        }

        const quoteRes = await axios.post(
          `https://api.wise.com/v3/profiles/${profileId}/quotes`,
          {
            sourceCurrency:  intent.sourceCurrency,
            targetCurrency:  intent.destCurrency,
            sourceAmount:    Number(intent.sourceAmount),
            payOut:          'BANK_TRANSFER',
            preferredPayIn:  'BALANCE',
            type:            'REGULAR',
            targetAccount:   Number(recipientId),
          },
          { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 40000 },
        );

        const transferRes = await axios.post(
          'https://api.wise.com/v1/transfers',
          {
            targetAccount:        Number(recipientId),
            quoteUuid:            quoteRes.data.id,
            customerTransactionId: randomUUID(),
            details: { reference: `NextRoof ${intent.id.slice(0, 8)}`, transferPurpose: 'verification', sourceOfFunds: 'verification' },
          },
          { headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, timeout: 40000 },
        );

        return transferRes.data.id.toString();
      }

      case 'rapyd': {
        const accessKey = this.config.getOrThrow('RAPYD_ACCESS_KEY');
        const secretKey = this.config.getOrThrow('RAPYD_SECRET_KEY');
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const salt      = Math.random().toString(36).substring(2, 10);
        const body      = JSON.stringify({
          payout_method_type: 'bank_transfer',
          beneficiary: { name: bankDetails.beneficiaryName, account_number: bankDetails.accountNumber, bank_code: bankDetails.routingCode },
          payout_currency:    intent.destCurrency,
          payout_amount:      Number(intent.destAmount ?? intent.sourceAmount),
          sender_currency:    intent.sourceCurrency,
          sender_amount:      Number(intent.sourceAmount),
          description:        `NextRoof Diaspora ${intent.id}`,
          merchant_reference_id: `NR-${intent.id}`,
        });
        const toSign = `${accessKey}${salt}${timestamp}rapydpayoutspost/v1/payouts${body}`;
        const sig    = require('crypto').createHmac('sha256', secretKey).update(toSign).digest('hex');
        const encoded = Buffer.from(sig).toString('base64');
        const rapydBase = this.config.get('RAPYD_ENV', 'sandbox') === 'production' ? 'https://api.rapyd.net' : 'https://sandboxapi.rapyd.net';
        const res = await axios.post(`${rapydBase}/v1/payouts`, JSON.parse(body), {
          headers: {
            access_key: accessKey,
            salt, timestamp,
            signature: encoded,
            'Content-Type': 'application/json',
          },
        });
        return res.data.data?.id ?? `rapyd-${Date.now()}`;
      }

      default:
        throw new Error(`Unsupported FX provider: ${provider}`);
    }
  }

  private async estimateDestAmount(amount: number, from: string, to: string): Promise<number> {
    try {
      const rate = await this.fetchLiveRate(from, to);
      return amount * rate.mid;
    } catch { return amount; }
  }

  private buildRegulatoryWarnings(toCurrency: string, destAmount: number, quote: FxQuote): string[] {
    const warnings: string[] = [];
    const threshold = REVIEW_THRESHOLDS[toCurrency];
    if (threshold && destAmount > threshold) {
      warnings.push(`This transfer exceeds the regulatory reporting threshold for ${toCurrency}. Additional documentation and approval will be required.`);
    }
    return warnings;
  }

  private determineNextStep(status: TransferStatus, compliance: ComplianceCheck): string {
    if (status === 'compliance_review') {
      return compliance.requiredDocuments.length > 0
        ? `Please upload the following documents: ${compliance.requiredDocuments.join(', ')}`
        : 'Your transfer is under manual compliance review. You will be notified within 1 business day.';
    }
    return 'Your quote is locked for 5 minutes. Proceed to add bank details to submit the transfer.';
  }

  private estimateCompletion(destCurrency: string, compliance: ComplianceCheck): string {
    if (compliance.requiresManualReview) {
      const extra = ['NGN', 'GHS'].includes(destCurrency) ? '5–7' : '2–3';
      return `${extra} business days (pending regulatory approval)`;
    }
    return ['NGN', 'GHS', 'KES'].includes(destCurrency) ? '1–2 business days' : 'Same business day';
  }

  async getLiveRates(): Promise<any[]> {
    const cacheKey = 'diaspora:fx:rates';
    const cached = await this.redis?.get(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);

    const corridors = [
      { fromCurrency: 'GBP', toCurrency: 'NGN', fallback: 2050, country: 'Nigeria',      flag: '🇳🇬' },
      { fromCurrency: 'GBP', toCurrency: 'GHS', fallback: 18.5, country: 'Ghana',        flag: '🇬🇭' },
      { fromCurrency: 'GBP', toCurrency: 'KES', fallback: 173,  country: 'Kenya',        flag: '🇰🇪' },
      { fromCurrency: 'GBP', toCurrency: 'ZAR', fallback: 24.1, country: 'South Africa', flag: '🇿🇦' },
      { fromCurrency: 'GBP', toCurrency: 'AED', fallback: 4.65, country: 'UAE',          flag: '🇦🇪' },
    ];

    const rates = await Promise.all(corridors.map(async (c) => {
      let rate: number = c.fallback;
      try {
        const live = await this.fetchLiveRate(c.fromCurrency, c.toCurrency);
        rate = live.mid;
      } catch { /* keep fallback */ }
      return {
        fromCurrency: c.fromCurrency,
        toCurrency:   c.toCurrency,
        rate,
        country:      c.country,
        flag:         c.flag,
        live:         rate !== c.fallback,
        updatedAt:    new Date().toISOString(),
      };
    }));

    await this.redis?.setex(cacheKey, 60, JSON.stringify(rates)).catch(() => {});
    return rates;
  }
}
