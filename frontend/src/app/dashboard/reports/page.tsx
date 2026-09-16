'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, TrendingUp, Home, DollarSign, Users, Wrench, Sparkles } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { PageHeader } from '@/components/ui/index';
import { getPortfolioExport } from '@/lib/api/index';

const REPORT_TYPES = ['Portfolio', 'Rent Collection', 'Occupancy', 'Maintenance', 'Financial'];
const fmtCurrency = (n: any) => n != null ? `£${Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '—';

export default function ReportsPage() {
  const [report, setReport] = useState('Portfolio');
  const [range, setRange] = useState('12m');
  const [exporting, setExporting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['reports', report, range],
    queryFn: async () => {
      const { api } = await import('@/lib/api/index');
      return api.get(`/analytics/reports?type=${report.toLowerCase()}&range=${range}`).then(r => r.data);
    },
    staleTime: 120_000,
  });

  const stats = data?.stats ?? {};
  const chart = Array.isArray(data?.chart) ? data.chart : [];

  const KPI_CARDS = [
    { label: 'Total Portfolio Value', value: stats.portfolioValue != null ? fmtCurrency(stats.portfolioValue) : (isLoading ? '…' : '—'), icon: Home, color: 'text-navy-600', bg: 'bg-slate-50' },
    { label: 'Monthly Income', value: stats.totalMonthlyRent != null ? fmtCurrency(stats.totalMonthlyRent) : (isLoading ? '…' : '—'), icon: DollarSign, color: 'text-teal-600', bg: 'bg-teal-50' },
    { label: 'Occupancy Rate', value: stats.totalProperties > 0 ? `${(stats.occupiedProperties / stats.totalProperties * 100).toFixed(1)}%` : (isLoading ? '…' : '—'), icon: Users, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Maintenance Costs', value: stats.totalMaintenanceCost != null ? fmtCurrency(stats.totalMaintenanceCost) : (isLoading ? '…' : '—'), icon: Wrench, color: 'text-amber-600', bg: 'bg-amber-50' },
  ];

  const exportPdf = async () => {
    setExporting(true);
    try {
      const blob = await getPortfolioExport(range, 'pdf');
      const url = URL.createObjectURL(blob as Blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nextroof-${report.toLowerCase()}-report-${range}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed', e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <DashboardShell title="Reports" subtitle="Portfolio analytics and performance insights">
      <div className="page-container space-y-6">
        <PageHeader actions={<div className="flex items-center gap-3"><select value={range} onChange={e => setRange(e.target.value)} className="select text-sm"><option value="3m">Last 3 months</option><option value="6m">Last 6 months</option><option value="12m">Last 12 months</option><option value="ytd">Year to date</option></select><button onClick={exportPdf} disabled={exporting} className="btn-secondary btn-sm gap-2"><Download className="w-4 h-4" />{exporting ? 'Exporting…' : 'Export PDF'}</button></div>}>
          <div className="flex gap-1">
            {REPORT_TYPES.map(t => (
              <button key={t} onClick={() => setReport(t)} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${report === t ? 'bg-navy text-white' : 'text-slate-500 hover:bg-slate-100'}`}>{t}</button>
            ))}
          </div>
        </PageHeader>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="card p-5">
              <div className="flex items-start justify-between mb-3">
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}><Icon className={`w-5 h-5 ${color}`} /></div>
                {isLoading && <div className="skeleton h-4 w-10" />}
              </div>
              <p className="text-2xl font-extrabold text-slate-900">{value}</p>
              <p className="text-xs text-slate-500 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Main Chart */}
        <div className="card p-5">
          <h3 className="font-bold text-slate-900 mb-5">{report} — {range === '12m' ? 'Last 12 Months' : range.toUpperCase()}</h3>
          {isLoading ? <div className="skeleton h-64 rounded-xl" /> : chart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">No report data available yet.</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chart} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94A3B8', fontFamily: 'DM Sans' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#94A3B8', fontFamily: 'DM Mono' }} axisLine={false} tickLine={false} tickFormatter={v => `£${(v/1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => [`£${v.toLocaleString()}`, report]} contentStyle={{ fontFamily: 'DM Sans', borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Bar dataKey="value" fill="#0E7490" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Kiki AI Summary */}
        <div className="card p-5 bg-gradient-to-br from-navy to-slate-800 text-white">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-teal-300" />
            <h3 className="font-bold text-teal-300 text-sm uppercase tracking-wide">Kiki AI Portfolio Summary</h3>
          </div>
          {isLoading ? (
            <div className="space-y-2">
              <div className="skeleton h-3 w-full" /><div className="skeleton h-3 w-11/12" /><div className="skeleton h-3 w-3/4" />
            </div>
          ) : (
            <ul className="text-slate-300 text-sm leading-relaxed space-y-1.5">
              {stats.portfolioValue != null && <li>Portfolio value is currently <span className="text-white font-semibold">{fmtCurrency(stats.portfolioValue)}</span>.</li>}
              {stats.totalMonthlyRent != null && <li>Monthly rental income is <span className="text-white font-semibold">{fmtCurrency(stats.totalMonthlyRent)}</span>.</li>}
              {stats.totalProperties > 0 && <li>Occupancy sits at <span className="text-white font-semibold">{(stats.occupiedProperties / stats.totalProperties * 100).toFixed(1)}%</span>.</li>}
              {stats.totalMaintenanceCost != null && <li>Maintenance costs for this period are <span className="text-white font-semibold">{fmtCurrency(stats.totalMaintenanceCost)}</span>.</li>}
              {stats.portfolioValue == null && stats.totalMonthlyRent == null && stats.totalMaintenanceCost == null && (
                <li>No summary data available yet — run a report to see AI-generated insights.</li>
              )}
            </ul>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
