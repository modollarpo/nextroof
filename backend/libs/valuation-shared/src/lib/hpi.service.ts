import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { Hpi } from './hpi.entity';

@Injectable()
export class HpiService {
  private readonly logger = new Logger(HpiService.name);

  constructor(
    @InjectRepository(Hpi) private readonly hpiRepository: Repository<Hpi>,
  ) {}

  async getTrendByPostcode(postcode: string, propertyType?: string): Promise<{
    averagePrice: number;
    monthlyChange: number;
    annualChange: number;
    indexValue: number;
    percentageChangeYear: number;
  } | null> {
    try {
      const query = this.hpiRepository
        .createQueryBuilder('hpi')
        .where('hpi.region LIKE :postcode', { postcode: `%${postcode}%` })
        .andWhere('hpi.property_type = :propertyType', { propertyType })
        .orderBy('hpi.date', 'DESC')
        .take(12);

      const rows = await query.getMany();

      if (rows.length < 3) return null;

      // Calculate trends from the last 12 months
      const prices = rows.map(r => r.average_price).filter((p: number) => p > 0);
      if (prices.length < 3) return null;

      const latestAvg = prices.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, prices.length);
      const prevAvg = prices.slice(3).reduce((a, b) => a + b, 0) / Math.max(1, prices.length - 3);
      const yearAgoIdx = Math.max(0, prices.length - 13);
      const yearAgoAvg = prices.slice(yearAgoIdx, yearAgoIdx + 13).reduce((a, b) => a + b, 0) / Math.max(1, 13);

      const monthlyChange = ((latestAvg - prevAvg) / prevAvg) * 100;
      const annualChange = ((latestAvg - yearAgoAvg) / yearAgoAvg) * 100;

      // Get the most recent index value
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
      const query = this.hpiRepository
        .createQueryBuilder('hpi')
        .where('hpi.region LIKE :postcode', { postcode: `%${postcode}%` })
        .orderBy('hpi.date', 'ASC')
        .take(60);

      if (propertyType) {
        query.andWhere('hpi.property_type = :propertyType', { propertyType });
      }

      const rows = await query.getMany();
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
  } | null> {
    try {
      const row = await this.hpiRepository
        .createQueryBuilder('hpi')
        .where('hpi.region LIKE :postcode', { postcode: `%${postcode}%` })
        .andWhere('hpi.property_type = :propertyType', { propertyType })
        .orderBy('hpi.date', 'DESC')
        .take(1)
        .getRawOne();

      if (!row) return null;

      return {
        date: row.date,
        averagePrice: row.average_price ? Number(row.average_price) : null,
        indexValue: row.index_value ? Number(row.index_value) : null,
        percentageChangeYear: row.percentage_change_year ? Number(row.percentage_change_year) : null,
      };
    } catch (error) {
      this.logger.error(`HPI current index failed for postcode ${postcode}: ${error.message}`);
      return null;
    }
  }
}