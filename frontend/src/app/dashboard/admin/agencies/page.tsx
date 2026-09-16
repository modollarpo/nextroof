'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, XCircle, CheckCircle, ExternalLink, CheckSquare, Square } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Button } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { getAdminAgencies, suspendAgency, unsuspendAgency, updateAdminAgency, createAdminAgency, bulkSuspendAgencies, bulkUnsuspendAgencies } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { formatDate } from '@/lib/utils';

export default function AdminAgenciesPage() {
  const user = useAuthStore(s => s.user);
  const isSuperAdmin = user?.role === 'super_admin';
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ search: '', status: '', page: '1', limit: '50' });
  const [showCreate, setShowCreate] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<string>('');

  const params: any = {};
  if (filters.search) params.search = filters.search;
  if (filters.status) params.status = filters.status;
  params.page = filters.page; params.limit = filters.limit;

  const { data, isLoading } = useQuery({ queryKey: ['admin-agencies', params], queryFn: () => getAdminAgencies(params) });

  const suspendMut = useMutation({
    mutationFn: (id: string) => suspendAgency(id, 'Admin action'),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); toast.success('Agency suspended'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const unsuspendMut = useMutation({
    mutationFn: (id: string) => unsuspendAgency(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); toast.success('Agency reinstated'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: any) => updateAdminAgency(id, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); toast.success('Agency updated'); setEditId(null); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const createMut = useMutation({
    mutationFn: (d: any) => createAdminAgency(d),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); toast.success('Agency created'); setShowCreate(false); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const bulkSuspendMut = useMutation({
    mutationFn: ({ ids, reason }: { ids: string[]; reason: string }) => bulkSuspendAgencies(ids, reason),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); setSelected(new Set()); toast.success(`${data.suspended} agencies suspended`); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const bulkUnsuspendMut = useMutation({
    mutationFn: (ids: string[]) => bulkUnsuspendAgencies(ids),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ['admin-agencies'] }); setSelected(new Set()); toast.success(`${data.unsuspended} agencies reinstated`); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const toggleSelect = (id: string) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const toggleSelectAll = () => {
    const agencies = data?.results ?? [];
    if (selected.size === agencies.length) { setSelected(new Set()); } else { setSelected(new Set(agencies.map((a: any) => a.id))); }
  };

  const executeBulkAction = () => {
    const ids = Array.from(selected);
    if (ids.length === 0) { toast.error('No agencies selected'); return; }
    if (bulkAction === 'suspend') bulkSuspendMut.mutate({ ids, reason: 'Admin bulk action' });
    else if (bulkAction === 'unsuspend') bulkUnsuspendMut.mutate(ids);
    setBulkAction('');
  };

  const [form, setForm] = useState({ name: '', slug: '', plan: 'starter' });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-500">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="Agency Management" subtitle="Oversee all registered agencies">
      <div className="page-container space-y-4">
        <div className="card p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-500" />
            <input className="pl-8 input-sm w-full" placeholder="Search agencies..." value={filters.search} onChange={e => setFilters(p => ({ ...p, search: e.target.value, page: '1' }))} />
          </div>
          <select className="input-sm" value={filters.status} onChange={e => setFilters(p => ({ ...p, status: e.target.value, page: '1' }))}>
            <option value="">All status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="inactive">Inactive</option>
          </select>
          {isSuperAdmin && <Button variant="secondary" size="sm" onClick={() => setShowCreate(!showCreate)}><Plus className="w-3.5 h-3.5 mr-1" />New Agency</Button>}
          <span className="text-xs text-slate-500 ml-auto">{data?.total ?? 0} agencies</span>
        </div>

        {/* Bulk Action Bar */}
        {selected.size > 0 && (
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-teal-800">{selected.size} selected</span>
            <select
              className="px-3 py-1.5 rounded-lg border border-teal-200 text-sm bg-white focus:outline-none"
              value={bulkAction}
              onChange={e => setBulkAction(e.target.value)}
            >
              <option value="">Choose action…</option>
              <option value="suspend">Suspend</option>
              <option value="unsuspend">Reinstate</option>
            </select>
            <button
              className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50"
              disabled={!bulkAction || bulkSuspendMut.isPending || bulkUnsuspendMut.isPending}
              onClick={executeBulkAction}
            >
              {bulkSuspendMut.isPending || bulkUnsuspendMut.isPending ? 'Processing…' : 'Apply'}
            </button>
            <button className="px-3 py-1.5 rounded-lg text-sm text-slate-500 hover:bg-white" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        )}

        {/* Create / Edit form */}
        {(showCreate || editId) && (
          <div className="card p-4 border-2 border-teal/20">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">{editId ? 'Edit Agency' : 'Create Agency'}</h3>
            <div className="flex flex-wrap gap-2">
              <input className="input-sm flex-1 min-w-[140px]" placeholder="Agency name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              <input className="input-sm w-32" placeholder="Slug" value={form.slug} onChange={e => setForm(f => ({ ...f, slug: e.target.value }))} />
              <select className="input-sm w-28" value={form.plan} onChange={e => setForm(f => ({ ...f, plan: e.target.value }))}>
                <option value="starter">Starter</option><option value="growth">Growth</option><option value="enterprise">Enterprise</option>
              </select>
              <Button size="sm" onClick={() => { if (editId) updateMut.mutate({ id: editId, data: form }); else createMut.mutate(form); setForm({ name: '', slug: '', plan: 'starter' }); }}>
                {editId ? 'Save' : 'Create'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => { setShowCreate(false); setEditId(null); setForm({ name: '', slug: '', plan: 'starter' }); }}>Cancel</Button>
            </div>
          </div>
        )}

        {isLoading ? <Spinner /> : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500 uppercase">
                  <th className="py-3 px-3 font-medium w-10">
                    <button onClick={toggleSelectAll} className="text-slate-500 hover:text-teal-600">
                      {selected.size === (data?.results?.length ?? 0) && (data?.results?.length ?? 0) > 0 ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                    </button>
                  </th>
                  <th className="py-3 px-3 font-medium">Name</th>
                  <th className="py-3 px-3 font-medium">Slug</th>
                  <th className="py-3 px-3 font-medium">Plan</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Members</th>
                  <th className="py-3 px-3 font-medium">Properties</th>
                  <th className="py-3 px-3 font-medium">Created</th>
                  <th className="py-3 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.results?.map((a: any) => (
                  <tr key={a.id} className="border-b last:border-0 hover:bg-slate-50">
                    <td className="py-3 px-3">
                      <button onClick={() => toggleSelect(a.id)} className="text-slate-500 hover:text-teal-600">
                        {selected.has(a.id) ? <CheckSquare className="w-4 h-4 text-teal-600" /> : <Square className="w-4 h-4" />}
                      </button>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">{a.name}</td>
                    <td className="py-3 px-3 text-slate-500 text-xs font-mono">{a.slug}</td>
                    <td className="py-3 px-3">
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 capitalize">{a.plan}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${a.status === 'active' ? 'bg-green-50 text-green-700' : a.status === 'suspended' ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-500'}`}>{a.status}</span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{a.users ?? '—'}</td>
                    <td className="py-3 px-3 text-slate-600">{a.total ?? '—'}</td>
                    <td className="py-3 px-3 text-slate-500 text-xs">{formatDate(a.createdAt)}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isSuperAdmin && <button className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-600" title="Edit" aria-label={`Edit agency ${a.name}`} onClick={() => { setEditId(a.id); setForm({ name: a.name, slug: a.slug, plan: a.plan }); }}>Edit</button>}
                        {a.status === 'suspended' ? (
                          <button className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-green-600" title="Reinstate" aria-label={`Reinstate agency ${a.name}`} onClick={() => unsuspendMut.mutate(a.id)}><CheckCircle className="w-3.5 h-3.5" /></button>
                        ) : (
                          <button className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-red-600" title="Suspend" aria-label={`Suspend agency ${a.name}`} onClick={() => suspendMut.mutate(a.id)}><XCircle className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!data?.results || data.results.length === 0) && <p className="text-center text-slate-500 py-8">No agencies found</p>}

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
