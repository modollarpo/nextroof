import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface LenderProduct {
  lenderId:      string;
  lenderName:    string;
  productName:   string;
  rate:          number;
  rateType:      'fixed' | 'variable' | 'tracker';
  fixedYears?:   number;
  maxLtv:        number;
  arrangementFee: number;
  monthlyPayment: number;
  totalCost:     number;
  representative: string;
}

@Injectable()
export class MortgageService {
  private readonly logger = new Logger(MortgageService.name);

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
  ) {}

  // ── Affordability calculation ────────────────────────────
  async calculateAffordability(params: {
    annualIncome: number; otherIncome?: number; monthlyOutgoings?: number;
    depositAmount: number; propertyValue: number; termYears?: number;
  }): Promise<any> {
    const {
      annualIncome, otherIncome = 0, monthlyOutgoings = 0,
      depositAmount, propertyValue, termYears = 25,
    } = params;

    const totalIncome = annualIncome + otherIncome;
    const maxLoan4x   = totalIncome * 4;
    const maxLoan45x  = totalIncome * 4.5;
    const loanNeeded  = propertyValue - depositAmount;
    const ltv         = (loanNeeded / propertyValue) * 100;

    const stressRate  = 0.075; // stress test at 7.5%
    const nPayments   = termYears * 12;
    const monthlyStress = loanNeeded > 0
      ? loanNeeded * (stressRate / 12) * Math.pow(1 + stressRate / 12, nPayments)
        / (Math.pow(1 + stressRate / 12, nPayments) - 1)
      : 0;

    const disposable     = (totalIncome / 12) - monthlyOutgoings;
    const maxAffordable  = Math.min(maxLoan45x, loanNeeded);
    const isAffordable   = loanNeeded <= maxLoan45x && monthlyStress <= disposable * 0.45;

    return {
      totalIncome, loanNeeded: Math.round(loanNeeded), ltv: parseFloat(ltv.toFixed(1)),
      maxLoan4x: Math.round(maxLoan4x), maxLoan4_5x: Math.round(maxLoan45x),
      maxAffordable: Math.round(maxAffordable), isAffordable,
      monthlyStressPayment: Math.round(monthlyStress),
      disposableMonthly: Math.round(disposable),
      verdict: isAffordable ? 'Likely affordable' : loanNeeded <= maxLoan4x ? 'Borderline' : 'May exceed lender limits',
    };
  }

  // ── Compare mortgage products ────────────────────────────
  async compareProducts(params: {
    propertyValue: number; depositAmount: number;
    termYears?: number; regionCode?: string;
  }): Promise<LenderProduct[]> {
    const { propertyValue, depositAmount, termYears = 25 } = params;
    const loanAmount = propertyValue - depositAmount;
    const ltv        = (loanAmount / propertyValue) * 100;

    const cacheKey = `mortgage:compare:${Math.round(ltv)}:${termYears}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // Simulated lender products — in production, integrate with Mortgage Brain / Trigold API
    const baseProducts = [
      { lenderId:'lloyds',   lenderName:'Lloyds Bank',         productName:'2-Year Fixed',    rate:4.29, rateType:'fixed' as const,    fixedYears:2,  maxLtv:90, fee:999  },
      { lenderId:'halifax',  lenderName:'Halifax',             productName:'5-Year Fixed',    rate:4.09, rateType:'fixed' as const,    fixedYears:5,  maxLtv:90, fee:1499 },
      { lenderId:'natwest',  lenderName:'NatWest',             productName:'2-Year Tracker',  rate:4.45, rateType:'tracker' as const,              maxLtv:85, fee:0    },
      { lenderId:'santander',lenderName:'Santander',           productName:'5-Year Fixed',    rate:4.19, rateType:'fixed' as const,    fixedYears:5,  maxLtv:85, fee:749  },
      { lenderId:'hsbc',     lenderName:'HSBC',                productName:'2-Year Fixed',    rate:4.39, rateType:'fixed' as const,    fixedYears:2,  maxLtv:95, fee:999  },
      { lenderId:'barclays', lenderName:'Barclays',            productName:'10-Year Fixed',   rate:4.49, rateType:'fixed' as const,    fixedYears:10, maxLtv:80, fee:1999 },
      { lenderId:'accord',   lenderName:'Accord Mortgages',    productName:'2-Year Fixed BTL',rate:4.89, rateType:'fixed' as const,    fixedYears:2,  maxLtv:75, fee:1995 },
    ];

    const n = termYears * 12;
    const products: LenderProduct[] = baseProducts
      .filter(p => ltv <= p.maxLtv)
      .map(p => {
        const monthlyRate  = p.rate / 100 / 12;
        const monthly = loanAmount * monthlyRate * Math.pow(1 + monthlyRate, n)
          / (Math.pow(1 + monthlyRate, n) - 1);
        const totalCost = monthly * n + p.fee;
        return {
          ...p, arrangementFee: p.fee,
          monthlyPayment: Math.round(monthly),
          totalCost:      Math.round(totalCost),
          representative: `${p.rate}% ${p.rateType}${p.fixedYears ? ` (${p.fixedYears}yr)` : ''}, ${ltv.toFixed(0)}% LTV, £${Math.round(monthly)}/mo`,
        };
      })
      .sort((a, b) => a.monthlyPayment - b.monthlyPayment);

    await this.redis.setex(cacheKey, 3600, JSON.stringify(products));
    return products;
  }

  // ── Decision in Principle (DIP) request ──────────────────
  async requestDip(userId: string, agencyId: string, params: {
    lenderId: string; propertyValue: number; depositAmount: number;
    annualIncome: number; termYears?: number; propertyId?: string;
  }): Promise<any> {
    const dipId = `DIP-${Date.now().toString(36).toUpperCase()}`;

    const propertyValue = Number(params.propertyValue) || 0;
    const depositAmount = Number(params.depositAmount) || 0;
    const annualIncome  = Number(params.annualIncome) || 0;
    const loanAmount    = Math.max(propertyValue - depositAmount, 0);
    const ltv           = propertyValue > 0 ? (loanAmount / propertyValue) * 100 : 0;

    // Standard affordability heuristics used for a DIP pre-qualification.
    const reasons: string[] = [];
    if (ltv > 90) reasons.push(`Requested LTV ${ltv.toFixed(0)}% exceeds the 90% maximum.`);
    if (loanAmount > annualIncome * 4.5) {
      reasons.push(`Loan of £${loanAmount.toLocaleString('en-GB')} exceeds ${annualIncome > 0 ? '4.5x' : ''} annual income.`);
    }
    if (propertyValue <= 0) reasons.push('Property value is required.');

    const approved = reasons.length === 0;
    const record = {
      dipId, userId, agencyId,
      ...params, status: approved ? 'approved' : 'declined',
      submittedAt: new Date().toISOString(),
      decidedAt: new Date().toISOString(),
      loanAmount: Math.round(loanAmount),
      ltvPct: Math.round(ltv * 100) / 100,
      decisionReasons: reasons,
    };
    await this.redis.setex(`mortgage:dip:${dipId}`, 30 * 86400, JSON.stringify(record));
    await this.kafka.emit('mortgage.dip.requested', { dipId, userId, agencyId, lenderId: params.lenderId, status: record.status });

    this.logger.log(`DIP evaluated: ${dipId} → ${record.status} for lender ${params.lenderId}`);
    return {
      dipId,
      status: record.status,
      loanAmount: record.loanAmount,
      ltvPct: record.ltvPct,
      decisionReasons: reasons,
      message: approved
        ? 'Decision in Principle approved based on the information provided. A lender may still apply its own criteria at full application.'
        : 'Decision in Principle declined based on affordability criteria.',
    };
  }

  async getDip(dipId: string): Promise<any> {
    const raw = await this.redis.get(`mortgage:dip:${dipId}`);
    if (!raw) throw new Error(`DIP ${dipId} not found`);
    return JSON.parse(raw);
  }
}
