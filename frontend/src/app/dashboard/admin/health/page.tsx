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

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  const services = [
    { key: 'api', label: 'API Gateway', icon: Globe },
    { key: 'database', label: 'Database', icon: Database },
    { key: 'cache', label: 'Cache / Redis', icon: Server },
    { key: 'storage', label: 'File Storage', icon: Database },
  ];

  return (
    <DashboardShell title="System Health" subtitle="Monitor service uptime and platform health">
      <div className="page-container space-y-6">
        {isLoading ? <Spinner /> : (
          <>
            {/* Services grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {services.map(s => {
                const svc = data?.services?.[s.key] || {};
                const ok = svc.status === 'ok' || svc.status === 'healthy' || svc.status === 'connected';
                return (
                  <div key={s.key} className={`card p-5 ${ok ? 'border-l-4 border-l-green-500' : 'border-l-4 border-l-red-500'}`}>
                    <div className="flex items-center gap-3 mb-3">
                      {ok ? <CheckCircle className="w-5 h-5 text-green-500" /> : <XCircle className="w-5 h-5 text-red-500" />}
                      <div><h3 className="font-semibold text-slate-900">{s.label}</h3><p className="text-xs text-slate-400">{svc.status || 'unknown'}</p></div>
                    </div>
                    {svc.latency && <p className="text-xs text-slate-500">Latency: {svc.latency}ms</p>}
                    {svc.uptime && <p className="text-xs text-slate-500">Uptime: {svc.uptime}</p>}
                    {svc.version && <p className="text-xs text-slate-500">v{svc.version}</p>}
                    {svc.message && <p className="text-xs mt-1 text-slate-500">{svc.message}</p>}
                  </div>
                );
              })}
            </div>

            {/* Incidents */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-500" />Recent Incidents</h3>
              {data?.incidents?.length > 0 ? (
                <div className="space-y-2">
                  {data.incidents.map((inc: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-slate-50">
                      <span className={`w-2 h-2 rounded-full ${inc.severity === 'critical' ? 'bg-red-500' : inc.severity === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`} />
                      <div className="flex-1">
                        <p className="text-sm text-slate-900">{inc.message}</p>
                        <p className="text-xs text-slate-400">{inc.service} · {inc.timestamp}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400 py-4 text-center">No recent incidents</p>}
            </div>

            {/* Background jobs */}
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" />Scheduled Jobs</h3>
              {data?.jobs?.length > 0 ? (
                <div className="grid sm:grid-cols-2 gap-2">
                  {data.jobs.map((j: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded bg-slate-50">
                      <span className={`w-2 h-2 rounded-full ${j.status === 'running' ? 'bg-green-500' : j.status === 'failed' ? 'bg-red-500' : 'bg-slate-300'}`} />
                      <span className="text-sm text-slate-700">{j.name}</span>
                      <span className="text-xs text-slate-400 ml-auto">{j.lastRun || '—'}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="text-sm text-slate-400 py-4 text-center">No scheduled jobs</p>}
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
