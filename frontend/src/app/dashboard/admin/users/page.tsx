'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Shield, Trash2, RotateCcw, UserCheck, XCircle,
  Users, UserCircle, ChevronDown
} from 'lucide-react';
import Image from 'next/image';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner } from '@/components/ui/index';
import { toast } from 'react-hot-toast';
import { getAdminUsers, updateAdminUserRole, updateAdminUserStatus, resetAdminUserPassword, deleteAdminUser } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { formatDate } from '@/lib/utils';

const ROLE_COLORS: Record<string, { bg: string; text: string }> = {
  super_admin:    { bg: 'bg-purple-50',  text: 'text-purple-700' },
  admin:          { bg: 'bg-red-50',     text: 'text-red-700' },
  agent:          { bg: 'bg-blue-50',    text: 'text-blue-700' },
  landlord:       { bg: 'bg-teal-50',    text: 'text-teal-700' },
  buyer:          { bg: 'bg-green-50',   text: 'text-green-700' },
  tenant:         { bg: 'bg-amber-50',   text: 'text-amber-700' },
  property_manager: { bg: 'bg-indigo-50', text: 'text-indigo-700' },
};

const ROLES = Object.keys(ROLE_COLORS);

export default function AdminUsersPage() {
  const user = useAuthStore(s => s.user);
  const isSuperAdmin = user?.role === 'super_admin';
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ search: '', role: '', status: '', page: '1', limit: '50' });
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const params: any = {};
  if (filters.search) params.search = filters.search;
  if (filters.role) params.role = filters.role;
  if (filters.status) params.status = filters.status;
  params.page = filters.page;
  params.limit = filters.limit;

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

  if (!['admin', 'super_admin'].includes(user?.role ?? '')) {
    return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;
  }

  const results: any[] = data?.results ?? [];
  const total: number = data?.total ?? 0;

  return (
    <DashboardShell title="User Management" subtitle="View and manage all platform users">
      <div className="px-4 lg:px-6 py-6 max-w-[1400px] mx-auto space-y-5">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Users', value: total, color: 'text-slate-800', icon: Users },
            { label: 'Active', value: results.filter(u => u.status === 'active').length, color: 'text-emerald-600', icon: UserCheck },
            { label: 'Suspended', value: results.filter(u => u.status === 'suspended').length, color: 'text-red-600', icon: XCircle },
            { label: 'Agents', value: results.filter(u => u.role === 'agent').length, color: 'text-blue-600', icon: Shield },
            { label: 'Landlords', value: results.filter(u => u.role === 'landlord').length, color: 'text-teal-600', icon: UserCircle },
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2 mb-1">
                <stat.icon className="w-3.5 h-3.5 text-slate-400" />
                <p className="text-[11px] text-slate-500 uppercase font-medium">{stat.label}</p>
              </div>
              <p className={`text-xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              className="pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm w-full focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              placeholder="Search name or email…"
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value, page: '1' }))}
            />
          </div>
          <select
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            value={filters.role}
            onChange={e => setFilters(f => ({ ...f, role: e.target.value, page: '1' }))}
          >
            <option value="">All Roles</option>
            {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
          </select>
          <select
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            value={filters.status}
            onChange={e => setFilters(f => ({ ...f, status: e.target.value, page: '1' }))}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
          <span className="text-xs text-slate-400 ml-auto">{total} users</span>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : results.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-16 text-center">
            <Users className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <h3 className="text-base font-semibold text-slate-800 mb-1">No users found</h3>
            <p className="text-sm text-slate-500">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Table header */}
            <div className="hidden lg:grid grid-cols-[2fr_2fr_100px_90px_120px_100px_120px] gap-3 items-center px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <div>User</div>
              <div>Email</div>
              <div>Role</div>
              <div>Status</div>
              <div>Agency</div>
              <div>Joined</div>
              <div className="text-right">Actions</div>
            </div>

            {/* Rows */}
            {results.map((u: any) => {
              const roleColor = ROLE_COLORS[u.role] ?? { bg: 'bg-slate-50', text: 'text-slate-600' };
              return (
                <div key={u.id} className="group grid grid-cols-1 lg:grid-cols-[2fr_2fr_100px_90px_120px_100px_120px] gap-3 items-center px-4 py-3 border-b border-slate-100 hover:bg-slate-50/80 transition-colors">
                  {/* User */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-blue-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {u.firstName?.[0]}{u.lastName?.[0] || u.email?.[0]?.toUpperCase()}
                    </div>
                    <p className="text-sm font-semibold text-slate-800 truncate">
                      {u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : u.email || '—'}
                    </p>
                  </div>

                  {/* Email */}
                  <p className="text-sm text-slate-600 truncate">{u.email}</p>

                  {/* Role */}
                  <div>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${roleColor.bg} ${roleColor.text}`}>
                      {u.role?.replace(/_/g, ' ')}
                    </span>
                  </div>

                  {/* Status */}
                  <div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                      u.status === 'active' ? 'bg-emerald-50 text-emerald-700' :
                      u.status === 'suspended' ? 'bg-red-50 text-red-700' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {u.status}
                    </span>
                  </div>

                  {/* Agency */}
                  <p className="text-xs text-slate-600 truncate">{u.agency?.name || '—'}</p>

                  {/* Date */}
                  <p className="text-[11px] text-slate-400">{formatDate(u.createdAt)}</p>

                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1">
                    {isSuperAdmin && (
                      <select
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-teal-500"
                        defaultValue=""
                        onChange={e => { if (e.target.value) changeRole.mutate({ id: u.id, role: e.target.value }); }}
                      >
                        <option value="" disabled>Role</option>
                        {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                    )}
                    <button
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                      title="Reset password"
                      onClick={() => resetPw.mutate(u.id)}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    {u.status === 'active' ? (
                      <button
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Suspend"
                        onClick={() => changeStatus.mutate({ id: u.id, status: 'suspended' })}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        className="p-1.5 rounded-lg text-slate-400 hover:text-green-600 hover:bg-green-50 transition-colors"
                        title="Reactivate"
                        onClick={() => changeStatus.mutate({ id: u.id, status: 'active' })}
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isSuperAdmin && (
                      <button
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        title="Delete"
                        onClick={() => { if (confirm('Delete this user permanently?')) deleteUser.mutate(u.id); }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {(() => {
          const tp = Math.ceil(total / parseInt(filters.limit));
          return tp > 1 && (
            <div className="flex items-center justify-center gap-1">
              {Array.from({ length: Math.min(tp, 10) }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => setFilters(f => ({ ...f, page: String(p) }))}
                  className={`w-8 h-8 text-xs rounded-lg transition-colors ${String(p) === filters.page ? 'bg-teal-500 text-white' : 'hover:bg-slate-100 text-slate-600'}`}
                >{p}</button>
              ))}
            </div>
          );
        })()}
      </div>
    </DashboardShell>
  );
}
