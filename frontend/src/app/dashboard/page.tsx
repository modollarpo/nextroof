'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Flame, Calendar, Tag, TrendingUp, ChevronRight, Clock, X, Sparkles, TrendingDown, Home, RefreshCw, BarChart2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ActivityFeed, QuickActionsBar } from '@/components/dashboard/index';
import { api } from '@/lib/api/index';

// ── Kiki AI insight banner (real, derived from dashboard data) ─
function KikiInsightBanner({ data }: { data?: any }) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const insights: Array<{ icon: any; color: string; text: string; href: string }> = [];
  if (data?.hotLeads > 0) {
    insights.push({ icon: Flame, color: 'text-red-400', text: `${data.hotLeads} hot ${data.hotLeads === 1 ? 'lead' : 'leads'} need attention — review them today.`, href: '/dashboard/crm' });
  }
  if (data?.pendingOffers > 0) {
    insights.push({ icon: Tag, color: 'text-amber-400', text: `${data.pendingOffers} pending ${data.pendingOffers === 1 ? 'offer' : 'offers'} waiting for a decision.`, href: '/dashboard/offers' });
  }
  if (data?.todayViewings > 0) {
    insights.push({ icon: Calendar, color: 'text-blue-400', text: `${data.todayViewings} viewing${data.todayViewings === 1 ? '' : 's'} scheduled today.`, href: '/dashboard/crm?tab=viewings' });
  }
  if (data?.newLeadsThisWeek > 0) {
    insights.push({ icon: TrendingUp, color: 'text-green-400', text: `${data.newLeadsThisWeek} new ${data.newLeadsThisWeek === 1 ? 'lead' : 'leads'} this week — follow up to keep momentum.`, href: '/dashboard/crm/leads/new' });
  }
  if (insights.length === 0) {
    insights.push({ icon: Sparkles, color: 'text-teal-400', text: 'Kiki is standing by — ask anything about your portfolio, pipeline or properties.', href: '/dashboard/kiki' });
  }

  const insight = insights[0];

  return (
    <div className="flex items-start gap-3 mb-6 p-4 rounded-2xl border border-amber-200 bg-amber-50 animate-fade-in">
      <span className="text-lg flex-shrink-0 mt-0.5"><insight.icon className={`w-5 h-5 ${insight.color}`} /></span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 mb-0.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span className="text-xs font-bold text-amber-700 uppercase tracking-wide">Kiki AI Insight</span>
        </div>
        <p className="text-sm text-amber-800 leading-relaxed">{insight.text}</p>
        <Link href={insight.href} className="text-xs font-semibold text-amber-700 hover:underline mt-1 inline-block">
          View details →
        </Link>
      </div>
      <button onClick={() => setDismissed(true)} aria-label="Dismiss insight"
        className="p-1 rounded-lg hover:bg-amber-100 text-amber-500 transition-colors flex-shrink-0">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
import { getDashboard, getViewings } from '@/lib/api/index';
import { useAuthStore, AGENCY_ROLES } from '@/stores/auth.store';
import { DashboardShell } from '@/components/layout/Sidebar';
import { PageHeader } from '@/components/ui/index';

function StatCard({ label, value, icon: Icon, color, loading }: any) {
  const colors: Record<string, string> = {
    red: 'bg-red-50 text-red-600',
    blue: 'bg-blue-50 text-blue-600',
    amber: 'bg-amber-50 text-amber-600',
    green: 'bg-green-50 text-green-600',
  };
  return (
    <div className="stat-card">
      <div className="flex items-start justify-between">
        <div>
          {loading ? (
            <div className="skeleton h-8 w-16 mb-2" />
          ) : (
            <p className="stat-value">{value ?? '–'}</p>
          )}
          <p className="stat-label">{label}</p>
        </div>
        <div className={`p-2.5 rounded-xl ${colors[color] ?? colors.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

function PipelineChart({ stages, loading }: any) {
  if (loading) return <div className="card p-5 skeleton h-60" />;
  const data = stages?.map((s: any) => ({
    name: s.stage.charAt(0).toUpperCase() + s.stage.slice(1),
    count: s.count,
    value: s.total_value ? Math.round(s.total_value / 1000) : 0,
  })) ?? [];

  return (
    <div className="card p-5">
      <h3 className="font-semibold text-slate-900 mb-4">Pipeline Overview</h3>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
          <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
          <Tooltip
            contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13 }}
            formatter={(v: any, name: string) => [name === 'value' ? `£${v}k` : v, name === 'value' ? 'Value' : 'Leads']}
          />
          <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function UpcomingViewings({ agentId }: { agentId?: string }) {
  const today = new Date();
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 2);
  const role = useAuthStore(s => s.user?.role);
  const isAgency = AGENCY_ROLES.has(role ?? '');

  const { data, isLoading } = useQuery({
    queryKey: ['viewings', 'upcoming', agentId],
    queryFn: () => getViewings({ agentId, from: today.toISOString(), to: tomorrow.toISOString(), status: 'scheduled' }),
    enabled: isAgency,
  });

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-slate-900">Upcoming Viewings</h3>
        <Link href="/dashboard/crm?tab=viewings" className="text-xs text-blue-600 hover:text-blue-700">See all</Link>
      </div>
      {isLoading ? (
        <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-14 rounded-lg" />)}</div>
      ) : !data?.length ? (
        <p className="text-sm text-slate-500 py-4 text-center">No viewings in the next 48 hours</p>
      ) : (
        <div className="space-y-2">
          {data.slice(0, 5).map((v: any) => (
            <div key={v.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors">
              <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 text-blue-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">{v.property?.addressLine1 ?? 'Property'}</p>
                <p className="text-xs text-slate-500">
                  {new Date(v.scheduledAt).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                  {v.viewingType === 'virtual' ? ' · Virtual' : ''}
                </p>
              </div>
              <span className={`badge ${v.status === 'confirmed' ? 'badge-green' : 'badge-blue'} shrink-0`}>
                {v.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── ONS Market Intelligence Panel ─────────────────────────────────────────
function MarketIntelligencePanel() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['market-intelligence'],
    queryFn: () => api.get('/analytics/market-intelligence').then(r => r.data),
    staleTime: 3600_000, // 1 hour — ONS data updates monthly
    retry: 1,
  });

  const hpi = data?.hpi;
  const rental = data?.rental;
  const inflation = data?.inflation;

  const changeColor = (n?: number) =>
    !n ? 'text-slate-500' : n > 0 ? 'text-emerald-600' : 'text-red-500';
  const changeIcon = (n?: number) =>
    !n ? null : n > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-teal-600" />
          <h3 className="font-semibold text-slate-900 text-sm">UK Market Intelligence</h3>
        </div>
        <div className="flex items-center gap-2">
          {data?.fetchedAt && (
            <span className="text-xs text-slate-500">ONS · {hpi?.periodLabel ?? '—'}</span>
          )}
          <button onClick={() => refetch()} disabled={isFetching}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors" aria-label="Refresh">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-10 rounded-lg" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {/* UK Average House Price */}
          {hpi && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
            <div className="flex items-center gap-2">
              <Home className="w-4 h-4 text-navy-600" />
              <div>
                <p className="text-xs text-slate-500">Avg. House Price · England</p>
                <p className="text-sm font-bold text-slate-900">
                  {hpi?.averagePrice ? `£${hpi.averagePrice.toLocaleString()}` : '—'}
                </p>
              </div>
            </div>
            {hpi?.annualChange !== undefined && hpi.annualChange !== 0 && (
              <div className={`flex items-center gap-1 text-xs font-semibold ${changeColor(hpi.annualChange)}`}>
                {changeIcon(hpi.annualChange)}
                {hpi.annualChange > 0 ? '+' : ''}{hpi.annualChange}% YoY
              </div>
            )}
          </div>
          )}

          {/* Rental Index */}
          {rental && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <div>
                <p className="text-xs text-slate-500">Private Rental Inflation (IPHRP)</p>
                <p className="text-sm font-bold text-slate-900">{rental.region}</p>
              </div>
              <div className={`flex items-center gap-1 text-xs font-semibold ${changeColor(rental.annualChange)}`}>
                {changeIcon(rental.annualChange)}
                {rental.annualChange > 0 ? '+' : ''}{rental.annualChange}% annual
              </div>
            </div>
          )}

          {/* CPI & CPIH */}
          {inflation && (
            <div className="grid grid-cols-2 gap-2">
              {inflation.cpi != null && (
                <div className="p-3 rounded-xl bg-slate-50 text-center">
                  <p className="text-xs text-slate-500 mb-0.5">CPI</p>
                  <p className={`text-sm font-bold ${changeColor(inflation.cpi)}`}>{inflation.cpi}%</p>
                </div>
              )}
              {inflation.cpih != null && (
                <div className="p-3 rounded-xl bg-slate-50 text-center">
                  <p className="text-xs text-slate-500 mb-0.5">CPIH</p>
                  <p className={`text-sm font-bold ${changeColor(inflation.cpih)}`}>{inflation.cpih}%</p>
                </div>
              )}
            </div>
          )}

          {!hpi && !rental && !inflation && (
            <p className="text-xs text-slate-500 text-center py-3">
              ONS data unavailable — check back shortly
            </p>
          )}

          <p className="text-xs text-slate-500 pt-1">
            Source: Office for National Statistics (ONS) Beta API · No key required
          </p>
        </div>
      )}
    </div>
  );
}

// ── Currency Quick Converter ───────────────────────────────────────────────
const CURRENCIES = ['GBP', 'USD', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED'];
function CurrencyWidget() {
  const [amount, setAmount] = useState('500000');
  const [from, setFrom] = useState('GBP');
  const [to, setTo] = useState('NGN');

  const { data, isLoading } = useQuery({
    queryKey: ['currency-convert', amount, from, to],
    queryFn: () =>
      api.get(`/analytics/currency/convert?amount=${amount}&from=${from}&to=${to}`).then(r => r.data),
    enabled: !!amount && parseFloat(amount) > 0,
    staleTime: 60_000,
  });

  const providerLabel =
    data?.provider === 'wise' ? 'via Wise' :
    data?.provider === 'flutterwave' ? 'via Flutterwave' :
    data?.provider === 'rapyd' ? 'via Rapyd' :
    'via OER';

  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-base">💱</span>
        <h3 className="font-semibold text-slate-900 text-sm">Currency Converter</h3>
        <span className="text-xs text-slate-500 ml-auto">{providerLabel}</span>
      </div>
      <div className="space-y-2">
        <input
          id="currency-amount"
          type="number"
          value={amount}
          onChange={e => setAmount(e.target.value)}
          className="input w-full text-sm"
          placeholder="Amount"
        />
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-xs text-slate-500 block mb-1">From</label>
            <select id="currency-from" value={from} onChange={e => setFrom(e.target.value)} className="select w-full text-sm">
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">To</label>
            <select id="currency-to" value={to} onChange={e => setTo(e.target.value)} className="select w-full text-sm">
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div className="rounded-xl bg-teal-50 border border-teal-100 p-3 text-center">
          {isLoading ? (
            <div className="skeleton h-6 w-32 mx-auto" />
          ) : data?.converted != null ? (
            <>
              <p className="text-lg font-extrabold text-teal-700">
                {data.converted.toLocaleString(undefined, { maximumFractionDigits: 2 })} {to}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                1 {from} = {data.rate?.toFixed(4)} {to}
              </p>
              {data.fee > 0 && (
                <p className="text-xs text-slate-400 mt-0.5">
                  incl. {data.fee.toLocaleString(undefined, { maximumFractionDigits: 2 })} {from} fee
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Enter an amount above</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const user = useAuthStore(s => s.user);
  const isAgency = AGENCY_ROLES.has(user?.role ?? '');

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboard(),
    refetchInterval: 2 * 60_000,
    enabled: isAgency,
  });

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <DashboardShell title="Dashboard">
      <div className="page-container">
        <PageHeader title={`${greeting()}, ${user?.firstName ?? 'there'}`} subtitle={new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} actions={<Link href="/dashboard/kiki" className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-[rgb(var(--nr-teal))] hover:underline"><Sparkles className="w-3.5 h-3.5" /> Kiki AI</Link>} />

        {/* Kiki AI Insight Banner */}
        <KikiInsightBanner data={data} />

        {/* Quick Actions */}
        <div className="mb-6">
          <QuickActionsBar />
        </div>

        {/* Stat cards */}
        <div data-testid="kpi-grid" className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard label="Hot Leads"         value={data?.hotLeads}          icon={Flame}      color="red"   loading={isLoading} />
          <StatCard label="Today's Viewings"  value={data?.todayViewings}     icon={Calendar}   color="blue"  loading={isLoading} />
          <StatCard label="Pending Offers"    value={data?.pendingOffers}     icon={Tag}        color="amber" loading={isLoading} />
          <StatCard label="New This Week"     value={data?.newLeadsThisWeek}  icon={TrendingUp} color="green" loading={isLoading} />
        </div>

        {/* Main content */}
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <PipelineChart stages={data?.pipeline?.stages} loading={isLoading} />

            {/* Quick actions links */}
            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-3">Quick Links</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Add Lead',      href: '/dashboard/crm/leads/new',   color: 'bg-blue-50 text-blue-700' },
                  { label: 'List Property', href: '/dashboard/properties/new',  color: 'bg-green-50 text-green-700' },
                  { label: 'Schedule',      href: '/dashboard/crm?tab=viewings', color: 'bg-amber-50 text-amber-700' },
                  { label: 'New Contract',  href: '/dashboard/contracts/new',   color: 'bg-purple-50 text-purple-700' },
                ].map(({ label, href, color }) => (
                  <Link key={href} href={href}
                    className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium hover:opacity-80 transition-opacity ${color}`}>
                    {label}
                    <ChevronRight className="w-4 h-4 opacity-60" />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-5">
            <UpcomingViewings agentId={user?.id} />
            <MarketIntelligencePanel />
            <CurrencyWidget />

            {/* Activity Feed */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-slate-900">Recent Activity</h3>
              </div>
              <ActivityFeed />
            </div>

            {/* Conversion summary */}
            {data?.pipeline?.summary && (
              <div className="card p-5">
                <h3 className="font-semibold text-slate-900 mb-4">90-Day Performance</h3>
                <div className="space-y-3">
                  {[
                    { label: 'Deals Won',  value: data.pipeline.summary.wonCount,   color: 'text-green-600' },
                    { label: 'Lost',       value: data.pipeline.summary.lostCount,  color: 'text-red-500' },
                    { label: 'Conversion', value: `${data.pipeline.summary.conversionRate}%`, color: 'text-blue-600' },
                    { label: 'Avg. Days',  value: data.pipeline.summary.avgDaysToClose ?? '—', color: 'text-slate-700' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0">
                      <span className="text-sm text-slate-500">{label}</span>
                      <span className={`text-sm font-semibold ${color}`}>{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
