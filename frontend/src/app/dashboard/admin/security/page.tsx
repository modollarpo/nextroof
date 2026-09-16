'use client';
import { useQuery } from '@tanstack/react-query';
import { Shield, AlertTriangle, UserX, Lock, Globe, Key } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { getAdminSecurity } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function SecurityPage() {
  const user = useAuthStore(s => s.user);
  const { data, isLoading } = useQuery({ queryKey: ['admin-security'], queryFn: getAdminSecurity, refetchInterval: 120_000 });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  const cards = data ? [
    { label: 'Failed Logins (24h)', value: data.failedLogins?.last24h ?? data.failedLogins?.total ?? 0, icon: UserX, color: '#EF4444' },
    { label: 'MFA Enabled', value: data.mfa?.enabled ?? 0, icon: Shield, color: '#10B981' },
    { label: 'Active Sessions', value: data.activeSessions ?? 0, icon: Lock, color: '#3B82F6' },
    { label: 'Suspicious Events (7d)', value: Array.isArray(data.suspiciousActivity) ? data.suspiciousActivity.length : 0, icon: AlertTriangle, color: '#F59E0B' },
  ] : [];

  return (
    <DashboardShell title="Security" subtitle="Security overview and threat monitoring">
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {cards.map(c => (
                <div key={c.label} className="card p-5" style={{ borderTopColor: c.color, borderTopWidth: 3 }}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="stat-value">{c.value.toLocaleString?.() ?? c.value}</p>
                      <p className="stat-label">{c.label}</p>
                    </div>
                    <c.icon className="w-5 h-5" style={{ color: c.color }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent security events */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" />Recent Security Events</h3>
              {data?.suspiciousActivity?.length > 0 ? (
                <div className="space-y-2">
                  {data.suspiciousActivity.map((e: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <span className="w-2 h-2 rounded-full bg-amber-400" />
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{e.event_type}</p>
                        <p className="text-xs text-slate-500">{e.count} occurrence(s) · last: {e.last_occurrence ? new Date(e.last_occurrence).toLocaleString() : '—'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-500 py-8 text-center">No suspicious activity</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
