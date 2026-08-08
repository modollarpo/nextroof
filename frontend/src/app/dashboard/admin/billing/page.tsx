'use client';
import { useQuery } from '@tanstack/react-query';
import { DollarSign, TrendingUp, CreditCard, Receipt, BarChart3 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { getAdminBilling } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function BillingPage() {
  const user = useAuthStore(s => s.user);
  const { data, isLoading } = useQuery({ queryKey: ['admin-billing'], queryFn: getAdminBilling });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  const cards = data ? [
    { label: 'MRR', value: data.mrr ?? '—', icon: DollarSign, color: '#10B981' },
    { label: 'Revenue (MTD)', value: data.revenueMTD ?? '—', icon: TrendingUp, color: '#3B82F6' },
    { label: 'Active Subscriptions', value: data.activeSubscriptions ?? '—', icon: CreditCard, color: '#6366F1' },
    { label: 'Pending Invoices', value: data.pendingInvoices ?? '—', icon: Receipt, color: '#F59E0B' },
  ] : [];

  return (
    <DashboardShell title="Billing" subtitle="Revenue and subscription overview">
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cards.map(c => (
                <div key={c.label} className="card p-5" style={{ borderTopColor: c.color, borderTopWidth: 3 }}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="stat-value">{typeof c.value === 'number' ? c.value.toLocaleString() : c.value}</p>
                      <p className="stat-label">{c.label}</p>
                    </div>
                    <c.icon className="w-5 h-5" style={{ color: c.color }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent transactions */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">Recent Transactions</h3>
              {data?.transactions?.length > 0 ? (
                <div className="space-y-2">
                  {data.transactions.map((t: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{t.description || t.type}</p>
                        <p className="text-xs text-slate-400">{t.agency?.name || '—'} · {t.date}</p>
                      </div>
                      <span className={`font-semibold text-sm ${t.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {t.amount > 0 ? '+' : ''}£{Math.abs(t.amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400 py-8 text-center">No transactions yet</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
