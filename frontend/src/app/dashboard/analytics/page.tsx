'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import {
  TrendingUp, TrendingDown, Home, Banknote, Wrench,
  Download, Sparkles, FileText,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, PageHeader } from '@/components/ui/index';
import { getPortfolioAnalytics, getPortfolioExport } from '@/lib/api/index';
import { handleMutationError } from '@/lib/utils';

// ── Types ──────────────────────────────────────────────────────
interface PropertyStat {
  id:              string;
  address:         string;
  status:          string;
  monthlyRent:     number;
  currency:        string;
  yield:           number;
  voidDays:        number;
  maintenanceCost: number;
  arrearsDays:     number;
  occupancyRate:   number;
}

interface PortfolioStats {
  totalProperties:    number;
  occupiedProperties: number;
  grossYield:         number;
  netYield:           number;
  totalMonthlyRent:   number;
  totalMaintenanceCost: number;
  avgVoidDays:        number;
  arrearsCount:       number;
  portfolioValue:     number;
  currency:           string;
  properties:         PropertyStat[];
  monthlyRevenue:     { month: string; revenue: number; expenses: number }[];
  expenseBreakdown:   { name: string; value: number }[];
  yieldHistory:       { month: string; gross: number; net: number }[];
}

const PERIOD_OPTIONS = [
  { value: '3m',  label: '3 months' },
  { value: '6m',  label: '6 months' },
  { value: '12m', label: '12 months' },
  { value: 'ytd', label: 'Year to date' },
];

const PIE_COLORS = ['#0E7490', '#14B8A6', '#0F2942', '#64748b', '#94a3b8'];

function StatDelta({ value, suffix = '%' }: { value: number; suffix?: string }) {
  const positive = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${positive ? 'text-green-600' : 'text-red-500'}`}>
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {positive ? '+' : ''}{value}{suffix}
    </span>
  );
}

const CustomTooltip = ({ active, payload, label, currency = '£' }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {currency}{p.value?.toLocaleString()}
        </p>
      ))}
    </div>
  );
};

export default function PortfolioAnalyticsPage() {
  const [period,   setPeriod]   = useState('12m');
  const [activeTab, setActiveTab] = useState<'overview' | 'properties' | 'expenses' | 'tax'>('overview');
  const [exporting, setExporting] = useState(false);

  const { data: stats, isLoading, error } = useQuery<PortfolioStats>({
    queryKey: ['portfolio-analytics', period],
    queryFn: () => getPortfolioAnalytics({ period }),
    staleTime: 5 * 60_000,
    placeholderData: (prev: any) => prev,
  });

  if (error) return <DashboardShell title="Portfolio Analytics" subtitle="Finance"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  async function exportPL() {
    setExporting(true);
    try {
      const blob = await getPortfolioExport(period, 'pdf');
      const url = URL.createObjectURL(blob);
      const a   = document.createElement('a'); a.href = url;
      a.download = `nextroof-portfolio-${period}.pdf`; a.click();
    } catch (e) { handleMutationError(e, 'Failed to export PDF'); } finally { setExporting(false); }
  }

  const s   = stats;
  const sym = s?.currency === 'NGN' ? '₦' : s?.currency === 'GHS' ? '₵' : s?.currency === 'ZAR' ? 'R' : '£';
  const fmt = (n: number) => `${sym}${(n ?? 0).toLocaleString()}`;

  const TABS = [
    { id: 'overview',    label: 'Overview' },
    { id: 'properties',  label: `Properties (${s?.totalProperties ?? 0})` },
    { id: 'expenses',    label: 'Expenses' },
    { id: 'tax',         label: 'Tax P&L' },
  ] as const;

  return (
    <DashboardShell title="Portfolio Analytics" subtitle="Finance">
      <div className="page-container space-y-6">

        <PageHeader actions={<button onClick={exportPL} disabled={exporting || !s} className="btn btn-secondary btn-sm gap-1.5">{exporting ? <Spinner size="sm" /> : <Download className="w-4 h-4" />}Export P&L</button>}>
          <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1">
            {PERIOD_OPTIONS.map(p => (
              <button key={p.value} onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  period === p.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}>{p.label}</button>
            ))}
          </div>
        </PageHeader>

        {isLoading && !s ? (
          <div className="flex items-center justify-center py-20"><Spinner size="lg" /></div>
        ) : (
          <>
            {/* Kiki insight */}
            <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-700 mb-0.5">Kiki AI Portfolio Insight</p>
                <p className="text-xs text-amber-700 leading-relaxed">
                  {s?.netYield && s.netYield > 5
                    ? `Your portfolio net yield of ${s.netYield}% is above the 4.2% national average. ${s.arrearsCount > 0 ? `However, ${s.arrearsCount} propert${s.arrearsCount > 1 ? 'ies are' : 'y is'} in arrears — review to protect returns.` : 'Keep up the strong performance.'}`
                    : `Your net yield of ${s?.netYield ?? 0}% is below market average. Consider reviewing maintenance costs or adjusting rents on underperforming properties.`}
                </p>
              </div>
            </div>

            {/* Top stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Portfolio Value',   value: fmt(s?.portfolioValue ?? 0),        icon: Home,       delta: 3.2  },
                { label: 'Monthly Rental Income',   value: fmt(s?.totalMonthlyRent ?? 0),       icon: Banknote,   delta: 1.8  },
                { label: 'Gross / Net Yield',       value: `${s?.grossYield ?? 0}% / ${s?.netYield ?? 0}%`, icon: TrendingUp, delta: 0.3 },
                { label: 'Maintenance Spend',       value: fmt(s?.totalMaintenanceCost ?? 0),   icon: Wrench,     delta: -12  },
              ].map(({ label, value, icon: Icon, delta }) => (
                <div key={label} className="stat-card">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="stat-value text-lg">{value}</p>
                      <p className="stat-label">{label}</p>
                      <div className="mt-1"><StatDelta value={delta} /></div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-100">
                      <Icon className="w-4 h-4 text-slate-500" />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Occupancy + arrears strip */}
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="stat-card text-center">
                <div className="text-3xl font-bold text-teal-600 tabular-nums">
                  {s?.totalProperties ? Math.round((s.occupiedProperties / s.totalProperties) * 100) : 0}%
                </div>
                <p className="stat-label">Occupancy rate</p>
                <p className="text-xs text-slate-400 mt-1">{s?.occupiedProperties}/{s?.totalProperties} occupied</p>
              </div>
              <div className="stat-card text-center">
                <div className="text-3xl font-bold text-slate-900 tabular-nums">{s?.avgVoidDays ?? 0}</div>
                <p className="stat-label">Avg. void days</p>
                <p className="text-xs text-slate-400 mt-1">per re-let period</p>
              </div>
              <div className={`stat-card text-center ${(s?.arrearsCount ?? 0) > 0 ? 'border-2 border-red-200 bg-red-50/30' : ''}`}>
                <div className={`text-3xl font-bold tabular-nums ${(s?.arrearsCount ?? 0) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {s?.arrearsCount ?? 0}
                </div>
                <p className="stat-label">In arrears</p>
                <p className="text-xs text-slate-400 mt-1">{(s?.arrearsCount ?? 0) === 0 ? 'All tenants current ✓' : 'Requires attention'}</p>
              </div>
            </div>

            {/* Tabs */}
            <div className="tabs-scroll">
              {TABS.map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id)}
                  className={t.id === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
                  {t.label}
                </button>
              ))}
            </div>

            {/* Overview tab */}
            {activeTab === 'overview' && (
              <div className="space-y-5 animate-fade-in">
                {/* Revenue vs expenses chart */}
                <div className="card p-5">
                  <h3 className="section-title mb-4">Revenue vs Expenses</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={s?.monthlyRevenue ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#0E7490" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#0E7490" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.15} />
                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip content={<CustomTooltip currency={sym} />} />
                        <Area type="monotone" dataKey="revenue"  stroke="#0E7490" fill="url(#revGrad)" strokeWidth={2} name="Revenue" />
                        <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#expGrad)" strokeWidth={2} name="Expenses" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Yield history */}
                <div className="card p-5">
                  <h3 className="section-title mb-4">Yield Trend</h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={s?.yieldHistory ?? []} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} unit="%" />
                        <Tooltip formatter={(v: number) => [`${v}%`, '']} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                        <Bar dataKey="gross" name="Gross yield" fill="#0F2942" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="net"   name="Net yield"   fill="#0E7490" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* Properties tab */}
            {activeTab === 'properties' && (
              <div className="table-container animate-fade-in">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Property</th>
                      <th>Rent/mo</th>
                      <th>Yield</th>
                      <th>Occupancy</th>
                      <th>Maintenance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(s?.properties ?? []).map(p => (
                      <tr key={p.id}>
                        <td>
                          <p className="text-sm font-medium text-slate-900 truncate max-w-[180px]">{p.address}</p>
                        </td>
                        <td className="tabular-nums font-semibold text-sm">{sym}{p.monthlyRent.toLocaleString()}</td>
                        <td>
                          <div className="flex items-center gap-1">
                            <span className={`text-sm font-semibold ${p.yield >= 5 ? 'text-green-600' : p.yield >= 3 ? 'text-amber-600' : 'text-red-500'}`}>
                              {p.yield}%
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-teal-500 rounded-full" style={{ width: `${p.occupancyRate}%` }} />
                            </div>
                            <span className="text-xs text-slate-500">{p.occupancyRate}%</span>
                          </div>
                        </td>
                        <td className="text-sm text-slate-600">{sym}{p.maintenanceCost.toLocaleString()}</td>
                        <td>
                          <span className={`badge capitalize ${
                            p.status === 'let'      ? 'badge-green' :
                            p.status === 'arrears'  ? 'badge-red'   :
                            p.status === 'void'     ? 'badge-amber' : 'badge-slate'
                          }`}>{p.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Expenses tab */}
            {activeTab === 'expenses' && (
              <div className="grid sm:grid-cols-2 gap-5 animate-fade-in">
                <div className="card p-5">
                  <h3 className="section-title mb-4">Expense Breakdown</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={s?.expenseBreakdown ?? []} cx="50%" cy="50%" outerRadius={80}
                          dataKey="value" nameKey="name" label={({ name, percent }) => `${name} ${Math.round(percent * 100)}%`}
                          labelLine={false}>
                          {(s?.expenseBreakdown ?? []).map((_: any, i: number) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: number) => [`${sym}${v.toLocaleString()}`, '']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="card p-5">
                  <h3 className="section-title mb-4">Expense Details</h3>
                  <div className="space-y-3">
                    {(s?.expenseBreakdown ?? []).map((e: any, i: number) => (
                      <div key={e.name} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                          <span className="text-sm text-slate-700">{e.name}</span>
                        </div>
                        <span className="text-sm font-semibold tabular-nums">{sym}{e.value.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tax P&L tab */}
            {activeTab === 'tax' && (
              <div className="space-y-4 animate-fade-in">
                <div className="card p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="section-title">Tax Year P&L</h3>
                    <button onClick={exportPL} disabled={exporting} className="btn btn-secondary btn-sm gap-1.5">
                      {exporting ? <Spinner size="sm" /> : <FileText className="w-3.5 h-3.5" />}
                      Download PDF
                    </button>
                  </div>
                  <div className="space-y-2">
                    {[
                      { label: 'Total rental income',    value: fmt((s?.totalMonthlyRent ?? 0) * 12), isIncome: true },
                      { label: 'Mortgage interest',      value: '-', isIncome: false },
                      { label: 'Maintenance & repairs',  value: fmt(-(s?.totalMaintenanceCost ?? 0)), isIncome: false },
                      { label: 'Agent management fees',  value: '-', isIncome: false },
                      { label: 'Insurance premiums',     value: '-', isIncome: false },
                      { label: 'Net rental profit',      value: fmt((s?.totalMonthlyRent ?? 0) * 12 - (s?.totalMaintenanceCost ?? 0)), isIncome: null },
                    ].map(({ label, value, isIncome }) => (
                      <div key={label} className={`flex justify-between items-center py-2 border-b border-slate-50 last:border-0 ${isIncome === null ? 'font-bold' : ''}`}>
                        <span className={`text-sm ${isIncome === null ? 'text-slate-900' : 'text-slate-600'}`}>{label}</span>
                        <span className={`text-sm tabular-nums ${isIncome === true ? 'text-green-600' : isIncome === false ? 'text-red-500' : 'text-slate-900'}`}>{value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 mt-4">
                    For UK self-assessment purposes only. Consult a chartered accountant for finalised tax filings.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
