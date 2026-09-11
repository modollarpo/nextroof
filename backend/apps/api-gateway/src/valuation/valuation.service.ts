import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { HpiService, PricePaidService, RegisteredLeasesService } from '@nextroof/valuation-shared';

export interface ComparableSale {
  address: string;
  price: number;
  date: string;
  propertyType: string;
  bedrooms: number;
  sqft?: number;
  pricePerSqft?: number;
  distance?: number;
  postcode?: string;
  tenure?: string;
  monthsAgo?: number;
}

export interface ValuationResult {
  estimatedValue: number;
  confidence: number;
  lowEstimate: number;
  highEstimate: number;
  comparables: ComparableSale[];
  methodology: string;
  dataPoints: number;
  lastUpdated: Date;
  pricePerSqft?: number;
  annualPriceChange?: number;
  marketTrend?: 'rising' | 'falling' | 'stable';
  leaseAdjusted?: boolean;
  leaseAdjustmentPct?: number;
  remainingLeaseYears?: number;
  // Enhanced (v2.4)
  reliabilityRating?: 'high' | 'medium' | 'low' | 'very_low';
  residualSE?: number;
  modelVersion?: string;
}

export interface MarketTrend {
  area: string;
  averagePrice: number;
  monthlyChange: number;
  annualChange: number;
  transactionsLast12Months: number;
  trend: 'rising' | 'falling' | 'stable';
}

@Injectable()
export class ValuationService {
  private readonly logger = new Logger(ValuationService.name);

  constructor(
    private readonly http: HttpService,
    @InjectRedis() private readonly redis: Redis,
    private readonly pricePaidService: PricePaidService,
    private readonly leasesService: RegisteredLeasesService,
    private readonly hpiService: HpiService,
  ) {}

  // ── Get Comparable Sales (UK) ──────────────────────────────
  async getUKComparables(params: {
    postcode: string;
    propertyType?: string;
    bedrooms?: number;
    radius?: number;
    months?: number;
    limit?: number;
  }): Promise<ComparableSale[]> {
    const months = params.months ?? 24;
    const limit = params.limit ?? 100;
    const cacheKey = `valuation:comparables:${params.postcode}:${params.propertyType || 'all'}:${params.bedrooms || 'any'}:${months}:${limit}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      // Primary: local Price Paid Data table (HMLR monthly ingest, zero cost)
      const localRows = await this.pricePaidService.getComparables({
        postcode: params.postcode,
        propertyType: params.propertyType,
        months,
        limit,
      });

const localComparables: ComparableSale[] = localRows
        .map((r: any) => ({
          address: [r.paon, r.saon, r.street, r.locality, r.town].filter(Boolean).join(', '),
          price: parseInt(r.price, 10),
          date: r.transfer_date instanceof Date
            ? r.transfer_date.toISOString().substring(0, 10)
            : String(r.transfer_date).substring(0, 10),
          propertyType: this.mapPropertyType(r.property_type),
          bedrooms: 0,
          postcode: r.postcode,
          tenure: r.tenure,
        }))
        .filter(c => c.price > 0);

      if (localComparables.length >= 5) {
        await this.redis.set(cacheKey, JSON.stringify(localComparables), 'EX', 86400);
        return localComparables;
      }

      // Fallback: HMLR linked-data SPARQL endpoint (public, no auth required)
      const r = await firstValueFrom(
        this.http.get('https://landregistry.data.gov.uk/app/ppd', {
          params: {
            limit: 100,
            property_type: params.propertyType === 'flat' ? 'F' : 'T',
            min_date: this.getDateMonthsAgo(params.months || 12),
            postcode: params.postcode.replace(/\s+/g, ''),
          },
          timeout: 10000,
        }),
      );

      const results = r.data?.results?.bindings || [];
      const comparables: ComparableSale[] = results
        .map((item: any) => ({
          address: item?.paon?.value || item?.street?.value || '',
          price: parseInt(item?.price?.value || '0'),
          date: item?.date?.value || '',
          propertyType: this.mapPropertyType(item?.propertyType?.value),
          bedrooms: parseInt(item?.minBedrooms?.value || '0'),
          postcode: item?.postcode?.value || params.postcode,
        }))
        .filter(c => c.price > 0);

      await this.redis.set(cacheKey, JSON.stringify(comparables), 'EX', 86400);
      return comparables;
    } catch (error) {
      this.logger.error(`Comparable lookup failed: ${error.message}`);
      return [];
    }
  }

  // ── Automated Valuation Model (AVM) ───────────────────────
  async calculateAVM(property: {
    postcode: string;
    propertyType: string;
    bedrooms: number;
    squareFootage?: number;
    features?: string[];
    country?: string;
    uprn?: string;
  }): Promise<ValuationResult> {
    const hpiTrend = await this.hpiService.getTrendByPostcode(property.postcode, property.propertyType);

    const rawComparables = await this.getUKComparables({
      postcode: property.postcode,
      propertyType: property.propertyType,
      bedrooms: property.bedrooms,
    });

    const marketTrend = hpiTrend
      ? (hpiTrend.annualChange > 2 ? 'rising' : hpiTrend.annualChange < -2 ? 'falling' : 'stable')
      : undefined;

    if (rawComparables.length === 0) {
      return {
        estimatedValue: 0,
        confidence: 0,
        lowEstimate: 0,
        highEstimate: 0,
        comparables: [],
        methodology: 'no_data',
        dataPoints: 0,
        lastUpdated: new Date(),
        annualPriceChange: hpiTrend?.annualChange,
        marketTrend,
      };
    }

    const cleanComparables = this.removeOutliersIQR(rawComparables);

    const adjustedComparables = cleanComparables.map(c => {
      const monthsAgo = this.monthsSince(c.date);
      const hpiMonthlyRate = hpiTrend ? hpiTrend.monthlyChange / 100 : 0;
      const rawFactor = Math.pow(1 + hpiMonthlyRate, monthsAgo);
      const hpiAdjFactor = Math.max(0.7, Math.min(1.3, rawFactor));
      return { ...c, price: Math.round(c.price * hpiAdjFactor), monthsAgo };
    });

    const lambda = 0.03;
    const totalWeight = adjustedComparables.reduce((s, c) => s + Math.exp(-lambda * (c.monthsAgo ?? 0)), 0);
    const weightedAvg = adjustedComparables.reduce(
      (s, c) => s + c.price * Math.exp(-lambda * (c.monthsAgo ?? 0)),
      0,
    ) / (totalWeight || 1);

    let remainingLeaseYears: number | undefined;
    let leaseAdjustment = 0;

    if (property.uprn) {
      try {
        const leaseInfo = await this.leasesService.lookupByUprn(property.uprn);
        const lease = Array.isArray(leaseInfo) && leaseInfo.length > 0 ? leaseInfo[0] : null;
        if (lease?.lease_end) {
          remainingLeaseYears = Math.floor(
            (new Date(lease.lease_end).getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000),
          );
          leaseAdjustment = this.leaseAdjustmentValidated(lease.lease_end);
        }
      } catch (err) {
        this.logger.warn(`Lease lookup failed for UPRN ${property.uprn}: ${(err as Error)?.message}`);
      }
    }

    const bedroomAdj  = this.bedroomAdjustment(property.bedrooms, adjustedComparables);
    const sizeAdj     = property.squareFootage ? this.sizeAdjustment(property.squareFootage, adjustedComparables) : 0;
    const featureAdj  = this.featureAdjustment(property.features || []);
    const totalAdj    = bedroomAdj + sizeAdj + featureAdj + leaseAdjustment;
    const baseValue   = weightedAvg * (1 + totalAdj);

    // ── Sanity cap: UK residential typically £50k–£5M ──────
    const cappedValue = Math.max(50000, Math.min(5000000, baseValue));

    const confidence  = this.calculateConfidence(adjustedComparables, property, remainingLeaseYears);

    // Residual standard error from actual comparable prices
    const prices = adjustedComparables.map(c => c.price);
    const residualSE = prices.length >= 2
      ? Math.sqrt(prices.reduce((s, p) => s + Math.pow(p - cappedValue, 2), 0) / prices.length)
      : cappedValue * 0.15;

    const bandPct     = (100 - confidence) / 200;
    const lowEstimate  = Math.round(cappedValue * (1 - bandPct * 1.1));
    const highEstimate = Math.round(cappedValue * (1 + bandPct));

    // Reliability rating
    const reliabilityRating = confidence >= 80 ? 'high' : confidence >= 60 ? 'medium' : confidence >= 40 ? 'low' : 'very_low';

    return {
      estimatedValue:    Math.round(cappedValue),
      confidence,
      lowEstimate,
      highEstimate,
      comparables:       adjustedComparables.slice(0, 10),
      methodology:       'hedonic_regression_hpi_adjusted',
      dataPoints:        adjustedComparables.length,
      lastUpdated:       new Date(),
      pricePerSqft:      property.squareFootage ? Math.round(baseValue / property.squareFootage) : undefined,
      annualPriceChange: hpiTrend?.annualChange,
      marketTrend,
      leaseAdjusted:     leaseAdjustment !== 0,
      leaseAdjustmentPct: leaseAdjustment !== 0 ? Math.round(leaseAdjustment * 1000) / 10 : undefined,
      remainingLeaseYears,
      reliabilityRating,
      residualSE: Math.round(residualSE),
      modelVersion: '2.4.0',
    };
  }

  async getMarketTrend(postcode: string): Promise<MarketTrend | null> {
    const cacheKey = `valuation:trend:${postcode}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const comparables = await this.getUKComparables({ postcode, months: 36, limit: 750 });
      if (comparables.length < 10) return null;

      const isIn = (c: ComparableSale, lo: number, hi: number) => {
        const m = this.monthsSince(c.date);
        return m >= lo && m < hi;
      };
      const median = (prices: number[]) => {
        if (prices.length === 0) return 0;
        const s = [...prices].sort((a, b) => a - b);
        const n = s.length;
        return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
      };

      // Robust: median of the latest 3 months vs the prior 3 months
      const latestPrices = comparables.filter(c => isIn(c, 0, 3)).map(c => c.price);
      const prevPrices   = comparables.filter(c => isIn(c, 3, 6)).map(c => c.price);
      if (latestPrices.length < 3 || prevPrices.length < 3) return null;

      const latestAvg = median(latestPrices);
      const prevAvg   = median(prevPrices);
      if (prevAvg <= 0) return null;

      const monthlyChange = ((latestAvg - prevAvg) / prevAvg) * 100;

      // Annual: same month window a year ago; annualize from monthly if unavailable
      const yearAgoPrices = comparables.filter(c => isIn(c, 12, 15)).map(c => c.price);
      let annualChange: number;
      if (yearAgoPrices.length >= 3) {
        const yearAgoAvg = median(yearAgoPrices);
        annualChange = yearAgoAvg > 0 ? ((latestAvg - yearAgoAvg) / yearAgoAvg) * 100 : 0;
      } else {
        annualChange = monthlyChange !== 0 ? (Math.pow(1 + monthlyChange / 100, 12) - 1) * 100 : 0;
      }

      const transactionsLast12Months = await this.pricePaidService.getRecentTransactionCount({ postcode, months: 12 });

      const trend: MarketTrend = {
        area:                    postcode,
        averagePrice:            Math.round(latestAvg),
        monthlyChange:           Math.round(monthlyChange * 10) / 10,
        annualChange:            Math.round(annualChange * 10) / 10,
        transactionsLast12Months,
        trend:                   annualChange > 2 ? 'rising' : annualChange < -2 ? 'falling' : 'stable',
      };

      await this.redis.set(cacheKey, JSON.stringify(trend), 'EX', 86400);
      return trend;
    } catch (error) {
      this.logger.error(`Market trend calculation failed: ${(error as Error).message}`);
      return null;
    }
  }

  private removeOutliersIQR(comparables: ComparableSale[]): ComparableSale[] {
    if (comparables.length < 4) return comparables;
    const sorted = [...comparables].sort((a, b) => a.price - b.price);
    const q1     = sorted[Math.floor(sorted.length * 0.25)].price;
    const q3     = sorted[Math.floor(sorted.length * 0.75)].price;
    const iqr    = q3 - q1;
    const lower  = q1 - 1.5 * iqr;
    const upper  = q3 + 1.5 * iqr;
    const filtered = comparables.filter(c => c.price >= lower && c.price <= upper);
    return filtered.length >= 3 ? filtered : comparables.slice(0, 3);
  }

  private leaseAdjustmentValidated(leaseEnd: string): number {
    const remainingYears = (new Date(leaseEnd).getTime() - Date.now()) / (365.25 * 24 * 60 * 60 * 1000);
    if (remainingYears <= 0)    return -0.95;
    if (remainingYears >= 125)  return 0;
    if (remainingYears >= 80)   return -((125 - remainingYears) / 125) * 0.05;
    if (remainingYears >= 60)   return -0.05 - ((80 - remainingYears) / 20) * 0.30;
    if (remainingYears >= 40)   return -0.35 - ((60 - remainingYears) / 20) * 0.35;
    return -0.70 - ((40 - Math.max(0, remainingYears)) / 40) * 0.25;
  }

  private calculateConfidence(
    comparables: ComparableSale[],
    property: { propertyType: string; bedrooms: number; uprn?: string },
    remainingLeaseYears?: number,
  ): number {
    let score = 0;
    score += Math.min(30, (comparables.length / 20) * 30);
    const recentCount = comparables.filter(c => this.monthsSince(c.date) <= 6).length;
    score += Math.min(25, (recentCount / Math.max(1, comparables.length)) * 25);
    const similar = comparables.filter(c =>
      c.propertyType === property.propertyType &&
      Math.abs((c.bedrooms || 0) - property.bedrooms) <= 1,
    ).length;
    score += Math.min(25, (similar / Math.max(1, comparables.length)) * 25);
    const prices = comparables.map(c => c.price);
    if (prices.length >= 2) {
      const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
      if (mean > 0) {
        const cv = Math.sqrt(prices.reduce((s, p) => s + (p - mean) ** 2, 0) / prices.length) / mean;
        if (cv < 0.10)      score += 10;
        else if (cv < 0.15) score += 7;
        else if (cv < 0.25) score += 4;
        else if (cv < 0.50) score += 2;
      }
    }
    if (property.uprn) {
      if (remainingLeaseYears !== undefined && remainingLeaseYears > 90)     score += 10;
      else if (remainingLeaseYears !== undefined && remainingLeaseYears > 20) score += 5;
      else if (remainingLeaseYears !== undefined)                             score += 2;
    }
    return Math.min(100, Math.round(score));
  }

  private sizeAdjustment(sqft: number, comparables: ComparableSale[]): number {
    const withSize = comparables.filter(c => c.sqft && c.sqft > 0);
    const avgSqft  = withSize.length > 0
      ? withSize.reduce((s, c) => s + c.sqft!, 0) / withSize.length
      : 1000;
    return Math.max(-0.20, Math.min(0.20, (sqft - avgSqft) / avgSqft * 0.30));
  }

  private bedroomAdjustment(bedrooms: number, comparables: ComparableSale[]): number {
    const withBeds = comparables.filter(c => c.bedrooms > 0);
    if (withBeds.length === 0) return 0;
    const avgBeds = withBeds.reduce((s, c) => s + c.bedrooms, 0) / withBeds.length;
    return Math.max(-0.15, Math.min(0.15, (bedrooms - avgBeds) * 0.03));
  }

  private featureAdjustment(features: string[]): number {
    const premium = ['parking', 'garage', 'garden', 'ensuite', 'fireplace', 'bay_window', 'conservatory'];
    const count   = features.filter(f => premium.includes(f.toLowerCase().replace(/\s+/g, '_'))).length;
    return Math.min(0.10, count * 0.015);
  }

  private mapPropertyType(type: string): string {
    const mapping: Record<string, string> = { F: 'flat', T: 'house', S: 'semi-detached', D: 'detached' };
    return mapping[type] || 'house';
  }

  private formatDate(raw: string | Date): string {
    const d = raw instanceof Date ? raw : new Date(raw);
    if (isNaN(d.getTime())) return String(raw).slice(0, 10);
    return d.toISOString().slice(0, 10);
  }

  private monthsSince(dateStr: string): number {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 0;
    return (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24 * 30);
  }

  private getDateMonthsAgo(months: number): string {
    const d = new Date();
    d.setMonth(d.getMonth() - months);
    return d.toISOString().split('T')[0];
  }
}
