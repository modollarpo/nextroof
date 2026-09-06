import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Hpi } from './hpi.entity';

// Canonical HMLR UKHPI property types (values stored in hpi.property_type).
// Callers pass loose types (e.g. 'flat', 'house', 'semi-detached') — normalise
// them before querying so the monthly HPI data is actually used.
const CANONICAL_TYPES: Record<string, string> = {
  all: 'All',
  flat: 'Flat',
  apartment: 'Flat',
  maisonette: 'Flat',
  f: 'Flat',
  'semi-detached': 'Semi-Detached',
  semi: 'Semi-Detached',
  s: 'Semi-Detached',
  detached: 'Detached',
  d: 'Detached',
  terraced: 'Terraced',
  house: 'Terraced',
  t: 'Terraced',
};

@Injectable()
export class HpiService {
  private readonly logger = new Logger(HpiService.name);

  constructor(
    @InjectRepository(Hpi) private readonly hpiRepository: Repository<Hpi>,
  ) {}

  private normalizeType(propertyType?: string): string | null {
    if (!propertyType) return null;
    return CANONICAL_TYPES[String(propertyType).toLowerCase().trim()] ?? null;
  }

  // UKHPI is published at country/region/local-authority level — never at
  // postcode level. Query the requested area first, then fall back to the
  // England national series so AVM/kiki always get a real trend.
  private async resolveRows(
    postcode: string,
    propertyType?: string,
    order: 'ASC' | 'DESC' = 'DESC',
    take = 12,
  ): Promise<Hpi[]> {
    const type = this.normalizeType(propertyType);
    const build = (regionConds: (qb: import('typeorm').SelectQueryBuilder<Hpi>) => void) => {
      const qb = this.hpiRepository.createQueryBuilder('hpi');
      if (type) qb.andWhere('hpi.property_type = :propType', { propType: type });
      regionConds(qb);
      return qb.orderBy('hpi.date', order).take(take).getMany();
    };

    if (postcode) {
      const rows = await build((qb) => qb.andWhere('hpi.region LIKE :pc', { pc: `%${postcode}%` }));
      if (rows.length > 0) return rows;
    }

    return build((qb) => qb.andWhere('hpi.region = :nation', { nation: 'England' }));
  }

  async getTrendByPostcode(postcode: string, propertyType?: string): Promise<{
    averagePrice: number;
    monthlyChange: number;
    annualChange: number;
    indexValue: number;
    percentageChangeYear: number;
  } | null> {
    try {
      const rows = await this.resolveRows(postcode, propertyType, 'DESC', 12);
      if (rows.length < 3) return null;

      const prices = rows.map(r => r.average_price).filter((p: number) => p > 0);
      if (prices.length < 3) return null;

      const latestAvg = prices.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, prices.length);
      const prevAvg = prices.slice(3).reduce((a, b) => a + b, 0) / Math.max(1, prices.length - 3);
      const yearAgoIdx = Math.max(0, prices.length - 13);
      const yearAgoAvg = prices.slice(yearAgoIdx, yearAgoIdx + 13).reduce((a, b) => a + b, 0) / Math.max(1, 13);

      const monthlyChange = ((latestAvg - prevAvg) / prevAvg) * 100;
      const annualChange = ((latestAvg - yearAgoAvg) / yearAgoAvg) * 100;

      const latestIndex = rows[0]?.index_value;
      const latestPctChange = rows[0]?.percentage_change_year;

      return {
        averagePrice: Math.round(latestAvg),
        monthlyChange: Math.round(monthlyChange * 10) / 10,
        annualChange: Math.round(annualChange * 10) / 10,
        indexValue: latestIndex ? Math.round(latestIndex) : null,
        percentageChangeYear: latestPctChange ? Math.round(latestPctChange * 100) / 100 : null,
      };
    } catch (error) {
      this.logger.error(`HPI trend lookup failed for postcode ${postcode}: ${error.message}`);
      return null;
    }
  }

  async getHistoricalTrend(postcode: string, propertyType?: string): Promise<{
    date: string;
    averagePrice: number;
    indexValue: number;
    percentageChangeYear: number;
  }[]> {
    try {
      const rows = await this.resolveRows(postcode, propertyType, 'ASC', 60);
      return rows.map(r => ({
        date: r.date instanceof Date ? r.date.toISOString().substring(0, 10) : String(r.date),
        averagePrice: r.average_price ?? 0,
        indexValue: r.index_value ? Number(r.index_value) : 0,
        percentageChangeYear: r.percentage_change_year ? Number(r.percentage_change_year) : 0,
      }));
    } catch (error) {
      this.logger.error(`HPI historical trend failed for postcode ${postcode}: ${error.message}`);
      return [];
    }
  }

  async getCurrentIndex(postcode: string, propertyType?: string): Promise<{
    date: string;
    averagePrice: number;
    indexValue: number;
    percentageChangeYear: number;
    monthlyChange: number;
    region: string;
  } | null> {
    try {
      const rows = await this.resolveRows(postcode, propertyType, 'DESC', 1);
      const row = rows[0];
      if (!row) return null;

      return {
        date: row.date instanceof Date ? row.date.toISOString().substring(0, 10) : String(row.date),
        averagePrice: row.average_price ? Number(row.average_price) : null,
        indexValue: row.index_value ? Number(row.index_value) : null,
        percentageChangeYear: row.percentage_change_year ? Number(row.percentage_change_year) : null,
        monthlyChange: row.percentage_change_month ? Number(row.percentage_change_month) : null,
        region: row.region,
      };
    } catch (error) {
      this.logger.error(`HPI current index failed for postcode ${postcode}: ${error.message}`);
      return null;
    }
  }

  // Explicit region/type lookup (used by market intelligence panel where we
  // want the England national snapshot regardless of the requested postcode).
  async getAreaIndex(region: string, propertyType: string): Promise<{
    date: string;
    averagePrice: number;
    indexValue: number;
    percentageChangeYear: number;
    monthlyChange: number;
  } | null> {
    try {
      const type = this.normalizeType(propertyType) ?? propertyType;
      const row = await this.hpiRepository
        .createQueryBuilder('hpi')
        .where('hpi.region = :region', { region })
        .andWhere('hpi.property_type = :type', { type })
        .orderBy('hpi.date', 'DESC')
        .getOne();

      if (!row) return null;

      return {
        date: row.date instanceof Date ? row.date.toISOString().substring(0, 10) : String(row.date),
        averagePrice: row.average_price ? Number(row.average_price) : null,
        indexValue: row.index_value ? Number(row.index_value) : null,
        percentageChangeYear: row.percentage_change_year ? Number(row.percentage_change_year) : null,
        monthlyChange: row.percentage_change_month ? Number(row.percentage_change_month) : null,
      };
    } catch (error) {
      this.logger.error(`HPI area index failed for ${region}/${propertyType}: ${error.message}`);
      return null;
    }
  }
}