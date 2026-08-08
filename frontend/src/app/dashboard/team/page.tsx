'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Mail, Shield, Edit, Trash2, Loader2, CheckCircle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState, PageHeader } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const ROLES = ['agent', 'senior_agent', 'property_manager', 'accountant', 'compliance_officer', 'admin'];

export default function TeamPage() {
  const qc = useQueryClient();
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'agent', firstName: '', lastName: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['team'],
    queryFn: () => api.get('/admin/team').then(r => r.data),
    staleTime: 60_000,
  });
  const members: any[] = data?.results ?? [];

  const invite = useMutation({
    mutationFn: () => api.post('/admin/team/invite', form),
    onSuccess: () => { toast.success(`Invitation sent to ${form.email}`); qc.invalidateQueries({ queryKey: ['team'] }); setShowInvite(false); setForm({ email: '', role: 'agent', firstName: '', lastName: '' }); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to send invite'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/team/${id}`),
    onSuccess: () => { toast.success('Team member removed'); qc.invalidateQueries({ queryKey: ['team'] }); },
  });

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.patch(`/admin/team/${id}/role`, { role }),
    onSuccess: () => { toast.success('Role updated'); qc.invalidateQueries({ queryKey: ['team'] }); },
  });

  return (
    <DashboardShell title="Team" subtitle="Manage agency members, roles and permissions">
      <div className="page-container space-y-6">
        <PageHeader subtitle={`${members.length} team member${members.length !== 1 ? 's' : ''}`} actions={<button onClick={() => setShowInvite(v => !v)} className="btn-teal btn-sm gap-2"><Plus className="w-4 h-4" />Invite Member</button>} />

        {showInvite && (
          <div className="card p-5 space-y-4 border-2 border-teal-200">
            <h3 className="font-bold text-slate-900">Invite Team Member</h3>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">First Name</label><input className="input w-full" value={form.firstName} onChange={e => setForm(f => ({ ...f, firstName: e.target.value }))} /></div>
              <div><label className="label">Last Name</label><input className="input w-full" value={form.lastName} onChange={e => setForm(f => ({ ...f, lastName: e.target.value }))} /></div>
              <div><label className="label">Email</label><input type="email" className="input w-full" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
              <div>
                <label className="label">Role</label>
                <select className="select w-full" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => invite.mutate()} disabled={invite.isPending || !form.email} className="btn-teal gap-2">
                {invite.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}Send Invitation
              </button>
              <button onClick={() => setShowInvite(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}</div>
        ) : members.length === 0 ? (
          <EmptyState icon={<Users className="w-8 h-8" />} title="No team members yet" description="Invite agents, managers and accountants to collaborate on your nextroof workspace." />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {['Member', 'Role', 'Status', 'Listings', 'Joined', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {members.map((m: any) => (
                  <tr key={m.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-navy to-teal-600 flex items-center justify-center text-white text-sm font-bold">
                          {(m.firstName?.[0] ?? m.email[0]).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{m.firstName ? `${m.firstName} ${m.lastName}` : m.email}</p>
                          <p className="text-xs text-slate-400">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select value={m.role} onChange={e => updateRole.mutate({ id: m.id, role: e.target.value })} className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-600">
                        {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3"><Badge color={m.status === 'active' ? 'green' : m.status === 'invited' ? 'amber' : 'slate'}>{m.status}</Badge></td>
                    <td className="px-4 py-3 font-mono text-slate-600">{m.listingCount ?? 0}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{m.createdAt ? new Date(m.createdAt).toLocaleDateString('en-GB') : '—'}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => { if (confirm('Remove this team member?')) remove.mutate(m.id); }} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
