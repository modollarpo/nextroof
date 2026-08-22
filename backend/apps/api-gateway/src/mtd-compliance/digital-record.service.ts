import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DigitalRecord } from './mtd-compliance.entity';

export interface RecordSummary {
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  incomeCount: number;
  expenseCount: number;
  recordCount: number;
}

const VALID_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const VALID_TAX_YEARS = ['2022-23', '2023-24', '2024-25', '2025-26', '2026-27'];

@Injectable()
export class DigitalRecordService {
  private readonly logger = new Logger(DigitalRecordService.name);

  constructor(
    @InjectRepository(DigitalRecord) private records: Repository<DigitalRecord>,
    @InjectRedis() private redis: Redis,
  ) {}

  async create(dto: {
    agencyId: string;
    userId: string;
    recordType: 'income' | 'expense';
    taxYear: string;
    quarter: string;
    transactionDate: string;
    amount: number;
    description: string;
    category?: string;
    supplier?: string;
    reference?: string;
    propertyId?: string;
    businessId?: string;
    currency?: string;
    metadata?: Record<string, unknown>;
  }): Promise<DigitalRecord> {
    if (!VALID_QUARTERS.includes(dto.quarter)) throw new BadRequestException(`Invalid quarter: ${dto.quarter}`);
    if (!VALID_TAX_YEARS.includes(dto.taxYear)) throw new BadRequestException(`Invalid tax year: ${dto.taxYear}`);
    if (dto.amount <= 0) throw new BadRequestException('Amount must be positive');
    if (!dto.description?.trim()) throw new BadRequestException('Description is required');

    const record = await this.records.save({
      ...dto,
      transactionDate: new Date(dto.transactionDate),
      currency: dto.currency ?? 'GBP',
      digitalOnly: true,
    });

    await this.invalidateCache(dto.agencyId, dto.taxYear);
    this.logger.log(`Digital record created: ${record.id} (${dto.recordType} £${dto.amount})`);
    return record;
  }

  async list(
    agencyId: string,
    taxYear: string,
    filters?: {
      recordType?: string;
      quarter?: string;
      category?: string;
      propertyId?: string;
      businessId?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<{ data: DigitalRecord[]; total: number; summary: RecordSummary }> {
    const qb = this.records.createQueryBuilder('r')
      .where('r.agencyId = :agencyId', { agencyId })
      .andWhere('r.taxYear = :taxYear', { taxYear })
      .andWhere('r.excluded = false');

    if (filters?.recordType) qb.andWhere('r.recordType = :recordType', { recordType: filters.recordType });
    if (filters?.quarter) qb.andWhere('r.quarter = :quarter', { quarter: filters.quarter });
    if (filters?.category) qb.andWhere('r.category = :category', { category: filters.category });
    if (filters?.propertyId) qb.andWhere('r.propertyId = :propertyId', { propertyId: filters.propertyId });
    if (filters?.businessId) qb.andWhere('r.businessId = :businessId', { businessId: filters.businessId });
    if (filters?.from) qb.andWhere('r.transactionDate >= :from', { from: new Date(filters.from) });
    if (filters?.to) qb.andWhere('r.transactionDate <= :to', { to: new Date(filters.to) });

    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 50;
    const [data, total] = await qb.orderBy('r.transactionDate', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const summary = await this.getSummary(agencyId, taxYear, filters?.quarter);
    return { data, total, summary };
  }

  async getById(agencyId: string, recordId: string): Promise<DigitalRecord> {
    const record = await this.records.findOne({ where: { id: recordId, agencyId } });
    if (!record) throw new NotFoundException('Digital record not found');
    return record;
  }

  async update(
    agencyId: string,
    recordId: string,
    dto: Partial<Pick<DigitalRecord, 'amount' | 'description' | 'category' | 'supplier' | 'reference' | 'transactionDate' | 'metadata'>>,
  ): Promise<DigitalRecord> {
    const record = await this.getById(agencyId, recordId);
    if (dto.amount !== undefined && dto.amount <= 0) throw new BadRequestException('Amount must be positive');

    Object.assign(record, dto);
    if (dto.transactionDate) record.transactionDate = new Date(dto.transactionDate as unknown as string);

    const updated = await this.records.save(record);
    await this.invalidateCache(agencyId, record.taxYear);
    return updated;
  }

  async exclude(agencyId: string, recordId: string, reason: string): Promise<DigitalRecord> {
    const record = await this.getById(agencyId, recordId);
    record.excluded = true;
    record.excludedReason = reason;
    const updated = await this.records.save(record);
    await this.invalidateCache(agencyId, record.taxYear);
    return updated;
  }

  async include(agencyId: string, recordId: string): Promise<DigitalRecord> {
    const record = await this.getById(agencyId, recordId);
    record.excluded = false;
    record.excludedReason = null;
    const updated = await this.records.save(record);
    await this.invalidateCache(agencyId, record.taxYear);
    return updated;
  }

  async delete(agencyId: string, recordId: string): Promise<void> {
    const record = await this.getById(agencyId, recordId);
    await this.records.remove(record);
    await this.invalidateCache(agencyId, record.taxYear);
  }

  async getSummary(agencyId: string, taxYear: string, quarter?: string): Promise<RecordSummary> {
    const cacheKey = `mtd:records:summary:${agencyId}:${taxYear}:${quarter ?? 'all'}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const qb = this.records.createQueryBuilder('r')
      .select('r.recordType', 'recordType')
      .addSelect('SUM(r.amount)', 'total')
      .addSelect('COUNT(*)', 'count')
      .where('r.agencyId = :agencyId', { agencyId })
      .andWhere('r.taxYear = :taxYear', { taxYear })
      .andWhere('r.excluded = false')
      .groupBy('r.recordType');

    if (quarter) qb.andWhere('r.quarter = :quarter', { quarter });

    const rows = await qb.getRawMany();
    const income = rows.find((r: any) => r.recordType === 'income');
    const expense = rows.find((r: any) => r.recordType === 'expense');
    const totalIncome = Number(income?.total ?? 0);
    const totalExpense = Number(expense?.total ?? 0);

    const summary: RecordSummary = {
      totalIncome,
      totalExpense,
      netProfit: totalIncome - totalExpense,
      incomeCount: Number(income?.count ?? 0),
      expenseCount: Number(expense?.count ?? 0),
      recordCount: Number(income?.count ?? 0) + Number(expense?.count ?? 0),
    };

    await this.redis.setex(cacheKey, 300, JSON.stringify(summary));
    return summary;
  }

  async getCategoryBreakdown(agencyId: string, taxYear: string, quarter?: string): Promise<{ category: string; total: number; count: number }[]> {
    const qb = this.records.createQueryBuilder('r')
      .select('r.category', 'category')
      .addSelect('SUM(r.amount)', 'total')
      .addSelect('COUNT(*)', 'count')
      .where('r.agencyId = :agencyId', { agencyId })
      .andWhere('r.taxYear = :taxYear', { taxYear })
      .andWhere('r.excluded = false')
      .andWhere('r.category IS NOT NULL')
      .groupBy('r.category')
      .orderBy('total', 'DESC');

    if (quarter) qb.andWhere('r.quarter = :quarter', { quarter });
    return qb.getRawMany();
  }

  async getQuarterlyTotals(agencyId: string, taxYear: string): Promise<{ quarter: string; income: number; expense: number; net: number }[]> {
    const cacheKey = `mtd:records:quarterly:${agencyId}:${taxYear}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const rows = await this.records.createQueryBuilder('r')
      .select('r.quarter', 'quarter')
      .addSelect('r.recordType', 'recordType')
      .addSelect('SUM(r.amount)', 'total')
      .where('r.agencyId = :agencyId', { agencyId })
      .andWhere('r.taxYear = :taxYear', { taxYear })
      .andWhere('r.excluded = false')
      .groupBy('r.quarter')
      .addGroupBy('r.recordType')
      .getRawMany();

    const result = VALID_QUARTERS.map((q) => {
      const income = rows.find((r: any) => r.quarter === q && r.recordType === 'income');
      const expense = rows.find((r: any) => r.quarter === q && r.recordType === 'expense');
      const inc = Number(income?.total ?? 0);
      const exp = Number(expense?.total ?? 0);
      return { quarter: q, income: inc, expense: exp, net: inc - exp };
    });

    await this.redis.setex(cacheKey, 300, JSON.stringify(result));
    return result;
  }

  private async invalidateCache(agencyId: string, taxYear: string): Promise<void> {
    const patterns = [
      `mtd:records:summary:${agencyId}:${taxYear}:*`,
      `mtd:records:quarterly:${agencyId}:${taxYear}`,
    ];
    for (const pattern of patterns) {
      const keys = await this.redis.keys(pattern);
      if (keys.length) await this.redis.del(...keys);
    }
  }
}
