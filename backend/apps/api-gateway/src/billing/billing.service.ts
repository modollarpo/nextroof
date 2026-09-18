// ============================================================
// NextRoof — Billing Service (Regional Revenue Engine)
// backend/src/billing/billing.service.ts
// ============================================================
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { ObUsageService } from '../ob-usage/ob-usage.service';

// ── Revenue model per region ──────────────────────────────────────────────────
export const REGIONAL_PLANS = {
  // ── UK ────────────────────────────────────────────────────
  GB: {
    currency: 'GBP',
    symbol:   '£',
    vatRate:  0.20,
    plans: {
      starter: {
        name:          'Starter',
        monthlyPrice:  49,
        annualPrice:   470,  // ~20% discount
        unitLimit:     10,
        userLimit:     3,
        features:      ['10 listings', 'Basic CRM', 'Rent collection', 'Maintenance log', 'Email support'],
        aiFeatures:    false,
        whiteLabel:    false,
        apiAccess:     false,
      },
      growth: {
        name:          'Growth',
        monthlyPrice:  149,
        annualPrice:   1430,
        unitLimit:     50,
        userLimit:     10,
        features:      ['50 listings', 'Full CRM', 'Tenant portal', 'Open Banking', 'Priority support', 'Kiki AI (basic)'],
        aiFeatures:    true,
        whiteLabel:    false,
        apiAccess:     false,
      },
      professional: {
        name:          'Professional',
        monthlyPrice:  349,
        annualPrice:   3350,
        unitLimit:     250,
        userLimit:     30,
        features:      ['250 listings', 'AI screening', 'Blockchain docs', 'IoT', 'White-label', 'API access', 'Dedicated CSM'],
        aiFeatures:    true,
        whiteLabel:    true,
        apiAccess:     true,
      },
      enterprise: {
        name:          'Enterprise',
        monthlyPrice:  null, // Custom pricing
        annualPrice:   null,
        unitLimit:     -1,   // Unlimited
        userLimit:     -1,
        features:      ['Unlimited listings', 'Custom AI', 'Multi-branch', 'SLA 99.9%', 'On-prem option', 'SSO/SAML'],
        aiFeatures:    true,
        whiteLabel:    true,
        apiAccess:     true,
      },
    },
    commissionModel: {
      lettingFee:        { min: 8,  max: 15, unit: 'percent_annual_rent',  notes: 'Letting only — typical 8–12%' },
      managementFee:     { min: 8,  max: 15, unit: 'percent_monthly_rent', notes: 'Full management — typical 10–15%' },
      tenantFinder:      { min: 300, max: 600, unit: 'fixed_gbp',          notes: 'Tenant-finding only' },
      salesCommission:   { min: 1.0, max: 3.5, unit: 'percent_sale_price', notes: 'Typical 1.5–3% of sale price' },
      developerUnit:     { min: 1.5, max: 3.0, unit: 'percent_sale_price', notes: 'New-build off-plan' },
    },
    transactionFees: {
      rentCollection:    { rate: 0.0025, cap: 5.00, description: '0.25% capped at £5 per transaction' },
      depositCollection: { rate: 0.0150, cap: 50.0, description: '1.5% capped at £50' },
      contractMinting:   { fixed: 9.99,             description: '£9.99 per blockchain-anchored contract' },
      referenceCheck:    { fixed: 19.99,             description: '£19.99 per full tenant reference' },
      eSignature:        { fixed: 3.99,              description: '£3.99 per signed document' },
      inspectionReport:  { fixed: 79.00,             description: '£79 per inspection report' },
    },
    addOns: {
      kikiBooster:       { monthly: 49,  description: 'Advanced AI analytics & screening' },
      virtualTour:       { monthly: 29,  description: 'Unlimited 360° virtual tours' },
      openBanking:       { perReport: 4.99, description: 'Affordability passport per applicant' },
      compliancePack:    { monthly: 25,  description: 'HMO / selective licensing automation' },
      whiteLabel:        { monthly: 99,  description: 'Custom domain + branding' },
      diaspora:          { monthly: 39,  description: 'Multi-currency & diaspora payment corridors' },
      preferredContractorBadge: { monthly: 49, description: 'Preferred badge on contractor profile' },
    },
    partnerRevenue: {
      boostedListingDaily:   { fixed: 9.99,   description: 'Promoted listing — per day'         },
      boostedListingWeekly:  { fixed: 49.99,  description: 'Promoted listing — per week'        },
      boostedListingMonthly: { fixed: 149.99, description: 'Promoted listing — per month'       },
      leadSaleFee:           { fixed: 24.99,  description: 'Per qualified lead sold to agent'    },
      apiCallOverage:        { per1k: 1.00,   description: 'Per 1,000 API calls above free tier' },
      depositHoldingFee:     { rate: 0.005,   description: '0.5% on deposits held in escrow'    },
      utilitySwitchReferral: { fixed: 75.00,  description: 'Per successful utility switch'       },
      mortgageBrokerageFee:  { rate: 0.0035,  description: '0.35% of loan amount on completion' },
      conveyancingCommission:{ fixed: 250.00, description: 'Per conveyancing instruction'        },
      homeInsuranceReferral: { rate: 0.12,    description: '12% of first year premium'           },
    },
    // Wholesale (Plaid/Open Banking provider cost) vs nextroof price per unit.
    // NextRoof never holds client money — these fees are billed to the
    // landlord/agency on separate rails (card / wallet), never taken out of rent.
    meteredUsage: {
      incomeVerification:     { cost: 1.75, price: 4.99, currency: 'GBP', notes: 'Affordability passport / income report per applicant' },
      authIdentity:           { cost: 0.50, price: 1.50, currency: 'GBP', notes: 'Bank account verification (Auth + Identity) per account' },
      paymentInitiation:      { cost: 0.25, price: 0.75, currency: 'GBP', notes: 'Per successful Open Banking rent payment' },
      identityVerification:   { cost: 3.13, price: 7.99, currency: 'GBP', notes: 'Full tenant KYC (doc + selfie + data source)' },
    },
  },

  // ── Nigeria ──────────────────────────────────────────────
  NG: {
    currency: 'NGN',
    symbol:   '₦',
    vatRate:  0.075,
    plans: {
      starter: {
        name:         'Starter',
        monthlyPrice: 49_000,
        annualPrice:  470_000,
        unitLimit:    10,
        userLimit:    3,
        features:     ['10 listings', 'Basic CRM', 'Rent collection (Flutterwave/Paystack)', 'Email support'],
        aiFeatures:   false,
        whiteLabel:   false,
        apiAccess:    false,
      },
      growth: {
        name:         'Growth',
        monthlyPrice: 149_000,
        annualPrice:  1_430_000,
        unitLimit:    50,
        userLimit:    10,
        features:     ['50 listings', 'Full CRM', 'Tenant portal', 'Kiki AI (basic)', 'Priority support'],
        aiFeatures:   true,
        whiteLabel:   false,
        apiAccess:    false,
      },
      professional: {
        name:         'Professional',
        monthlyPrice: 349_000,
        annualPrice:  3_350_000,
        unitLimit:    250,
        userLimit:    30,
        features:     ['250 listings', 'AI screening', 'Blockchain docs', 'White-label', 'API access'],
        aiFeatures:   true,
        whiteLabel:   true,
        apiAccess:    true,
      },
      enterprise: {
        name: 'Enterprise', monthlyPrice: null, annualPrice: null, unitLimit: -1, userLimit: -1,
        features: ['Unlimited', 'Custom AI', 'Multi-branch', 'SSO'], aiFeatures: true, whiteLabel: true, apiAccess: true,
      },
    },
    commissionModel: {
      lettingFee:      { min: 10, max: 20, unit: 'percent_annual_rent',  notes: 'Typically 10% agent + 10% legal' },
      managementFee:   { min: 5,  max: 10, unit: 'percent_monthly_rent', notes: 'Property management fee' },
      salesCommission: { min: 2,  max: 5,  unit: 'percent_sale_price',   notes: 'Typical 3–5% of sale price' },
      caution:         { fixed: 1, unit: 'months_rent',                  notes: 'Refundable caution deposit' },
      agentFee:        { fixed: 1, unit: 'months_rent',                  notes: 'Non-refundable agency fee' },
      legalFee:        { fixed: 1, unit: 'months_rent',                  notes: 'Agreement drafting & registration' },
    },
    transactionFees: {
      rentCollection:    { rate: 0.015,  cap: 2_500,   description: '1.5% capped at ₦2,500 per transaction' },
      depositCollection: { rate: 0.020,  cap: 10_000,  description: '2% capped at ₦10,000' },
      contractMinting:   { fixed: 4_999,               description: '₦4,999 per blockchain contract' },
      referenceCheck:    { fixed: 9_999,               description: '₦9,999 per tenant screening report' },
      eSignature:        { fixed: 1_500,               description: '₦1,500 per signed document' },
      inspectionReport:  { fixed: 45_000,              description: '₦45,000 per inspection' },
    },
    addOns: {
      kikiBooster:    { monthly: 25_000, description: 'Advanced AI & screening' },
      virtualTour:    { monthly: 15_000, description: 'Unlimited 360° tours' },
      diaspora:       { monthly: 20_000, description: 'FX corridors: UK, US, CA' },
      whiteLabel:     { monthly: 49_000, description: 'Custom branding' },
    },
  },

  // ── Ghana ────────────────────────────────────────────────
  GH: {
    currency: 'GHS',
    symbol:   '₵',
    vatRate:  0.125,  // 12.5% VAT in Ghana
    plans: {
      starter:      { name:'Starter',      monthlyPrice:600,    annualPrice:5_760,    unitLimit:10,  userLimit:3,  features:['10 listings','Basic CRM','Rent collection'], aiFeatures:false, whiteLabel:false, apiAccess:false },
      growth:       { name:'Growth',       monthlyPrice:1_800,  annualPrice:17_280,   unitLimit:50,  userLimit:10, features:['50 listings','Full CRM','Kiki AI','Mobile money'], aiFeatures:true, whiteLabel:false, apiAccess:false },
      professional: { name:'Professional', monthlyPrice:4_200,  annualPrice:40_320,   unitLimit:250, userLimit:30, features:['250 listings','Blockchain','API','White-label'], aiFeatures:true, whiteLabel:true, apiAccess:true },
      enterprise:   { name:'Enterprise',   monthlyPrice:null,   annualPrice:null,     unitLimit:-1,  userLimit:-1, features:['Unlimited'], aiFeatures:true, whiteLabel:true, apiAccess:true },
    },
    commissionModel: {
      lettingFee:    { min:8, max:15, unit:'percent_annual_rent',  notes:'Standard letting fee' },
      salesCommission: { min:2, max:5, unit:'percent_sale_price',  notes:'Property sale commission' },
      landCommission:  { min:5, max:10, unit:'percent_land_value', notes:'Land title facilitation' },
    },
    transactionFees: {
      rentCollection:    { rate:0.015, cap:50,   description:'1.5% capped at ₵50' },
      contractMinting:   { fixed:60,             description:'₵60 per blockchain contract' },
      referenceCheck:    { fixed:120,            description:'₵120 per screening report' },
    },
    addOns: {
      kikiBooster: { monthly:350,  description:'Advanced AI' },
      diaspora:    { monthly:250,  description:'FX corridors: UK, US' },
    },
  },

  // ── Kenya ─────────────────────────────────────────────────
  KE: {
    currency: 'KES',
    symbol:   'KSh',
    vatRate:  0.16,
    plans: {
      starter:      { name:'Starter',      monthlyPrice:5_000,   annualPrice:48_000,   unitLimit:10,  userLimit:3,  features:['10 listings','M-Pesa rent collection','Basic CRM'], aiFeatures:false, whiteLabel:false, apiAccess:false },
      growth:       { name:'Growth',       monthlyPrice:15_000,  annualPrice:144_000,  unitLimit:50,  userLimit:10, features:['50 listings','Full CRM','Kiki AI','M-Pesa'], aiFeatures:true, whiteLabel:false, apiAccess:false },
      professional: { name:'Professional', monthlyPrice:35_000,  annualPrice:336_000,  unitLimit:250, userLimit:30, features:['250 listings','Blockchain','API','White-label'], aiFeatures:true, whiteLabel:true, apiAccess:true },
      enterprise:   { name:'Enterprise',   monthlyPrice:null,    annualPrice:null,     unitLimit:-1,  userLimit:-1, features:['Unlimited'], aiFeatures:true, whiteLabel:true, apiAccess:true },
    },
    commissionModel: {
      lettingFee:    { min:8,  max:12, unit:'percent_annual_rent',  notes:'Standard letting commission' },
      salesCommission: { min:2, max:5, unit:'percent_sale_price',   notes:'Property sale commission' },
      mpesaFloat:    { rate:0.005, notes:'0.5% M-Pesa float handling fee' },
    },
    transactionFees: {
      rentCollection:    { rate:0.01, cap:500,   description:'1% capped at KSh 500' },
      contractMinting:   { fixed:499,            description:'KSh 499 per blockchain contract' },
      referenceCheck:    { fixed:999,            description:'KSh 999 per screening' },
    },
    addOns: {
      kikiBooster: { monthly:3_000, description:'Advanced AI' },
      diaspora:    { monthly:2_000, description:'FX corridors: UK, US' },
    },
  },

  // ── South Africa ──────────────────────────────────────────
  ZA: {
    currency: 'ZAR',
    symbol:   'R',
    vatRate:  0.15,
    plans: {
      starter:      { name:'Starter',      monthlyPrice:799,    annualPrice:7_670,   unitLimit:10,  userLimit:3,  features:['10 listings','Basic CRM','EFT collection'], aiFeatures:false, whiteLabel:false, apiAccess:false },
      growth:       { name:'Growth',       monthlyPrice:2_499,  annualPrice:23_990,  unitLimit:50,  userLimit:10, features:['50 listings','Full CRM','Kiki AI','Ozow/Peach'], aiFeatures:true, whiteLabel:false, apiAccess:false },
      professional: { name:'Professional', monthlyPrice:5_999,  annualPrice:57_590,  unitLimit:250, userLimit:30, features:['250 listings','Stitch OB','Blockchain','API','White-label'], aiFeatures:true, whiteLabel:true, apiAccess:true },
      enterprise:   { name:'Enterprise',   monthlyPrice:null,   annualPrice:null,    unitLimit:-1,  userLimit:-1, features:['Unlimited'], aiFeatures:true, whiteLabel:true, apiAccess:true },
    },
    commissionModel: {
      lettingFee:    { min:8,  max:12, unit:'percent_annual_rent',  notes:'Standard letting — per Estate Agency Affairs Board' },
      salesCommission: { min:5, max:8, unit:'percent_sale_price',   notes:'EAAB-regulated max 7.5%' },
      managementFee:  { min:8, max:12, unit:'percent_monthly_rent', notes:'Full management service' },
      tenantPlacement: { fixed:1, unit:'months_rent',               notes:'One month placement fee' },
    },
    transactionFees: {
      rentCollection:    { rate:0.0150, cap:150,  description:'1.5% capped at R150' },
      contractMinting:   { fixed:149,             description:'R149 per blockchain contract' },
      referenceCheck:    { fixed:299,             description:'R299 per TPN credit/reference check' },
      inspectionReport:  { fixed:1_200,           description:'R1,200 per PPRA inspection' },
    },
    addOns: {
      kikiBooster:  { monthly:599,  description:'Advanced AI & screening' },
      virtualTour:  { monthly:399,  description:'360° tours' },
      openBanking:  { perReport:79, description:'Stitch affordability report' },
    },
    meteredUsage: {
      incomeVerification:   { cost: null,  price: 79,  currency: 'ZAR', notes:'Stitch affordability report per applicant' },
      authIdentity:         { cost: null,  price: 45,  currency: 'ZAR', notes:'Bank account verification per account' },
      paymentInitiation:    { cost: null,  price: 10,  currency: 'ZAR', notes:'Per successful Open Banking rent payment' },
    },
  },

  // ── UAE / Dubai ───────────────────────────────────────────
  AE: {
    currency: 'AED',
    symbol:   'AED',
    vatRate:  0.05,
    plans: {
      starter:      { name:'Starter',      monthlyPrice:199,  annualPrice:1_910,  unitLimit:10,  userLimit:3,  features:['10 listings','Basic CRM','Digital contracts'], aiFeatures:false, whiteLabel:false, apiAccess:false },
      growth:       { name:'Growth',       monthlyPrice:599,  annualPrice:5_750,  unitLimit:50,  userLimit:10, features:['50 listings','Ejari integration','Kiki AI'], aiFeatures:true, whiteLabel:false, apiAccess:false },
      professional: { name:'Professional', monthlyPrice:1_499, annualPrice:14_390, unitLimit:250, userLimit:30, features:['250 listings','Blockchain','API','White-label','RERA compliance'], aiFeatures:true, whiteLabel:true, apiAccess:true },
      enterprise:   { name:'Enterprise',   monthlyPrice:null,  annualPrice:null,   unitLimit:-1,  userLimit:-1, features:['Unlimited'], aiFeatures:true, whiteLabel:true, apiAccess:true },
    },
    commissionModel: {
      lettingFee:    { fixed:1, unit:'months_rent',            notes:'Standard 1 month letting fee' },
      salesCommission: { min:2, max:2, unit:'percent_sale_price', notes:'RERA fixed 2% commission' },
      managementFee:  { min:5, max:8, unit:'percent_annual_rent', notes:'Property management' },
    },
    transactionFees: {
      rentCollection:    { rate:0.010, cap:100,  description:'1% capped at AED 100' },
      contractMinting:   { fixed:49,             description:'AED 49 per Ejari/blockchain contract' },
      referenceCheck:    { fixed:99,             description:'AED 99 per Emirates ID/background check' },
    },
    addOns: {
      kikiBooster:  { monthly:199, description:'Advanced AI' },
      diaspora:     { monthly:99,  description:'GCC + international FX corridors' },
    },
  },
} as const;

export type RegionCode = keyof typeof REGIONAL_PLANS;

// ── Plaid multi-currency metered rate cards ──────────────────
// cost   = wholesale Plaid/PSP unit cost,
// price  = NextRoof per-unit charge (billed to landlord/agency on separate rails).
// USD/EUR use Plaid list pricing placeholders — tune once live accounts quote final rates.
export const METERED_RATE_CARDS: Record<string, Record<string, { cost: number | null; price: number; currency: string }>> = {
  GBP: (REGIONAL_PLANS as any).GB.meteredUsage,
  USD: {
    incomeVerification:   { cost: 1.75, price: 4.99, currency: 'USD' },
    authIdentity:         { cost: 0.50, price: 1.50, currency: 'USD' },
    paymentInitiation:    { cost: 0.25, price: 0.75, currency: 'USD' },
    identityVerification: { cost: 3.13, price: 7.99, currency: 'USD' },
  },
  EUR: {
    incomeVerification:   { cost: 1.75, price: 4.99, currency: 'EUR' },
    authIdentity:         { cost: 0.50, price: 1.50, currency: 'EUR' },
    paymentInitiation:    { cost: 0.25, price: 0.75, currency: 'EUR' },
    identityVerification: { cost: 3.13, price: 7.99, currency: 'EUR' },
  },
};

/** Resolves the metered rate card for a currency, falling back to GBP. */
export function meteredRates(currency?: string, product?: string): { cost: number | null; price: number; currency: string } {
  const cur = (currency ?? 'GBP').toUpperCase();
  const card = METERED_RATE_CARDS[cur] ?? METERED_RATE_CARDS.GBP;
  const rate = product ? card?.[product] : undefined;
  return rate ?? { cost: null, price: null, currency: cur };
}

// ── Revenue calculation helpers ──────────────────────────────
export function calculatePlatformRevenue(params: {
  region:          RegionCode;
  plan:            string;
  billing:         'monthly' | 'annual';
  units:           number;
  transactions?:   { type: string; amount: number; count: number }[];
  addOns?:         string[];
  includeVat?:     boolean;
}): {
  subscriptionBase: number;
  transactionRevenue: number;
  addOnRevenue: number;
  subtotal: number;
  vat: number;
  total: number;
  currency: string;
  breakdown: { label: string; amount: number }[];
} {
  const { region, plan, billing, units, transactions = [], addOns = [], includeVat = false } = params;
  const regionConfig = REGIONAL_PLANS[region];
  if (!regionConfig) throw new Error(`Unknown region: ${region}`);

  const planConfig = (regionConfig.plans as any)[plan];
  if (!planConfig) throw new Error(`Unknown plan: ${plan}`);

  const breakdown: { label: string; amount: number }[] = [];

  // 1. Subscription
  const subPrice = billing === 'annual' ? planConfig.annualPrice ?? 0 : planConfig.monthlyPrice ?? 0;
  breakdown.push({ label: `${planConfig.name} plan (${billing})`, amount: subPrice });

  // 2. Overage units
  let overageRevenue = 0;
  const unitLimit = planConfig.unitLimit;
  if (unitLimit > 0 && units > unitLimit) {
    const overageUnits = units - unitLimit;
    const overageRate  = Math.round(subPrice / unitLimit * 0.15); // 15% per-unit of plan unit price
    overageRevenue     = overageUnits * overageRate;
    breakdown.push({ label: `Unit overage (${overageUnits} units)`, amount: overageRevenue });
  }

  // 3. Transaction fees
  let txRevenue = 0;
  for (const tx of transactions) {
    const feeConfig = (regionConfig.transactionFees as any)[tx.type];
    if (!feeConfig) continue;
    let feePerTx: number;
    if (feeConfig.fixed) {
      feePerTx = feeConfig.fixed;
    } else {
      feePerTx = Math.min(tx.amount * feeConfig.rate, feeConfig.cap ?? Infinity);
    }
    const total = feePerTx * tx.count;
    txRevenue += total;
    breakdown.push({ label: `${tx.type} fees (${tx.count}x)`, amount: Math.round(total) });
  }

  // 4. Add-ons
  let addOnRevenue = 0;
  for (const addOn of addOns) {
    const addOnConfig = (regionConfig.addOns as any)[addOn];
    if (!addOnConfig) continue;
    const price = addOnConfig.monthly ?? 0;
    addOnRevenue += price;
    breakdown.push({ label: `Add-on: ${addOn}`, amount: price });
  }

  const subtotal    = subPrice + overageRevenue + txRevenue + addOnRevenue;
  const vat         = includeVat ? subtotal * regionConfig.vatRate : 0;
  const total       = subtotal + vat;

  return {
    subscriptionBase:  subPrice,
    transactionRevenue: txRevenue,
    addOnRevenue,
    subtotal:          Math.round(subtotal),
    vat:               Math.round(vat),
    total:             Math.round(total),
    currency:          regionConfig.currency,
    breakdown,
  };
}

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka:  KafkaProducerService,
    private usage: ObUsageService,
  ) {}

  // ── Get plans for a region ──────────────────────────────
  getRegionalPlans(regionCode: string) {
    const region = (REGIONAL_PLANS as any)[regionCode?.toUpperCase()];
    if (!region) throw new NotFoundException(`No pricing found for region: ${regionCode}`);
    return {
      region:   regionCode.toUpperCase(),
      currency: region.currency,
      symbol:   region.symbol,
      vatRate:  region.vatRate,
      plans:    region.plans,
      addOns:   region.addOns,
      commission: region.commissionModel,
      transactionFees: region.transactionFees,
    };
  }

  // ── Get all regions ──────────────────────────────────────
  getAllRegions() {
    return Object.entries(REGIONAL_PLANS).map(([code, r]) => ({
      code,
      currency:  r.currency,
      symbol:    r.symbol,
      starterPrice: (r.plans.starter as any)?.monthlyPrice ?? null,
    }));
  }

  // ── Revenue quote for an agency ─────────────────────────
  async calculateRevenue(params: {
    agencyId: string; region: string; plan: string; billing: string;
    units: number; addOns?: string[]; includeVat?: boolean;
  }) {
    // Include actual rentCollection transaction_fee revenue in the live quote.
    const summary = await this.usage.summarize(params.agencyId);
    const rentFee = summary.byProduct.find((p) => p.product === 'transaction_fee');
    const txRevenue = rentFee ? Math.round(rentFee.revenue * 100) / 100 : 0;

    const result = calculatePlatformRevenue({
      region:     params.region as RegionCode,
      plan:       params.plan,
      billing:    params.billing as 'monthly' | 'annual',
      units:      params.units,
      addOns:     params.addOns ?? [],
      includeVat: params.includeVat ?? true,
    });

    // Wire transaction_fee into the revenue quote (separate rail — never deducted from rent).
    if (txRevenue > 0) {
      result.transactionRevenue = Math.round((result.transactionRevenue + txRevenue) * 100) / 100;
      result.breakdown.push({ label: 'Rent collection fees (transaction_fee)', amount: Math.round(txRevenue) });
      result.subtotal = Math.round((result.subtotal + txRevenue) * 100) / 100;
      result.total = Math.round((result.subtotal + result.vat) * 100) / 100;
    }

    // Cache for quote history
    const quoteId = `QT-${Date.now().toString(36).toUpperCase()}`;
    await this.redis.setex(`billing:quote:${quoteId}`, 86400, JSON.stringify({ ...result, ...params, quoteId, createdAt: new Date() }));

    return { quoteId, ...result };
  }

  // ── Upgrade / change plan ────────────────────────────────
  async changePlan(agencyId: string, params: {
    plan: string; billing: 'monthly' | 'annual'; region: string;
  }) {
    const regionConfig = (REGIONAL_PLANS as any)[params.region?.toUpperCase()];
    if (!regionConfig) throw new BadRequestException(`Invalid region: ${params.region}`);

    const planConfig = regionConfig.plans[params.plan];
    if (!planConfig) throw new BadRequestException(`Invalid plan: ${params.plan}`);

    const key = `billing:agency:${agencyId}`;
    await this.redis.set(key, JSON.stringify({
      agencyId,
      plan:       params.plan,
      billing:    params.billing,
      region:     params.region.toUpperCase(),
      updatedAt:  new Date().toISOString(),
      price:      params.billing === 'annual' ? planConfig.annualPrice : planConfig.monthlyPrice,
      currency:   regionConfig.currency,
    }));

    await this.kafka.emit('billing.plan.changed', { agencyId, ...params });
    this.logger.log(`Plan changed: agency=${agencyId} plan=${params.plan} region=${params.region}`);

    return { success: true, plan: params.plan, billing: params.billing };
  }

  // ── Get current billing for agency ──────────────────────
  async getCurrentBilling(agencyId: string) {
    const raw = await this.redis.get(`billing:agency:${agencyId}`);
    return raw ? JSON.parse(raw) : null;
  }

  // ── Commission calculator ────────────────────────────────
  calculateCommission(params: {
    region:     string;
    type:       string;  // 'lettingFee' | 'salesCommission' | etc.
    baseAmount: number;
  }) {
    const regionConfig = (REGIONAL_PLANS as any)[params.region?.toUpperCase()];
    if (!regionConfig) throw new BadRequestException(`Invalid region: ${params.region}`);

    const commConfig = regionConfig.commissionModel?.[params.type];
    if (!commConfig) throw new BadRequestException(`No commission model for type: ${params.type}`);

    const sym = regionConfig.symbol;

    if (commConfig.unit === 'percent_annual_rent' || commConfig.unit === 'percent_sale_price' || commConfig.unit === 'percent_monthly_rent') {
      const minAmount = params.baseAmount * (commConfig.min / 100);
      const maxAmount = params.baseAmount * (commConfig.max / 100);
      const midAmount = params.baseAmount * ((commConfig.min + commConfig.max) / 200);
      return {
        type:        params.type,
        baseAmount:  params.baseAmount,
        currency:    regionConfig.currency,
        min:         { rate: `${commConfig.min}%`, amount: Math.round(minAmount) },
        recommended: { rate: `${((commConfig.min + commConfig.max) / 2).toFixed(1)}%`, amount: Math.round(midAmount) },
        max:         { rate: `${commConfig.max}%`, amount: Math.round(maxAmount) },
        notes:       commConfig.notes,
      };
    }

    if (commConfig.unit === 'fixed_gbp' || commConfig.fixed) {
      return {
        type:   params.type,
        fixed:  { min: commConfig.min, max: commConfig.max },
        currency: regionConfig.currency,
        notes:  commConfig.notes,
      };
    }

    if (commConfig.unit === 'months_rent') {
      const months = commConfig.fixed ?? 1;
      return {
        type:   params.type,
        months,
        amount: Math.round(params.baseAmount * months),
        currency: regionConfig.currency,
        notes:  commConfig.notes,
      };
    }

    return { type: params.type, config: commConfig };
  }
  // ── LTV snapshot — called by Kafka consumer on payment events ─
  async recordLtvSnapshot(params: {
    agencyId:   string;
    userId:     string;
    userRole:   string;
    revenue:    number;
    revenueType: 'subscription' | 'transaction' | 'commission' | 'addon';
    cost?:      number;
  }): Promise<void> {
    const { agencyId, userId, userRole, revenue, revenueType, cost = 0 } = params;
    const today = new Date().toISOString().slice(0, 10);
    const key   = `ltv:${userId}:${today}`;

    // Read current day snapshot from Redis
    const existing = await this.redis.get(key);
    const snap = existing ? JSON.parse(existing) : {
      agencyId, userId, userRole,
      totalRevenue: 0, totalCost: 0,
      subscriptionRevenue: 0, transactionRevenue: 0, commissionRevenue: 0,
      snapshotDate: today,
    };

    snap.totalRevenue += revenue;
    snap.totalCost    += cost;
    snap[`${revenueType}Revenue`] = (snap[`${revenueType}Revenue`] ?? 0) + revenue;

    await this.redis.setex(key, 7 * 86400, JSON.stringify(snap));
    await this.kafka.emit('billing.ltv.updated', snap);
  }

  // ── CAC model — estimate cost to acquire a user ───────────────
  async computeCac(agencyId: string): Promise<{
    avgCac: number; cacByRole: Record<string, number>; currency: string;
    available: boolean; notice?: string;
  }> {
    const cacheKey = `billing:cac:${agencyId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // CAC is derived from real per-user acquisition costs recorded by
    // recordLtvSnapshot (billing.ltv.updated events), never fabricated.
    const keys  = await this.redis.keys('ltv:*');
    const snaps = keys.length ? await this.redis.mget(...keys) : [];
    const rows  = snaps
      .filter(Boolean)
      .map((s: string) => { try { return JSON.parse(s); } catch { return null; } })
      .filter(Boolean)
      .filter((r: any) => r.agencyId === agencyId);

    const userCosts = new Map<string, number>();
    for (const r of rows) {
      userCosts.set(r.userId, (userCosts.get(r.userId) ?? 0) + Number(r.totalCost ?? 0));
    }

    if (rows.length === 0 || userCosts.size === 0) {
      const empty = {
        avgCac: 0, cacByRole: {}, currency: 'GBP',
        available: false,
        notice: 'No acquisition cost data recorded yet.',
      };
      await this.redis.setex(cacheKey, 3600, JSON.stringify(empty));
      return empty;
    }

    const roleTotals = new Map<string, { cost: number; users: Set<string> }>();
    for (const r of rows) {
      const entry = roleTotals.get(r.userRole) ?? { cost: 0, users: new Set() };
      entry.cost += Number(r.totalCost ?? 0);
      entry.users.add(r.userId);
      roleTotals.set(r.userRole, entry);
    }
    const cacByRole: Record<string, number> = {};
    for (const [role, e] of roleTotals) {
      cacByRole[role] = Math.round(e.cost / e.users.size);
    }
    const avgCac = Math.round([...userCosts.values()].reduce((s, v) => s + v, 0) / userCosts.size);

    const result = { avgCac, cacByRole, currency: 'GBP', available: true };
    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }
}

// ============================================================
// Currency utilities
// ============================================================

export const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: '\u00A3', USD: '$', EUR: '\u20AC', NGN: '\u20A6', GHS: '\u20B5',
  KES: 'KSh', ZAR: 'R', AED: '\u062F.\u0625', SAR: '\u0631.\u0633',
  INR: '\u20B9', CAD: 'C$', AUD: 'A$', MXN: 'MX$', BRL: 'R$',
  SEK: 'kr', NOK: 'kr', DKK: 'kr', PLN: 'z\u0142', CZK: 'K\u010D',
  HUF: 'Ft', ILS: '\u20AA', TWD: 'NT$', SGD: 'S$', HKD: 'HK$',
  KRW: '\u20A9', JPY: '\u00A5', CNY: '\u00A5', MYR: 'RM', IDR: 'Rp',
  THB: '\u0E3F', PHP: '\u20B1', VND: '\u20AB', PKR: '\u20A8',
  BDT: '\u09F3', LKR: 'Rs', XOF: 'CFA', XAF: 'CFA', GNF: 'FG',
  RWF: 'RF', BIF: 'FB',
};

export function formatCurrency(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] ?? currency;
  return `${symbol}${Number(amount).toLocaleString()}`;
}

export function getUserCurrency(regionCode: string, preferences?: Record<string, any>): string {
  const pref = preferences?.currency;
  if (pref) return pref;
  const code = regionCode?.toUpperCase();
  if (!code) return 'GBP';
  const defaults: Record<string, string> = {
    GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
    US: 'USD', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR',
    SG: 'SGD', HK: 'HKD', IN: 'INR', JP: 'JPY', KR: 'KRW', CA: 'CAD',
    AU: 'AUD', MY: 'MYR', ID: 'IDR', TH: 'THB', PH: 'PHP',
  };
  return defaults[code] ?? 'GBP';
}
