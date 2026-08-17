'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrendingUp, MapPin, Calculator, Trash2, Star, PieChart } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState, Spinner } from '@/components/ui/index';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { formatCurrency, getUserCurrency, CURRENCY_SYMBOLS } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';

export default function InvestorPage() {
  const qc = useQueryClient();
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);
  const [tab, setTab] = useState<'portfolio' | 'yields' | 'calculator'>('portfolio');
  const [calc, setCalc] = useState({ purchasePrice: 250000, monthlyRent: 1200, annualCosts: 2000, mortgageRate: 4.5, ltvPct: 75, holdingYears: 5, capitalGrowth: 3 });
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  const { data: portfolio } = useQuery({
    queryKey: ['investor-portfolio'],
    queryFn: () => api.get('/investor/portfolio').then(r => r.data),
    staleTime: 60_000,
  });

  const { data: yieldIndex, isLoading: yieldsLoading } = useQuery({
    queryKey: ['yield-index'],
        queryFn: () => api.get(`/investor/yield-index?regionCode=${user?.regionCode ?? 'GB'}`).then(r => r.data),
    staleTime: 3600_000,
    enabled: tab === 'yields',
  });
  const yields: any[] = Array.isArray(yieldIndex) ? yieldIndex.slice(0, 15) : [];

  const deleteAnalysis = useMutation({
    mutationFn: (id: string) => api.delete(`/investor/analyses/${id}`),
    onSuccess: () => { toast.success('Analysis deleted'); qc.invalidateQueries({ queryKey: ['investor-portfolio'] }); },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });

  const runCalculator = async () => {
    setCalcLoading(true);
    try {
      const res = await api.post('/kiki/investor/analytics', {
        purchasePrice: calc.purchasePrice,
        monthlyRent:   calc.monthlyRent,
        annualCosts:   calc.annualCosts,
        mortgageRate:  calc.mortgageRate / 100,
        ltvPct:        calc.ltvPct / 100,
        holdingYears:  calc.holdingYears,
        capitalGrowth: calc.capitalGrowth / 100,
        currency: userCurrency,
      });
      setCalcResult(res.data);
      // Save to portfolio
      await api.post('/investor/analyses', {
        purchasePrice: calc.purchasePrice, monthlyRent: calc.monthlyRent,
        annualCosts: calc.annualCosts, currency: userCurrency, result: res.data,
      });
      qc.invalidateQueries({ queryKey: ['investor-portfolio'] });
    } catch (e: any) { toast.error(e?.message || 'Failed to run analysis'); }
    finally { setCalcLoading(false); }
  };

  if (user?.role !== 'investor') return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  const analyses: any[] = portfolio?.analyses ?? [];

  const YIELD_COLORS = ['#10b981','#14b8a6','#0e7490','#0891b2','#0284c7','#2563eb','#4f46e5','#7c3aed','#9333ea','#a21caf'];

  return (
    <DashboardShell title="Investor Analytics" subtitle="ROI modelling, yield index and portfolio tracking">
      <div className="page-container max-w-5xl space-y-6">

        {/* Portfolio summary strip */}
        {portfolio && portfolio.count > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Saved Analyses',    value: portfolio.count,                              color: 'text-teal-600'   },
               { label: 'Total Invested',    value: formatCurrency(portfolio.totalInvested ?? 0, userCurrency),   color: 'text-slate-900'  },
              { label: 'Avg Gross Yield',   value: `${portfolio.avgGrossYield}%`,                 color: 'text-green-600'  },
               { label: 'Projected Profit',  value: formatCurrency(portfolio.totalProjectedProfit ?? 0, userCurrency), color: 'text-blue-600'   },
            ].map(s => (
              <div key={s.label} className="card p-4">
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div className="tabs-scroll">
          {([['portfolio','My Portfolio'],['yields','Yield Index'],['calculator','ROI Calculator']] as const).map(([k,l]) => (
            <button key={k} onClick={() => setTab(k)} className={tab === k ? 'tab-scroll-active' : 'tab-scroll'}>{l}</button>
          ))}
        </div>

        {/* Portfolio tab */}
        {tab === 'portfolio' && (
          analyses.length === 0 ? (
            <EmptyState icon={<PieChart className="w-8 h-8" />} title="No saved analyses"
              description="Use the ROI Calculator to analyse properties and save them to your portfolio." />
          ) : (
            <div className="space-y-3">
              {analyses.map((a: any) => (
                <div key={a.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{a.address ?? formatCurrency(a.purchasePrice ?? 0, userCurrency) + ' property'}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
                        {[
                          ['Gross yield',    `${a.result?.grossYield ?? '—'}%`],
                          ['Net yield',      `${a.result?.netYield ?? '—'}%`],
                          ['IRR',            a.result?.irr ? `${a.result.irr}%` : '—'],
                          ['Monthly rent',   formatCurrency(a.monthlyRent ?? 0, userCurrency)],
                          ['Purchase price', formatCurrency(a.purchasePrice ?? 0, userCurrency)],
                        ].map(([k, v]) => (
                          <span key={k as string} className="text-xs text-slate-500">{k}: <strong className="text-slate-700">{v}</strong></span>
                        ))}
                      </div>
                      {a.result?.rating && (
                        <div className="flex items-center gap-1 mt-2">
                          <Star className="w-3.5 h-3.5 text-amber-500" />
                          <span className="text-xs font-semibold text-amber-700">{a.result.rating}</span>
                        </div>
                      )}
                    </div>
                    <button onClick={() => deleteAnalysis.mutate(a.id)} className="p-2 text-slate-400 hover:text-red-500 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* Yield index tab */}
        {tab === 'yields' && (
          yieldsLoading ? <div className="skeleton h-64 rounded-2xl" /> : (
            <div className="card p-5">
              <h3 className="font-bold text-slate-900 mb-4">Top Rental Yield Cities — UK</h3>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={yields} layout="vertical" margin={{ left: 60, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tickFormatter={v => `${v}%`} tick={{ fontSize: 11 }} domain={[0, 'dataMax + 1']} />
                  <YAxis type="category" dataKey="city" tick={{ fontSize: 11 }} width={60} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Gross Yield']} />
                  <Bar dataKey="grossYield" radius={[0,4,4,0]}>
                    {yields.map((_: any, i: number) => <Cell key={i} fill={YIELD_COLORS[i % YIELD_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="table-container mt-4">
                <table className="table">
                  <thead><tr><th>City</th><th>Avg Rent/mo</th><th>Avg Price</th><th>Gross Yield</th><th>Listings</th></tr></thead>
                  <tbody>
                    {yields.map((y: any) => (
                      <tr key={y.city}>
                        <td className="font-semibold">{y.city}</td>
<td>{formatCurrency(y.avgRent ?? 0, userCurrency)}</td>
	                         <td>{formatCurrency(y.avgPrice ?? 0, userCurrency)}</td>
                        <td className="font-bold text-green-600">{y.grossYield}%</td>
                        <td className="text-slate-500">{y.listings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}

        {/* ROI Calculator tab */}
        {tab === 'calculator' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-5 space-y-4">
              <h3 className="font-bold text-slate-900">Property Details</h3>
              {[
                { key: 'purchasePrice', label: `Purchase price (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`, min: 10000 },
                { key: 'monthlyRent',   label: `Monthly rent (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,   min: 100   },
                { key: 'annualCosts',   label: `Annual costs (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`,   min: 0     },
                { key: 'mortgageRate',  label: 'Mortgage rate (%)',  min: 0, step: 0.1 },
                { key: 'ltvPct',        label: 'LTV (%)',            min: 0, max: 95   },
                { key: 'holdingYears',  label: 'Holding period (yr)', min: 1, max: 30 },
                { key: 'capitalGrowth', label: 'Capital growth (%/yr)', min: -5, step: 0.5 },
              ].map(({ key, label, min, max, step }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input type="number" className="input w-full" min={min} max={max} step={step ?? 1}
                    value={(calc as any)[key]}
                    onChange={e => setCalc(c => ({ ...c, [key]: parseFloat(e.target.value) || 0 }))} />
                </div>
              ))}
              <button onClick={runCalculator} disabled={calcLoading} className="btn-teal w-full gap-2">
                {calcLoading ? <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Calculating…</> : <><Calculator className="w-4 h-4" />Calculate ROI</>}
              </button>
            </div>

            {calcResult ? (
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">Results</h3>
                  <div className={`badge ${calcResult.rating === 'Excellent' ? 'badge-green' : calcResult.rating === 'Good' ? 'badge-teal' : calcResult.rating === 'Fair' ? 'badge-amber' : 'badge-red'}`}>
                    ★ {calcResult.rating}
                  </div>
                </div>
                {[
                  ['Gross yield',        `${calcResult.grossYield}%`,         'text-green-600'],
                  ['Net yield',          `${calcResult.netYield}%`,           'text-green-600'],
                  ['IRR',                calcResult.irr ? `${calcResult.irr}%` : 'N/A', 'text-teal-600'],
                  ['Cash-on-cash',       `${calcResult.cocReturn}%`,          'text-blue-600'],
['Annual cashflow',    formatCurrency(calcResult.cashflow ?? 0, userCurrency),  calcResult.cashflow > 0 ? 'text-green-600' : 'text-red-500'],
                   ['Monthly mortgage',   formatCurrency(calcResult.monthlyMortgage ?? 0, userCurrency) + '/mo', 'text-slate-700'],
                   ['Deposit required',   formatCurrency(calcResult.deposit ?? 0, userCurrency),  'text-slate-700'],
                   ['Exit value',         formatCurrency(calcResult.exitValue ?? 0, userCurrency), 'text-slate-700'],
                   ['Total profit (est)', formatCurrency(calcResult.totalProfit ?? 0, userCurrency), 'text-green-600'],
                ].map(([label, value, color]) => (
                  <div key={label as string} className="flex justify-between py-2 border-b border-slate-100 last:border-0">
                    <span className="text-sm text-slate-500">{label}</span>
                    <span className={`text-sm font-bold ${color}`}>{value}</span>
                  </div>
                ))}
                {calcResult.assessment && (
                  <div className="bg-teal-50 rounded-xl p-3 border border-teal-100 mt-2">
                    <p className="text-xs font-bold text-teal-700 mb-1"> Kiki AI Assessment</p>
                    <p className="text-xs text-teal-600 leading-relaxed">{calcResult.assessment}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="card p-5 flex flex-col items-center justify-center text-center gap-4 text-slate-400 min-h-[400px]">
                <TrendingUp className="w-12 h-12 opacity-30" />
                <div>
                  <p className="font-semibold text-slate-600">Fill in the details</p>
                  <p className="text-sm">Your ROI analysis will appear here</p>
                </div>
              </div>
            )}
          </div>
        )}

      </div>
    </DashboardShell>
  );
}
