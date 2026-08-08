import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { randomBytes } from 'crypto';

@Injectable()
export class InvestorService {
  private readonly logger = new Logger(InvestorService.name);

  constructor(
    @InjectRedis()       private redis:      Redis,
    @InjectDataSource()  private dataSource: DataSource,
    private kafka: KafkaProducerService,
  ) {}

  // ── Save ROI analysis for a property ─────────────────────
  async saveRoiAnalysis(userId: string, agencyId: string, params: {
    propertyId?:   string;
    address?:      string;
    purchasePrice: number;
    monthlyRent:   number;
    annualCosts?:  number;
    mortgageRate?: number;
    ltvPct?:       number;
    holdingYears?: number;
    capitalGrowth?: number;
    currency?:     string;
    result?:       any;
  }): Promise<any> {
    const id  = randomBytes(8).toString('hex');
    const key = `investor:roi:${userId}:${id}`;
    const record = {
      id, userId, agencyId,
      ...params,
      savedAt: new Date().toISOString(),
    };
    await this.redis.setex(key, 365 * 86400, JSON.stringify(record));
    await this.redis.zadd(`investor:roi:list:${userId}`, Date.now(), id);

    return record;
  }

  // ── List saved ROI analyses ───────────────────────────────
  async listSavedAnalyses(userId: string, limit = 20): Promise<any[]> {
    const ids  = await this.redis.zrevrange(`investor:roi:list:${userId}`, 0, limit - 1);
    const recs = await Promise.all(
      ids.map(async id => {
        const raw = await this.redis.get(`investor:roi:${userId}:${id}`);
        return raw ? JSON.parse(raw) : null;
      }),
    );
    return recs.filter(Boolean);
  }

  // ── Delete saved analysis ─────────────────────────────────
  async deleteAnalysis(userId: string, id: string): Promise<void> {
    await this.redis.del(`investor:roi:${userId}:${id}`);
    await this.redis.zrem(`investor:roi:list:${userId}`, id);
  }

  // ── Market heat map data ──────────────────────────────────
  async getHeatMapData(params: {
    regionCode?: string;
    metric: 'yield' | 'price_growth' | 'rental_demand' | 'vacancy_rate';
    bounds?: { north: number; south: number; east: number; west: number };
  }): Promise<any[]> {
    const cacheKey = `investor:heatmap:${params.regionCode ?? 'GB'}:${params.metric}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    // Pull aggregated property data for heat map
    const rows = await this.dataSource.query(
      `SELECT
         ROUND(lat::numeric, 2) AS lat_bucket,
         ROUND(lng::numeric, 2) AS lng_bucket,
         COUNT(*)               AS property_count,
         AVG(CASE WHEN "rentAmount" > 0 AND price > 0
               THEN ("rentAmount" * 12 / price * 100) END)  AS avg_yield,
         AVG(price)             AS avg_price,
         AVG("rentAmount")      AS avg_rent
       FROM properties.properties
       WHERE status IN ('available','let')
         AND lat IS NOT NULL AND lng IS NOT NULL
         ${params.regionCode ? `AND country = '${params.regionCode.substring(0,2)}'` : ''}
         ${params.bounds ? `AND lat BETWEEN ${params.bounds.south} AND ${params.bounds.north}
              AND lng BETWEEN ${params.bounds.west} AND ${params.bounds.east}` : ''}
       GROUP BY lat_bucket, lng_bucket
       HAVING COUNT(*) >= 3
       ORDER BY property_count DESC
       LIMIT 500`,
      [],
    ).catch(() => []);

    const result = rows.map((r: any) => ({
      lat:   parseFloat(r.lat_bucket),
      lng:   parseFloat(r.lng_bucket),
      value: params.metric === 'yield'
        ? parseFloat(r.avg_yield ?? '0')
        : parseFloat(r.avg_price ?? '0'),
      count: parseInt(r.property_count),
    }));

    await this.redis.setex(cacheKey, 3600, JSON.stringify(result));
    return result;
  }

  // ── Rental yield index by city ────────────────────────────
  async getRentalYieldIndex(regionCode = 'GB'): Promise<any[]> {
    const cacheKey = `investor:yield_index:${regionCode}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const rows = await this.dataSource.query(
      `SELECT
         city,
         COUNT(*)          AS listings,
         AVG("rentAmount") AS avg_rent,
         AVG(price)        AS avg_price,
         AVG(CASE WHEN "rentAmount" > 0 AND price > 0
               THEN ("rentAmount" * 12 / price * 100) END) AS gross_yield
       FROM properties.properties
       WHERE status IN ('available','let')
         AND city IS NOT NULL
         AND "rentAmount" > 0
         AND price > 0
       GROUP BY city
       HAVING COUNT(*) >= 5
       ORDER BY gross_yield DESC NULLS LAST
       LIMIT 30`,
      [],
    ).catch(() => []);

    const result = rows.map((r: any) => ({
      city:       r.city,
      listings:   parseInt(r.listings),
      avgRent:    Math.round(parseFloat(r.avg_rent ?? '0')),
      avgPrice:   Math.round(parseFloat(r.avg_price ?? '0')),
      grossYield: parseFloat(parseFloat(r.gross_yield ?? '0').toFixed(2)),
    })).filter((r: any) => r.grossYield > 0);

    await this.redis.setex(cacheKey, 7200, JSON.stringify(result));
    return result;
  }

  // ── Portfolio summary ─────────────────────────────────────
  async getPortfolioSummary(userId: string): Promise<any> {
    const analyses = await this.listSavedAnalyses(userId);
    if (!analyses.length) return { count: 0, totalInvested: 0, avgYield: 0, analyses: [] };

    const totalInvested = analyses.reduce((s, a) => s + (a.purchasePrice ?? 0), 0);
    const avgYield = analyses.reduce((s, a) => s + (a.result?.grossYield ?? 0), 0) / analyses.length;
    const bestYield = analyses.reduce((best, a) =>
      (a.result?.grossYield ?? 0) > (best.result?.grossYield ?? 0) ? a : best, analyses[0]);
    const totalProjectedProfit = analyses.reduce((s, a) => s + (a.result?.totalProfit ?? 0), 0);

    return {
      count:                analyses.length,
      totalInvested:        Math.round(totalInvested),
      avgGrossYield:        parseFloat(avgYield.toFixed(2)),
      totalProjectedProfit: Math.round(totalProjectedProfit),
      bestYieldProperty:    bestYield?.address ?? bestYield?.propertyId ?? null,
      currency:             analyses[0]?.currency ?? 'GBP',
      analyses,
    };
  }
}
