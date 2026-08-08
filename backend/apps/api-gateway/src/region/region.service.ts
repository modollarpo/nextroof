import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { RegionProfileEntity, TaxRuleEntity } from '../common/entities/entities';

export interface RegionProfile {
  code: string;
  name: string;
  currency: string;
  locale: string;
  timezone: string;
  rentFrequency: string;
  depositCapWeeks: number | null;
  depositCapMonths: number | null;
  noticeMinDaysLandlord: number;
  noticeMinDaysTenant: number;
  allowedPsps: string[];
  defaultPsp: string;
  kycTierRequirements: Record<string, number>; // transaction amount -> tier needed
  taxRules: TaxRule[];
  contractTemplates: Record<string, string>;
  evictionNoticeDays: number;
  rentControlled: boolean;
  rightToRentCheck: boolean;
  depositSchemes: string[];
}

export interface TaxRule {
  name: string;
  type: 'stamp_duty' | 'vat' | 'withholding' | 'capital_gains' | 'gst';
  applicableTo: string[];
  brackets?: Array<{ upTo: number | null; rate: number; fixedAmount?: number }>;
  flatRate?: number;
  notes?: string;
}

export interface PaymentValidation {
  valid: boolean;
  reason?: string;
  maxAmount?: number;
  requiredKycTier?: number;
}

export interface DepositCapCheck {
  compliant: boolean;
  maxAllowed: number;
  currency: string;
  rule: string;
}

@Injectable()
export class RegionService {
  private readonly logger = new Logger(RegionService.name);

  // In-memory cache of profiles (loaded at startup)
  private profileCache = new Map<string, RegionProfile>();

  constructor(
    @InjectRepository(RegionProfileEntity) private profiles: Repository<any>,
    @InjectRepository(TaxRuleEntity) private taxRules: Repository<any>,
    @InjectRedis() private redis: Redis,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.loadAllProfiles();
  }

  // ═══════════════════════════════════════════════════════════
  // PROFILE LOADING
  // ═══════════════════════════════════════════════════════════

  async loadAllProfiles(): Promise<void> {
    const rows = await this.profiles.find({ relations: ['taxRules'] });
    for (const row of rows) {
      this.profileCache.set(row.code, this.mapProfile(row));
    }
    this.logger.log(`Loaded ${this.profileCache.size} region profiles: ${[...this.profileCache.keys()].join(', ')}`);
  }

  async getProfile(code: string): Promise<RegionProfile> {
    const profile = this.profileCache.get(code.toUpperCase());
    if (!profile) throw new NotFoundException(`Unsupported region: ${code}`);
    return profile;
  }

  getAllRegions(): string[] {
    return [...this.profileCache.keys()];
  }

  // ═══════════════════════════════════════════════════════════
  // PAYMENT VALIDATION
  // ═══════════════════════════════════════════════════════════

  async validatePayment(
    regionCode: string,
    psp: string,
    amount: number,
    transactionType?: string,
  ): Promise<PaymentValidation> {
    const profile = await this.getProfile(regionCode);

    if (!profile.allowedPsps.includes(psp)) {
      return {
        valid: false,
        reason: `PSP '${psp}' is not supported in ${profile.name}. Allowed: ${profile.allowedPsps.join(', ')}`,
      };
    }

    // KYC tier check based on amount
    const requiredTier = this.getRequiredKycTier(profile, amount);
    if (requiredTier > 0) {
      return {
        valid: true,
        requiredKycTier: requiredTier,
        maxAmount: this.getMaxAmountForTier(profile, requiredTier),
      };
    }

    return { valid: true };
  }

  private getRequiredKycTier(profile: RegionProfile, amount: number): number {
    const thresholds = Object.entries(profile.kycTierRequirements)
      .map(([limit, tier]) => ({ limit: Number(limit), tier }))
      .sort((a, b) => a.limit - b.limit);

    for (const { limit, tier } of thresholds) {
      if (amount > limit) return tier;
    }
    return 0;
  }

  private getMaxAmountForTier(profile: RegionProfile, tier: number): number {
    const entries = Object.entries(profile.kycTierRequirements)
      .map(([limit, t]) => ({ limit: Number(limit), tier: t }))
      .sort((a, b) => a.limit - b.limit);

    for (const entry of entries) {
      if (entry.tier === tier) return entry.limit;
    }
    return Infinity;
  }

  // ═══════════════════════════════════════════════════════════
  // DEPOSIT CAP ENFORCEMENT
  // ═══════════════════════════════════════════════════════════

  async enforceDepositCap(
    regionCode: string,
    depositAmount: number,
    weeklyRent: number,
  ): Promise<DepositCapCheck> {
    const profile = await this.getProfile(regionCode);

    let maxAllowed: number;
    let rule: string;

    if (profile.depositCapWeeks !== null) {
      maxAllowed = weeklyRent * profile.depositCapWeeks;
      rule = `${profile.depositCapWeeks} weeks' rent (${profile.name} Tenancy Law)`;
    } else if (profile.depositCapMonths !== null) {
      maxAllowed = (weeklyRent * 52 / 12) * profile.depositCapMonths;
      rule = `${profile.depositCapMonths} months' rent (${profile.name} Tenancy Law)`;
    } else {
      // No cap — always compliant
      return { compliant: true, maxAllowed: Infinity, currency: profile.currency, rule: 'No deposit cap in this region' };
    }

    return {
      compliant: depositAmount <= maxAllowed,
      maxAllowed: Math.round(maxAllowed * 100) / 100,
      currency: profile.currency,
      rule,
    };
  }

  // ═══════════════════════════════════════════════════════════
  // TAX CALCULATIONS
  // ═══════════════════════════════════════════════════════════

  calculateStampDuty(regionCode: string, purchasePrice: number): {
    amount: number; currency: string; breakdown: Array<{ band: string; rate: string; tax: number }>;
  } {
    const profile = this.profileCache.get(regionCode);
    if (!profile) throw new NotFoundException(`Region not found: ${regionCode}`);

    const sdRules = profile.taxRules.filter(r => r.type === 'stamp_duty');
    if (!sdRules.length) return { amount: 0, currency: profile.currency, breakdown: [] };

    const rule = sdRules[0];
    if (!rule.brackets) return { amount: 0, currency: profile.currency, breakdown: [] };

    let total = 0;
    const breakdown: Array<{ band: string; rate: string; tax: number }> = [];
    let prevThreshold = 0;

    for (const bracket of rule.brackets) {
      const upper = bracket.upTo ?? Infinity;
      if (purchasePrice <= prevThreshold) break;

      const taxable = Math.min(purchasePrice, upper) - prevThreshold;
      if (taxable <= 0) { prevThreshold = upper; continue; }

      const tax = taxable * bracket.rate;
      total += tax;

      breakdown.push({
        band: bracket.upTo
          ? `£${prevThreshold.toLocaleString()} – £${bracket.upTo.toLocaleString()}`
          : `Over £${prevThreshold.toLocaleString()}`,
        rate: `${(bracket.rate * 100).toFixed(0)}%`,
        tax: Math.round(tax * 100) / 100,
      });

      prevThreshold = upper;
    }

    return {
      amount: Math.round(total * 100) / 100,
      currency: profile.currency,
      breakdown,
    };
  }

  calculateWithholdingTax(
    regionCode: string,
    rentAmount: number,
    period: 'monthly' | 'annual',
  ): { amount: number; rate: number; currency: string } {
    const profile = this.profileCache.get(regionCode);
    if (!profile) throw new NotFoundException();

    const whtRules = profile.taxRules.filter(r => r.type === 'withholding');
    if (!whtRules.length) return { amount: 0, rate: 0, currency: profile.currency };

    const annual = period === 'monthly' ? rentAmount * 12 : rentAmount;
    const rate = whtRules[0].flatRate ?? 0;
    const monthly = (annual * rate) / 12;

    return {
      amount: Math.round((period === 'monthly' ? monthly : annual * rate) * 100) / 100,
      rate,
      currency: profile.currency,
    };
  }

  calculateVat(regionCode: string, amount: number, serviceType: string): {
    amount: number; rate: number; inclusive: boolean; currency: string;
  } {
    const profile = this.profileCache.get(regionCode);
    if (!profile) throw new NotFoundException();

    const vatRule = profile.taxRules.find(
      r => r.type === 'vat' && r.applicableTo.includes(serviceType),
    );
    if (!vatRule || !vatRule.flatRate) {
      return { amount: 0, rate: 0, inclusive: false, currency: profile.currency };
    }

    return {
      amount: Math.round(amount * vatRule.flatRate * 100) / 100,
      rate: vatRule.flatRate,
      inclusive: false,
      currency: profile.currency,
    };
  }

  // ═══════════════════════════════════════════════════════════
  // CONTRACT TEMPLATE ROUTING
  // ═══════════════════════════════════════════════════════════

  async getContractTemplate(regionCode: string, contractType: string): Promise<string> {
    const profile = await this.getProfile(regionCode);
    const templateCode = profile.contractTemplates[contractType];
    if (!templateCode) {
      throw new NotFoundException(
        `No contract template for type '${contractType}' in region '${regionCode}'`,
      );
    }
    return templateCode;
  }

  // ═══════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════

  private mapProfile(row: any): RegionProfile {
    return {
      code:                      row.code,
      name:                      row.name,
      currency:                  row.currency,
      locale:                    row.locale,
      timezone:                  row.timezone,
      rentFrequency:             row.rentFrequency,
      depositCapWeeks:           row.depositCapWeeks,
      depositCapMonths:          row.depositCapMonths,
      noticeMinDaysLandlord:     row.noticeMinDaysLandlord,
      noticeMinDaysTenant:       row.noticeMinDaysTenant,
      allowedPsps:               row.allowedPsps ?? [],
      defaultPsp:                row.defaultPsp,
      kycTierRequirements:       row.kycTierRequirements ?? {},
      taxRules:                  row.taxRules ?? [],
      contractTemplates:         row.contractTemplates ?? {},
      evictionNoticeDays:        row.evictionNoticeDays,
      rentControlled:            row.rentControlled ?? false,
      rightToRentCheck:          row.rightToRentCheck ?? false,
      depositSchemes:            row.depositSchemes ?? [],
    };
  }
}
