'use client';

import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Flame, Calendar, Tag, TrendingUp, ChevronRight, Clock, X, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ActivityFeed, QuickActionsBar } from '@/components/dashboard/index';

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
        <p className="text-sm text-slate-400 py-4 text-center">No viewings in the next 48 hours</p>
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
