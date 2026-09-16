'use client';
import { useQuery } from '@tanstack/react-query';
import { Activity, Server, Database, Globe, Clock, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { getAdminHealth } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';

export default function HealthPage() {
  const user = useAuthStore(s => s.user);
  const { data, isLoading } = useQuery({ queryKey: ['admin-health'], queryFn: getAdminHealth, refetchInterval: 60_000 });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  const svcChecks = [
    { label: 'API Gateway', ok: true, note: 'Running' },
    { label: 'Database (PostgreSQL)', ok: data?.database ?? false, note: data?.database ? 'Connected' : 'Down' },
    { label: 'Cache (Redis)', ok: data?.redis ?? false, note: data?.redis ? 'Connected' : 'Down' },
    { label: 'Event Bus (Kafka)', ok: data?.kafka ?? false, note: data?.kafka ? 'Connected' : 'Down' },
  ];
  const pgService = Array.isArray(data?.services) ? data.services.find((s: any) => s.name === 'PostgreSQL') : null;

  return (
    <DashboardShell title="System Health" subtitle="Monitor service uptime and platform health">
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            {/* Services grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {svcChecks.map(s => (
                <div key={s.label} className={`card p-5 ${s.ok ? 'border-l-4 border-l-green-500' : 'border-l-4 border-l-red-500'}`}>
                  <div className="flex items-center gap-3 mb-3">
                    {s.ok ? <CheckCircle className="w-5 h-5 text-green-500" /> : <XCircle className="w-5 h-5 text-red-500" />}
                    <div><h3 className="font-semibold text-slate-900">{s.label}</h3><p className="text-xs text-slate-500">{s.note}</p></div>
                  </div>
                </div>
              ))}
            </div>

            {/* DB stats */}
            {pgService && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">PostgreSQL Stats</h3>
                <div className="grid sm:grid-cols-3 gap-4 text-sm">
                  <div><p className="text-slate-500">DB Size</p><p className="font-bold text-slate-900">{pgService.dbSize ? `${(pgService.dbSize / 1024 / 1024).toFixed(1)} MB` : '—'}</p></div>
                  <div><p className="text-slate-500">Active Connections</p><p className="font-bold text-slate-900">{pgService.activeConnections ?? '—'}</p></div>
                  <div><p className="text-slate-500">Longest Query</p><p className="font-bold text-slate-900">{pgService.longestQueryMs != null ? `${pgService.longestQueryMs}ms` : '—'}</p></div>
                </div>
                {pgService.topTables?.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-medium text-slate-500 mb-2">Top Tables by Row Count</p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead><tr className="text-left text-slate-500 border-b"><th className="py-1.5 pr-3">Schema</th><th className="py-1.5 pr-3">Table</th><th className="py-1.5 pr-3 text-right">Rows</th><th className="py-1.5 text-right">Size</th></tr></thead>
                        <tbody>{pgService.topTables.map((t: any, i: number) => (
                          <tr key={i} className="border-b last:border-0"><td className="py-1.5 pr-3 text-slate-500">{t.schema}</td><td className="py-1.5 pr-3 text-slate-700">{t.table}</td><td className="py-1.5 pr-3 text-right text-slate-700">{t.rows?.toLocaleString()}</td><td className="py-1.5 text-right text-slate-500">{t.size}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Uptime */}
            {data?.uptime && (
              <div className="card p-4 flex items-center gap-3">
                <Clock className="w-4 h-4 text-slate-500" />
                <span className="text-sm text-slate-600">DB Uptime: <strong className="text-slate-900">{typeof data.uptime === 'string' ? data.uptime.split(' ')[0] + ' days' : '—'}</strong></span>
              </div>
            )}

            {/* Recent errors */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" />Recent Errors (24h)</h3>
              {data?.recentErrors?.length > 0 ? (
                <div className="space-y-2">
                  {data.recentErrors.map((inc: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <span className="w-2 h-2 rounded-full bg-red-400" />
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{inc.event_type}</p>
                        <p className="text-xs text-slate-500">{inc.count} occurrence(s) · last: {inc.last_occurrence ? new Date(inc.last_occurrence).toLocaleString() : '—'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-500 py-4 text-center">No recent errors</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
