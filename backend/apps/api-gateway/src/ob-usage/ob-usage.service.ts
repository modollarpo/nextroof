import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { ObUsageLog, ObUsageProduct } from './ob-usage.entity';

export interface ObUsageEntry {
  userId?: string;
  agencyId?: string;
  tenancyId?: string;
  provider: string;
  product: ObUsageProduct;
  reference?: string;
  currency?: string;
  costApplied?: number;
  priceApplied?: number;
  metadata?: any;
}

export interface UsageSummaryRow {
  product: string;
  count: number;
  revenue: number;
  cogs: number;
  margin: number;
  reference?: string;
}

@Injectable()
export class ObUsageService {
  private readonly logger = new Logger(ObUsageService.name);

  constructor(
    @InjectRepository(ObUsageLog) private readonly repo: Repository<ObUsageLog>,
  ) {}

  /** Best-effort metering — never throws or blocks the calling flow. */
  async log(entry: ObUsageEntry): Promise<void> {
    try {
      await this.repo.save({
        userId:         entry.userId      ?? null,
        agencyId:       entry.agencyId    ?? null,
        tenancyId:      entry.tenancyId   ?? null,
        provider:       entry.provider,
        product:        entry.product,
        reference:      entry.reference   ?? null,
        currency:       entry.currency    ?? 'GBP',
        costApplied:    entry.costApplied ?? null,
        priceApplied:   entry.priceApplied ?? null,
        metadata:       entry.metadata    ?? {},
      } as any);
    } catch (err: any) {
      this.logger.error(`ObUsage log failed: ${err?.message}`);
    }
  }

  async summarize(agencyId?: string, filters: { from?: Date; to?: Date; userId?: string } = {}): Promise<{
    agencyId: string | null;
    period: { from: string; to: string };
    total: { count: number; revenue: number; cogs: number; margin: number };
    byProduct: UsageSummaryRow[];
    recent: ObUsageLog[];
  }> {
    const where: any = {};
    if (agencyId) where.agencyId = agencyId;
    if (filters.userId) where.userId = filters.userId;
    if (filters.from || filters.to) {
      where.createdAt = Between(filters.from ?? new Date(0), filters.to ?? new Date());
    }

    const rows = await this.repo.find({ where, order: { createdAt: 'DESC' }, take: 5000 });

    const byProductMap = new Map<string, UsageSummaryRow>();
    for (const r of rows) {
      const product = r.product;
      const cur = byProductMap.get(product) ?? { product, count: 0, revenue: 0, cogs: 0, margin: 0 };
      cur.count += 1;
      cur.revenue += Number(r.priceApplied ?? 0);
      cur.cogs += Number(r.costApplied ?? 0);
      cur.margin = Math.round((cur.revenue - cur.cogs) * 100) / 100;
      byProductMap.set(product, cur);
    }

    const byProduct = Array.from(byProductMap.values()).sort((a, b) => b.revenue - a.revenue);
    const total = {
      count: rows.length,
      revenue: Math.round(byProduct.reduce((s, p) => s + p.revenue, 0) * 100) / 100,
      cogs: Math.round(byProduct.reduce((s, p) => s + p.cogs, 0) * 100) / 100,
      margin: 0,
    };
    total.margin = Math.round((total.revenue - total.cogs) * 100) / 100;

    return {
      agencyId: agencyId ?? null,
      period: {
        from: (filters.from ?? new Date(0)).toISOString(),
        to: (filters.to ?? new Date()).toISOString(),
      },
      total,
      byProduct,
      recent: rows.slice(0, 50),
    };
  }
}