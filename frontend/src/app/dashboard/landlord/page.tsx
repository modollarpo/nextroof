'use client';
import { useQuery } from '@tanstack/react-query';
import {
  Home, TrendingUp, AlertTriangle,
  Building, Banknote, Calendar, Plus,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, StatCard, Spinner } from '@/components/ui/index';
import { getLandlordSummary, getPortfolioAnalytics } from '@/lib/api/index';
import { formatCurrency, getUserCurrency } from '@/lib/currency';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth.store';

export default function LandlordPage() {
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);
  const { data: summary, isLoading, error } = useQuery({
    queryKey: ['landlord-summary'],
    queryFn: getLandlordSummary,
    refetchInterval: 120_000,
  });

  const { data: portfolio } = useQuery({
    queryKey: ['portfolio-analytics'],
    queryFn: () => getPortfolioAnalytics({ period: '12m' }),
    staleTime: 300_000,
  });

  if (error) return <DashboardShell title="Landlord" subtitle="Portfolio overview and property performance"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const stats = summary?.stats ?? {};
  const arrears: any[] = summary?.arrears ?? [];
  const renewals: any[] = summary?.upcomingRenewals ?? [];
  const properties = portfolio?.properties ?? [];

  const fmt = (v: number) => formatCurrency(v, userCurrency);

  if (user?.role !== 'landlord') return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  return (
    <DashboardShell
      title="Landlord"
      subtitle="Portfolio overview and property performance"
      actions={<Link href="/dashboard/properties/new"><Button size="sm" leftIcon={<Plus className="w-4 h-4" />}>Add Property</Button></Link>}
    >
      <div className="page-container space-y-6">

        {isLoading ? <Spinner /> : (
          <>
            {stats.portfolioValue === 0 && arrears.length === 0 ? (
              <EmptyState icon={<Building className="w-8 h-8" />}
                title="No portfolio data yet"
                description="Add your first property to start tracking yield, income, and performance in real time."
                action={{ label: 'Add Property', onClick: () => window.location.href = '/dashboard/properties/new' }} />
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard label="Portfolio Value" value={fmt(stats.portfolioValue)} icon={<Home />} />
                  <StatCard label="Monthly Income" value={fmt(stats.monthlyIncome)} icon={<Banknote />} />
                  <StatCard label="Gross Yield" value={`${stats.yield ?? 0}%`} icon={<TrendingUp />} />
                  <StatCard label="Arrears" value={fmt(stats.arrears)} icon={<AlertTriangle />} />
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="card p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-900">Properties ({properties.length})</h3>
                      <div className="flex items-center gap-2">
                        <Link href="/dashboard/properties/new"><Button size="sm" variant="secondary" leftIcon={<Plus className="w-3.5 h-3.5" />}>Add</Button></Link>
                        <Link href="/dashboard/properties" className="text-xs text-blue-600 hover:underline">All</Link>
                      </div>
                    </div>
                    {properties.length === 0 ? (
                      <p className="text-sm text-slate-500 py-4 text-center">No properties in portfolio</p>
                    ) : (
                      <div className="space-y-2 max-h-80 overflow-y-auto">
                        {properties.slice(0, 15).map((p: any) => (
                          <div key={p.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 transition-colors">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-slate-900 truncate">{p.address}</p>
                              <p className="text-xs text-slate-500">
                                {p.monthlyRent ? `${fmt(p.monthlyRent)}/mo` : '—'} · Yield {p.yield}% · {p.occupancyRate}% occupied
                              </p>
                            </div>
                            <Badge color={p.status === 'let' ? 'green' : p.status === 'arrears' ? 'red' : 'amber'}>
                              {p.status === 'let' ? 'Let' : p.status === 'arrears' ? 'Arrears' : 'Void'}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    {arrears.length > 0 && (
                      <div className="card p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <AlertTriangle className="w-4 h-4 text-red-500" />
                          <h3 className="font-semibold text-slate-900">Arrears ({arrears.length})</h3>
                        </div>
                        <div className="space-y-2">
                          {arrears.map((a: any) => (
                            <div key={a.id} className="flex items-center justify-between p-3 rounded-lg bg-red-50 border border-red-100">
                              <div>
                                <p className="text-sm font-medium text-slate-900">{a.property?.addressLine1 ?? '—'}</p>
                                <p className="text-xs text-slate-500">{a.tenant?.name ?? 'Unknown'} · {a.daysOverdue} days overdue</p>
                              </div>
                              <span className="text-sm font-bold text-red-600">{fmt(a.amount ?? 0)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {renewals.length > 0 && (
                      <div className="card p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <Calendar className="w-4 h-4 text-amber-500" />
                          <h3 className="font-semibold text-slate-900">Upcoming Renewals ({renewals.length})</h3>
                        </div>
                        <div className="space-y-2">
                          {renewals.map((r: any) => (
                            <div key={r.id} className="flex items-center justify-between p-3 rounded-lg bg-amber-50 border border-amber-100">
                              <div>
                                <p className="text-sm font-medium text-slate-900">{r.property?.addressLine1 ?? '—'}</p>
                                <p className="text-xs text-slate-500">
                                  Ends {new Date(r.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                                  {r.rentAmount ? ` · Current rent: ${fmt(r.rentAmount)}` : ''}
                                </p>
                              </div>
                              <Link href="/dashboard/tenancies" className="text-xs font-medium text-blue-600 hover:underline">Review</Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
