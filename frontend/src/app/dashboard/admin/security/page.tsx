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

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  const cards = data ? [
    { label: 'Failed Logins (24h)', value: data.failedLogins ?? '—', icon: UserX, color: '#EF4444' },
    { label: 'Suspicious IPs', value: data.suspiciousIps ?? '—', icon: Globe, color: '#F59E0B' },
    { label: 'Active Sessions', value: data.activeSessions ?? '—', icon: Lock, color: '#3B82F6' },
    { label: 'API Key Rotations', value: data.apiKeyRotations ?? '—', icon: Key, color: '#6366F1' },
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
              {data?.events?.length > 0 ? (
                <div className="space-y-2">
                  {data.events.map((e: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <span className={`w-2 h-2 rounded-full ${e.severity === 'critical' ? 'bg-red-500' : e.severity === 'high' ? 'bg-orange-500' : 'bg-slate-400'}`} />
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{e.type}: {e.detail}</p>
                        <p className="text-xs text-slate-400">{e.ip} · {e.timestamp}</p>
                      </div>
                      <span className="text-[10px] font-medium text-slate-500 uppercase">{e.severity}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400 py-8 text-center">No security events</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
