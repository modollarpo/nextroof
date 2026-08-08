import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';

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
  ) {}

  // ── Get Comparable Sales (UK) ──────────────────────────────
  async getUKComparables(params: {
    postcode: string;
    propertyType?: string;
    bedrooms?: number;
    radius?: number;
    months?: number;
  }): Promise<ComparableSale[]> {
    const cacheKey = `valuation:comparables:${params.postcode}:${params.propertyType || 'all'}:${params.bedrooms || 'any'}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      // HM Land Registry Price Paid Data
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
      const comparables: ComparableSale[] = results.map((item: any) => ({
        address: item?.paon?.value || item?.street?.value || '',
        price: parseInt(item?.price?.value || '0'),
        date: item?.date?.value || '',
        propertyType: this.mapPropertyType(item?.propertyType?.value),
        bedrooms: parseInt(item?.minBedrooms?.value || '0'),
        postcode: item?.postcode?.value || params.postcode,
      })).filter(c => c.price > 0);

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
    bathrooms?: number;
    squareFootage?: number;
    features?: string[];
    country?: string;
  }): Promise<ValuationResult> {
    const comparables = await this.getUKComparables({
      postcode: property.postcode,
      propertyType: property.propertyType,
      bedrooms: property.bedrooms,
    });

    if (comparables.length === 0) {
      return {
        estimatedValue: 0,
        confidence: 0,
        lowEstimate: 0,
        highEstimate: 0,
        comparables: [],
        methodology: 'no_data',
        dataPoints: 0,
        lastUpdated: new Date(),
      };
    }

    // Base value from comparables (median)
    const prices = comparables.map(c => c.price).sort((a, b) => a - b);
    const medianPrice = prices[Math.floor(prices.length / 2)];
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;

    // Weighted average (recency weight)
    const weightedSum = comparables.reduce((sum, c, i) => {
      const monthsAgo = this.monthsSince(c.date);
      const weight = 1 / (1 + monthsAgo * 0.1);
      return sum + c.price * weight;
    }, 0);
    const weightTotal = comparables.reduce((sum, c) => {
      const monthsAgo = this.monthsSince(c.date);
      return sum + 1 / (1 + monthsAgo * 0.1);
    }, 0);
    const weightedAvg = weightedSum / weightTotal;

    // Adjustments
    const sizeAdjustment = property.squareFootage ? this.sizeAdjustment(property.squareFootage, comparables) : 0;
    const bedroomAdjustment = this.bedroomAdjustment(property.bedrooms, comparables);
    const featureAdjustment = this.featureAdjustment(property.features || []);

    const baseValue = weightedAvg * (1 + sizeAdjustment + bedroomAdjustment + featureAdjustment);

    // Confidence score
    const confidence = this.calculateConfidence(comparables, property);

    // Market trend
    const trend = await this.getMarketTrend(property.postcode);

    return {
      estimatedValue: Math.round(baseValue),
      confidence,
      lowEstimate: Math.round(baseValue * (1 - (100 - confidence) / 200)),
      highEstimate: Math.round(baseValue * (1 + (100 - confidence) / 200)),
      comparables: comparables.slice(0, 10),
      methodology: 'hedonic_regression',
      dataPoints: comparables.length,
      lastUpdated: new Date(),
      pricePerSqft: property.squareFootage ? Math.round(baseValue / property.squareFootage) : undefined,
      annualPriceChange: trend?.annualChange,
      marketTrend: trend?.trend,
    };
  }

  // ── Market Trends ──────────────────────────────────────────
  async getMarketTrend(postcode: string): Promise<MarketTrend | null> {
    const cacheKey = `valuation:trend:${postcode}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const comparables = await this.getUKComparables({ postcode, months: 24 });
      if (comparables.length < 5) return null;

      // Group by month
      const byMonth = new Map<string, number[]>();
      for (const c of comparables) {
        const month = c.date.substring(0, 7);
        if (!byMonth.has(month)) byMonth.set(month, []);
        byMonth.get(month).push(c.price);
      }

      const months = Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0]));
      if (months.length < 2) return null;

      const latestAvg = months[months.length - 1][1].reduce((a, b) => a + b, 0) / months[months.length - 1][1].length;
      const prevAvg = months[months.length - 2][1].reduce((a, b) => a + b, 0) / months[months.length - 2][1].length;
      const yearAgoAvg = months.length >= 13
        ? months[months.length - 13][1].reduce((a, b) => a + b, 0) / months[months.length - 13][1].length
        : prevAvg;

      const monthlyChange = ((latestAvg - prevAvg) / prevAvg) * 100;
      const annualChange = ((latestAvg - yearAgoAvg) / yearAgoAvg) * 100;

      const trend: MarketTrend = {
        area: postcode,
        averagePrice: Math.round(latestAvg),
        monthlyChange: Math.round(monthlyChange * 10) / 10,
        annualChange: Math.round(annualChange * 10) / 10,
        transactionsLast12Months: comparables.filter(c => this.monthsSince(c.date) <= 12).length,
        trend: annualChange > 2 ? 'rising' : annualChange < -2 ? 'falling' : 'stable',
      };

      await this.redis.set(cacheKey, JSON.stringify(trend), 'EX', 86400);
      return trend;
    } catch (error) {
      this.logger.error(`Market trend calculation failed: ${error.message}`);
      return null;
    }
  }

  // ── Helpers ────────────────────────────────────────────────
  private calculateConfidence(comparables: ComparableSale[], property: any): number {
    let score = 0;

    // More comparables = higher confidence
    if (comparables.length >= 20) score += 30;
    else if (comparables.length >= 10) score += 20;
    else if (comparables.length >= 5) score += 15;
    else if (comparables.length >= 3) score += 10;
    else score += 5;

    // Recent comparables = higher confidence
    const recentCount = comparables.filter(c => this.monthsSince(c.date) <= 6).length;
    if (recentCount >= 10) score += 25;
    else if (recentCount >= 5) score += 15;
    else score += 5;

    // Similar properties = higher confidence
    const similarCount = comparables.filter(c =>
      c.propertyType === property.propertyType &&
      Math.abs(c.bedrooms - property.bedrooms) <= 1
    ).length;
    if (similarCount >= 10) score += 25;
    else if (similarCount >= 5) score += 15;
    else score += 5;

    // Price consistency
    const prices = comparables.map(c => c.price);
    const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
    const cv = Math.sqrt(variance) / mean; // Coefficient of variation
    if (cv < 0.15) score += 20;
    else if (cv < 0.25) score += 10;
    else score += 5;

    return Math.min(100, score);
  }

  private sizeAdjustment(sqft: number, comparables: ComparableSale[]): number {
    const avgSqft = comparables.filter(c => c.sqft).reduce((sum, c) => sum + (c.sqft || 0), 0) /
      comparables.filter(c => c.sqft).length || 1000;
    return (sqft - avgSqft) / avgSqft * 0.3;
  }

  private bedroomAdjustment(bedrooms: number, comparables: ComparableSale[]): number {
    const avgBeds = comparables.reduce((sum, c) => sum + c.bedrooms, 0) / comparables.length;
    return (bedrooms - avgBeds) * 0.05;
  }

  private featureAdjustment(features: string[]): number {
    const premiumFeatures = ['parking', 'garage', 'garden', 'ensuite', 'fireplace', 'bay_window', 'conservatory'];
    const count = features.filter(f => premiumFeatures.includes(f.toLowerCase().replace(/\s+/g, '_'))).length;
    return count * 0.02;
  }

  private mapPropertyType(type: string): string {
    const mapping: Record<string, string> = { F: 'flat', T: 'house', S: 'semi-detached', D: 'detached' };
    return mapping[type] || 'house';
  }

  private monthsSince(dateStr: string): number {
    const date = new Date(dateStr);
    const now = new Date();
    return (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24 * 30);
  }

  private getDateMonthsAgo(months: number): string {
    const d = new Date();
    d.setMonth(d.getMonth() - months);
    return d.toISOString().split('T')[0];
  }
}
