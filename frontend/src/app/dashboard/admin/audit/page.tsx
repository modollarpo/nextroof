'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, FileText } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { getAdminAuditLog } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { formatDate } from '@/lib/utils';

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-50 text-green-700', UPDATE: 'bg-blue-50 text-blue-700', DELETE: 'bg-red-50 text-red-700',
  SUSPEND: 'bg-amber-50 text-amber-700', LOGIN: 'bg-slate-50 text-slate-700', EXPORT: 'bg-purple-50 text-purple-700',
};

export default function AuditPage() {
  const user = useAuthStore(s => s.user);
  const [filters, setFilters] = useState({ search: '', action: '', entity: '', from: '', to: '', page: '1', limit: '50' });
  const params: any = {};
  Object.entries(filters).forEach(([k, v]) => { if (v) params[k] = v; });

  const { data, isLoading } = useQuery({ queryKey: ['admin-audit', params], queryFn: () => getAdminAuditLog(params), refetchInterval: 30_000 });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="Audit Trail" subtitle="Track all administrative activity">
      <div className="page-container space-y-4">
        <div className="card p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
            <input className="pl-8 input-sm w-full" placeholder="Search actor or detail..." aria-label="Search audit log" value={filters.search} onChange={e => setFilters(p => ({ ...p, search: e.target.value, page: '1' }))} />
          </div>
          <select className="input-sm" value={filters.action} aria-label="Filter by action" onChange={e => setFilters(p => ({ ...p, action: e.target.value, page: '1' }))}>
            <option value="">All actions</option>
            {Object.keys(ACTION_COLORS).map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <select className="input-sm" value={filters.entity} aria-label="Filter by entity" onChange={e => setFilters(p => ({ ...p, entity: e.target.value, page: '1' }))}>
            <option value="">All entities</option>
            <option value="user">User</option>
            <option value="agency">Agency</option>
            <option value="property">Property</option>
            <option value="config">Config</option>
          </select>
          <input type="date" className="input-sm w-36" value={filters.from} aria-label="From date" onChange={e => setFilters(p => ({ ...p, from: e.target.value, page: '1' }))} />
          <input type="date" className="input-sm w-36" value={filters.to} aria-label="To date" onChange={e => setFilters(p => ({ ...p, to: e.target.value, page: '1' }))} />
          <span className="text-xs text-slate-400 ml-auto">{data?.total ?? 0} events</span>
        </div>

        {isLoading ? <Spinner /> : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500 uppercase">
                  <th className="py-3 px-3 font-medium">Timestamp</th>
                  <th className="py-3 px-3 font-medium">Action</th>
                  <th className="py-3 px-3 font-medium">Actor</th>
                  <th className="py-3 px-3 font-medium">Entity</th>
                  <th className="py-3 px-3 font-medium">Entity ID</th>
                  <th className="py-3 px-3 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody>
                {data?.results?.map((e: any, i: number) => (
                  <tr key={e.id ?? i} className="border-b last:border-0 hover:bg-slate-50">
                    <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">{formatDate(e.created_at)}</td>
                    <td className="py-3 px-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ACTION_COLORS[e.action] || 'bg-slate-50 text-slate-600'}`}>{e.action}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{e.actor?.name || e.actor?.email || e.actorId || 'system'}</td>
                    <td className="py-3 px-3 text-slate-600">{e.entity}</td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-400">{e.entityId?.slice(0, 8)}...</td>
                    <td className="py-3 px-3 text-slate-600 max-w-[200px] truncate">{e.detail || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!data?.results || data.results.length === 0) && <p className="text-center text-slate-400 py-8">No audit events</p>}

            {(() => { const tp = Math.ceil((data?.total ?? 0) / parseInt(filters.limit)); return tp > 1 && (
              <div className="flex items-center justify-center gap-1 py-3 border-t">
                {Array.from({ length: Math.min(tp, 10) }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setFilters(f => ({ ...f, page: String(p) }))}
                    className={`w-8 h-8 text-xs rounded ${String(p) === filters.page ? 'bg-teal text-white' : 'hover:bg-slate-100 text-slate-600'}`}
                  >{p}</button>
                ))}
              </div>
            ); })()}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
