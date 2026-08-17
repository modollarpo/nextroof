'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Shield, Trash2, RotateCcw, UserCheck, XCircle, ArrowUpDown, MoreVertical } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Button } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { getAdminUsers, updateAdminUserRole, updateAdminUserStatus, resetAdminUserPassword, deleteAdminUser } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { formatDate } from '@/lib/utils';

const ROLE_COLORS: Record<string, string> = {
  super_admin: 'text-purple-600 bg-purple-50 border-purple-200',
  admin: 'text-red-600 bg-red-50 border-red-200',
  agent: 'text-blue-600 bg-blue-50 border-blue-200',
  landlord: 'text-teal-600 bg-teal-50 border-teal-200',
  buyer: 'text-green-600 bg-green-50 border-green-200',
  tenant: 'text-amber-600 bg-amber-50 border-amber-200',
  property_manager: 'text-indigo-600 bg-indigo-50 border-indigo-200',
};

export default function AdminUsersPage() {
  const user = useAuthStore(s => s.user);
  const isSuperAdmin = user?.role === 'super_admin';
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ search: '', role: '', status: '', page: '1', limit: '50' });
  const params: any = {};
  if (filters.search) params.search = filters.search;
  if (filters.role) params.role = filters.role;
  if (filters.status) params.status = filters.status;
  params.page = filters.page; params.limit = filters.limit;

  const { data, isLoading } = useQuery({ queryKey: ['admin-users', params], queryFn: () => getAdminUsers(params) });

  const changeRole = useMutation({
    mutationFn: ({ id, role }: any) => updateAdminUserRole(id, role),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('Role updated'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const changeStatus = useMutation({
    mutationFn: ({ id, status }: any) => updateAdminUserStatus(id, status),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('Status updated'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const resetPw = useMutation({
    mutationFn: (id: string) => resetAdminUserPassword(id, 'Temp@' + Date.now().toString(36).toUpperCase()),
    onSuccess: () => toast.success('Password reset email sent'),
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  const deleteUser = useMutation({
    mutationFn: (id: string) => deleteAdminUser(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); toast.success('User deleted'); },
    onError: (e: any) => toast.error(e?.message || 'Failed'),
  });

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="User Management" subtitle="View and manage all platform users">
      <div className="page-container space-y-4">
        {/* Filters */}
        <div className="card p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
            <input className="pl-8 input-sm w-full" placeholder="Search name or email..." value={filters.search} onChange={e => setFilters(p => ({ ...p, search: e.target.value, page: '1' }))} />
          </div>
          <select className="input-sm" value={filters.role} onChange={e => setFilters(p => ({ ...p, role: e.target.value, page: '1' }))}>
            <option value="">All roles</option>
            {Object.keys(ROLE_COLORS).map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
          </select>
          <select className="input-sm" value={filters.status} onChange={e => setFilters(p => ({ ...p, status: e.target.value, page: '1' }))}>
            <option value="">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <span className="text-xs text-slate-400 ml-auto">{data?.total ?? 0} users</span>
        </div>

        {isLoading ? <Spinner /> : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-slate-500 uppercase">
                  <th className="py-3 px-3 font-medium">Name</th>
                  <th className="py-3 px-3 font-medium">Email</th>
                  <th className="py-3 px-3 font-medium">Role</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Agency</th>
                  <th className="py-3 px-3 font-medium">Joined</th>
                  <th className="py-3 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.results?.map((u: any) => (
                  <tr key={u.id} className="border-b last:border-0 hover:bg-slate-50">
                    <td className="py-3 px-3 font-medium text-slate-900">{(u.firstName && u.lastName) ? u.firstName + ' ' + u.lastName : u.email || '—'}</td>
                    <td className="py-3 px-3 text-slate-600">{u.email}</td>
                    <td className="py-3 px-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${ROLE_COLORS[u.role] || ''}`}>{u.role}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${u.status === 'active' ? 'bg-green-50 text-green-700' : u.status === 'suspended' ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-500'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-600">{u.agency?.name || '—'}</td>
                    <td className="py-3 px-3 text-slate-500 text-xs">{formatDate(u.createdAt)}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isSuperAdmin && (
                          <select className="text-xs border rounded px-1 py-0.5" defaultValue="" aria-label={`Change role for ${u.name || u.email}`} onChange={e => { if (e.target.value) changeRole.mutate({ id: u.id, role: e.target.value }); }}>
                            <option value="" disabled>Role</option>
                            {Object.keys(ROLE_COLORS).map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                        )}
                        <button className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-amber-600" title="Reset password" aria-label={`Reset password for ${u.name || u.email}`} onClick={() => resetPw.mutate(u.id)}><RotateCcw className="w-3.5 h-3.5" /></button>
                        {u.status === 'active' ? (
                          <button className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-red-600" title="Suspend" aria-label={`Suspend ${u.name || u.email}`} onClick={() => changeStatus.mutate({ id: u.id, status: 'suspended' })}><XCircle className="w-3.5 h-3.5" /></button>
                        ) : (
                          <button className="p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-green-600" title="Reactivate" aria-label={`Reactivate ${u.name || u.email}`} onClick={() => changeStatus.mutate({ id: u.id, status: 'active' })}><UserCheck className="w-3.5 h-3.5" /></button>
                        )}
                        {isSuperAdmin && (
                          <button className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600" title="Delete" aria-label={`Delete ${u.name || u.email}`} onClick={() => { if (confirm('Delete this user permanently?')) deleteUser.mutate(u.id); }}><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!data?.results || data.results.length === 0) && <p className="text-center text-slate-400 py-8">No users found</p>}

            {/* Pagination */}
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
