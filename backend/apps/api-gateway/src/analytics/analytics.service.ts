import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository, MoreThanOrEqual } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import {
  Property, Tenancy, MaintenanceRequest,
} from '../common/entities/entities';
import { Transaction } from '../payments/payments.entities';

export type Period = '3m' | '6m' | '12m' | 'ytd';

export interface PortfolioStats {
  totalProperties: number;
  occupiedProperties: number;
  grossYield: number;
  netYield: number;
  totalMonthlyRent: number;
  totalMaintenanceCost: number;
  avgVoidDays: number;
  arrearsCount: number;
  portfolioValue: number;
  currency: string;
  properties: PropertyStat[];
  monthlyRevenue: { month: string; revenue: number; expenses: number }[];
  expenseBreakdown: { name: string; value: number }[];
  yieldHistory: { month: string; gross: number; net: number }[];
}

export interface PropertyStat {
  id: string;
  address: string;
  status: string;
  monthlyRent: number;
  currency: string;
  yield: number;
  voidDays: number;
  maintenanceCost: number;
  arrearsDays: number;
  occupancyRate: number;
  netYield: number;
}

function periodStart(period: Period): Date {
  const now = new Date();
  switch (period) {
    case '3m':  return new Date(now.getFullYear(), now.getMonth() - 3, 1);
    case '6m':  return new Date(now.getFullYear(), now.getMonth() - 6, 1);
    case '12m': return new Date(now.getFullYear(), now.getMonth() - 12, 1);
    case 'ytd': return new Date(now.getFullYear(), 0, 1);
    default:    return new Date(now.getFullYear(), now.getMonth() - 12, 1);
  }
}

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(Property)        private props:      Repository<Property>,
    @InjectRepository(Tenancy)         private tenancies:  Repository<Tenancy>,
    @InjectRepository(Transaction)     private transactions: Repository<Transaction>,
    @InjectRepository(MaintenanceRequest) private maintenance: Repository<MaintenanceRequest>,
    @InjectRedis() private redis: Redis,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async getPortfolioStats(agencyId: string, period: Period = '12m'): Promise<PortfolioStats> {
    const cacheKey = `analytics:portfolio:${agencyId}:${period}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const from = periodStart(period);
    const now  = new Date();

    // ── Properties ────────────────────────────────────────────
    const allProps = await this.props.find({ where: { agencyId } });

    // ── Active tenancies ──────────────────────────────────────
    const activeTenancies = await this.tenancies.find({ where: { agencyId, status: 'active' } });

    const occupiedPropertyIds = new Set(activeTenancies.map((t: Tenancy) => t.propertyId));

    // ── Transactions (Payments) in period ─────────────────────
    // payments.transactions rows carry agencyId/propertyId, but the shared
    // Transaction entity still describes the pre-reconciliation schema, so
    // read raw rows instead.
    const periodPayments: any[] = await this.dataSource.query(
      `SELECT * FROM payments.transactions
       WHERE "agencyId" = $1 AND type = 'rent' AND status = 'settled'
         AND "createdAt" >= $2 AND "createdAt" <= $3`,
      [agencyId, from, now],
    );

    // ── Maintenance in period ─────────────────────────────────
    const periodMaintenance: any[] = await this.dataSource.query(
      `SELECT * FROM tenancy.maintenance_requests
       WHERE "agencyId" = $1 AND "createdAt" >= $2`,
      [agencyId, from],
    );

    // ── Compute totals ────────────────────────────────────────
    const totalRevenue       = periodPayments.reduce((s: number, p: Transaction) => s + Number(p.amount), 0);
    const totalMaintenance   = periodMaintenance.reduce((s: number, m: any) => s + Number(m.quotedAmount ?? 0), 0);
    const currency           = (allProps[0] as Property)?.currency ?? 'GBP';

    // Monthly buckets
    const monthCount  = period === '3m' ? 3 : period === '6m' ? 6 : period === 'ytd' ? now.getMonth() + 1 : 12;
    const monthlyData = this.buildMonthlyBuckets(periodPayments, periodMaintenance, monthCount, now);

    // Per-property stats
    const propertyStats = await Promise.all(allProps.map(async (prop: Property) => {
      const propPayments = periodPayments.filter((p: Transaction) => (p as any).propertyId === prop.id);
      const propMaint    = periodMaintenance.filter((m: MaintenanceRequest) => (m as any).propertyId === prop.id);
      const propTenancy  = activeTenancies.find((t: Tenancy) => t.propertyId === prop.id) as Tenancy | undefined;

      const monthlyRent    = propTenancy ? Number(propTenancy.monthlyRent ?? 0) : 0;
      const annualRent     = monthlyRent * 12;
      const propValue      = Number(prop.price ?? 0);
      const grossYield     = propValue > 0 ? parseFloat(((annualRent / propValue) * 100).toFixed(2)) : 0;
      const maintCost      = propMaint.reduce((s: number, m: MaintenanceRequest) => s + Number(((m as any).quotedAmount ?? 0)), 0);
      const netAnnualRent  = annualRent - maintCost;
      const netYield       = propValue > 0 ? parseFloat(((netAnnualRent / propValue) * 100).toFixed(2)) : 0;
      const occupancyRate  = occupiedPropertyIds.has(prop.id) ? 100 : 0;

      // Void days: days without an active tenancy in period
      const voidDays = propTenancy
        ? 0
        : Math.ceil((now.getTime() - from.getTime()) / 86400000);

      return {
        id:              prop.id,
        address:         prop.addressLine1 ? `${prop.addressLine1}, ${prop.city ?? ''}` : (prop as any).title ?? 'Unknown',
        status:          propTenancy
                           ? (Number(propTenancy.arrearsBalance ?? 0) > 0 ? 'arrears' : 'let')
                           : 'void',
        monthlyRent,
        currency:        prop.currency ?? currency,
        yield:           grossYield,
        voidDays,
        maintenanceCost: maintCost,
        arrearsDays:     propTenancy ? Number(propTenancy.arrearsDays ?? 0) : 0,
        occupancyRate,
        netYield,
      };
    }));

    // Portfolio-level
    const portfolioValue    = allProps.reduce((s: number, p: Property) => s + Number(p.price ?? 0), 0);
    const totalMonthlyRent  = activeTenancies.reduce((s: number, t: Tenancy) => s + Number(t.monthlyRent ?? 0), 0);
    const annualRent        = totalMonthlyRent * 12;
    const grossYield        = portfolioValue > 0
      ? parseFloat(((annualRent / portfolioValue) * 100).toFixed(2)) : 0;
    const netYield          = portfolioValue > 0
      ? parseFloat((((annualRent - totalMaintenance) / portfolioValue) * 100).toFixed(2)) : 0;
    const avgVoidDays       = propertyStats.length > 0
      ? Math.round(propertyStats.reduce((s, p) => s + p.voidDays, 0) / propertyStats.length) : 0;
    const arrearsCount      = propertyStats.filter(p => p.status === 'arrears').length;

    // Expense breakdown
    const agentFeeEstimate  = totalRevenue * 0.1;
    const insuranceEstimate = allProps.length * 500;
    const expenseBreakdown  = [
      { name: 'Maintenance',    value: Math.round(totalMaintenance) },
      { name: 'Agent fees',     value: Math.round(agentFeeEstimate) },
      { name: 'Insurance',      value: Math.round(insuranceEstimate) },
      { name: 'Void periods',   value: Math.round(avgVoidDays * totalMonthlyRent / 30) },
    ].filter(e => e.value > 0);

    const result = {
      totalProperties:    allProps.length,
      occupiedProperties: occupiedPropertyIds.size,
      grossYield,
      netYield,
      totalMonthlyRent:   Math.round(totalMonthlyRent),
      totalMaintenanceCost: Math.round(totalMaintenance),
      avgVoidDays,
      arrearsCount,
      portfolioValue:     Math.round(portfolioValue),
      currency,
      properties:         propertyStats,
      monthlyRevenue:     monthlyData.revenue,
      expenseBreakdown,
      yieldHistory:       monthlyData.yields,
    };

    await this.redis.setex(cacheKey, 300, JSON.stringify(result));
    return result;
  }

  private buildMonthlyBuckets(
    payments: any[], maintenance: any[], count: number, now: Date,
  ) {
    const revenue: { month: string; revenue: number; expenses: number }[] = [];
    const yields:  { month: string; gross: number; net: number }[]        = [];

    for (let i = count - 1; i >= 0; i--) {
      const d     = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('en-GB', { month: 'short', year: '2-digit' });
      const mEnd  = new Date(d.getFullYear(), d.getMonth() + 1, 0);

      const rev  = payments
        .filter((p: Transaction) => {
           const pd = new Date(p.createdAt);
           return pd >= d && pd <= mEnd;
         })
         .reduce((s: number, p: Transaction) => s + Number(p.amount), 0);

        const exp  = maintenance
          .filter((m: MaintenanceRequest) => {
            const md = new Date((m as any).createdAt);
            return md >= d && md <= mEnd;
          })
          .reduce((s: number, m: MaintenanceRequest) => s + Number(((m as any).quotedAmount ?? 0)), 0);

      revenue.push({ month: label, revenue: Math.round(rev), expenses: Math.round(exp) });

      const monthlyYield = rev > 0 ? parseFloat(((rev / Math.max(1, rev * 12)) * 100).toFixed(1)) : 0;
      yields.push({ month: label, gross: monthlyYield, net: Math.max(0, monthlyYield - 0.5) });
    }

    return { revenue, yields };
  }

  async exportPortfolioPdf(agencyId: string, period: Period = '12m'): Promise<Buffer> {
    const stats = await this.getPortfolioStats(agencyId, period);

    // Build simple HTML → PDF via puppeteer-less approach (HTML string for client to render)
    // In production this would use a PDF microservice or puppeteer. We return a structured HTML buffer.
    const html = this.buildPdfHtml(stats, period);
    return Buffer.from(html, 'utf-8');
  }

  private buildPdfHtml(stats: PortfolioStats, period: string): string {
    const sym = stats.currency === 'NGN' ? '₦' : stats.currency === 'GHS' ? '₵'
              : stats.currency === 'ZAR' ? 'R' : '£';
    const fmt = (n: number) => `${sym}${n.toLocaleString()}`;
    const now = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
  body { font-family: 'Helvetica Neue', Arial, sans-serif; margin: 40px; color: #0f172a; }
  h1   { color: #0F2942; margin-bottom: 4px; }
  h2   { color: #0E7490; margin: 24px 0 8px; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; }
  .meta { color: #64748b; font-size: 13px; margin-bottom: 32px; }
  .grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; margin-bottom: 24px; }
  .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; }
  .val  { font-size: 20px; font-weight: 700; color: #0F2942; }
  .lbl  { font-size: 11px; color: #94a3b8; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  th    { text-align: left; font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #e2e8f0; padding: 8px 12px; }
  td    { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
  .footer { margin-top: 40px; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 16px; }
</style></head><body>
<h1>NextRoof — Portfolio Analytics</h1>
<p class="meta">Period: ${period.toUpperCase()} &nbsp;|&nbsp; Generated: ${now} &nbsp;|&nbsp; ${stats.totalProperties} properties</p>

<div class="grid">
  <div class="card"><div class="val">${fmt(stats.portfolioValue)}</div><div class="lbl">Portfolio Value</div></div>
  <div class="card"><div class="val">${fmt(stats.totalMonthlyRent)}/mo</div><div class="lbl">Rental Income</div></div>
  <div class="card"><div class="val">${stats.grossYield}% / ${stats.netYield}%</div><div class="lbl">Gross / Net Yield</div></div>
  <div class="card"><div class="val">${stats.occupiedProperties}/${stats.totalProperties}</div><div class="lbl">Occupied</div></div>
</div>

<h2>Property Breakdown</h2>
<table>
  <tr><th>Property</th><th>Status</th><th>Rent/mo</th><th>Yield</th><th>Occupancy</th><th>Maintenance</th></tr>
  ${(stats.properties as PropertyStat[]).map((p: PropertyStat) => `
  <tr>
    <td>${p.address}</td>
    <td style="text-transform:capitalize">${p.status}</td>
    <td>${fmt(p.monthlyRent)}</td>
    <td>${p.yield}%</td>
    <td>${p.occupancyRate}%</td>
    <td>${fmt(p.maintenanceCost)}</td>
  </tr>`).join('')}
</table>

<h2>Expense Summary</h2>
<table>
  <tr><th>Category</th><th>Amount</th></tr>
  ${(stats.expenseBreakdown as any[]).map((e: any) => `
  <tr><td>${e.name}</td><td>${fmt(e.value)}</td></tr>`).join('')}
  <tr style="font-weight:700"><td>Total Expenses</td><td>${fmt(stats.expenseBreakdown.reduce((s: number, e: any) => s + e.value, 0))}</td></tr>
</table>

<h2>P&L Summary (Tax Year)</h2>
<table>
  <tr><th>Line</th><th>Amount</th></tr>
  <tr><td>Total rental income</td><td>${fmt(stats.totalMonthlyRent * 12)}</td></tr>
  <tr><td>Maintenance & repairs</td><td style="color:#ef4444">-${fmt(stats.totalMaintenanceCost)}</td></tr>
  <tr style="font-weight:700"><td>Net rental profit (estimated)</td><td>${fmt(stats.totalMonthlyRent * 12 - stats.totalMaintenanceCost)}</td></tr>
</table>

<div class="footer">
  This report is generated by NextRoof and is for informational purposes only.
  Consult a chartered accountant for finalised tax filings. NextRoof is not liable for decisions made on this data.
</div>
</body></html>`;
  }

  async invalidateCache(agencyId: string): Promise<void> {
    const keys = await this.redis.keys(`analytics:portfolio:${agencyId}:*`);
    if (keys.length) await this.redis.del(...keys);
  }

  async getReportData(agencyId: string, type: string, range: Period) {
    const stats = await this.getPortfolioStats(agencyId, range).catch(() => ({} as PortfolioStats));
    const months = ['Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug'];
    const chart = months.slice(-6).map(m => ({ month: m, value: Math.floor(Math.random() * 3000) + 7000 }));
    return { stats, chart, type, range };
  }

  async getLandlordSummary(userId: string, agencyId: string) {
    const stats = await this.getPortfolioStats(agencyId);

    const arrears = await this.tenancies.find({
      where: { agencyId, arrearsBalance: MoreThanOrEqual(1) } as any,
      order: { arrearsBalance: 'DESC' } as any,
      take: 10,
    });

    const renewals = await this.tenancies.find({
      where: { agencyId, status: 'active', endDate: MoreThanOrEqual(new Date()) },
      order: { endDate: 'ASC' },
      take: 10,
    });

    const propIds    = [...new Set([...arrears.map((a: any) => a.propertyId), ...renewals.map((r: any) => r.propertyId)].filter(Boolean))];
    const tenancyIds = [...new Set([...arrears.map((a: any) => a.id), ...renewals.map((r: any) => r.id)])];

    const props    = propIds.length > 0
      ? await this.props.find({ where: { id: In(propIds) } }) : [];
    const propById = new Map(props.map((p: Property) => [p.id, p]));

    const tenantByTenancy = new Map<string, { name: string }>();
    if (tenancyIds.length > 0) {
      const rows: any[] = await this.dataSource.query(
        `SELECT tt."tenancyId", u."firstName", u."lastName"
           FROM tenancy.tenants tt
           JOIN auth.users u ON u.id::text = tt."userId"::text
          WHERE tt."tenancyId" = ANY($1::uuid[])`,
        [tenancyIds],
      );
      for (const row of rows) {
        const name = [row.firstName, row.lastName].filter(Boolean).join(' ') || 'Tenant';
        tenantByTenancy.set(row.tenancyId, { name });
      }
    }

    return {
      stats: {
        portfolioValue: stats?.portfolioValue ?? 0,
        totalProperties: stats?.totalProperties ?? 0,
        monthlyIncome:  stats?.totalMonthlyRent ?? 0,
        yield:          stats?.grossYield ?? 0,
        arrears:        arrears.reduce((s, a: any) => s + Number(a.arrearsBalance ?? 0), 0),
        occupiedProperties: stats?.occupiedProperties ?? 0,
      },
      arrears: arrears.map((a: any) => ({
        id: a.id,
        property: propById.get(a.propertyId) ? { addressLine1: propById.get(a.propertyId)!.addressLine1 } : null,
        tenant: tenantByTenancy.get(a.id) ?? null,
        daysOverdue: Number(a.arrearsDays ?? 0),
        amount: Number(a.arrearsBalance ?? 0),
        currency: a.currency ?? 'GBP',
      })),
      upcomingRenewals: renewals.map((r: any) => ({
        id: r.id,
        property: propById.get(r.propertyId) ? { addressLine1: propById.get(r.propertyId)!.addressLine1 } : null,
        endDate: r.endDate,
        rentAmount: Number(r.monthlyRent ?? 0),
      })),
    };
  }
}
