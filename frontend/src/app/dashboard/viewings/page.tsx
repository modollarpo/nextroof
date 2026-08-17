'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, MapPin, User, Plus, CheckCircle, XCircle, Phone, MessageSquare, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import Link from 'next/link';

const STATUS_CONFIG: Record<string, { color: string; label: string }> = {
  scheduled:  { color: 'badge-blue',   label: 'Scheduled'  },
  confirmed:  { color: 'badge-teal',   label: 'Confirmed'  },
  completed:  { color: 'badge-green',  label: 'Completed'  },
  cancelled:  { color: 'badge-red',    label: 'Cancelled'  },
  no_show:    { color: 'badge-amber',  label: 'No Show'    },
  rescheduled:{ color: 'badge-purple', label: 'Rescheduled'},
};

export default function ViewingsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ propertyId: '', leadId: '', scheduledAt: '', notes: '' });

  const { data, isLoading } = useQuery({
    queryKey: ['viewings', tab],
    queryFn: () => api.get(`/crm/viewings?filter=${tab}&limit=50`).then(r => r.data),
    staleTime: 30_000,
  });
  const viewings: any[] = Array.isArray(data) ? data : data?.results ?? [];

  const create = useMutation({
    mutationFn: () => api.post('/crm/viewings', form),
    onSuccess: () => { toast.success('Viewing scheduled'); qc.invalidateQueries({ queryKey: ['viewings'] }); setShowNew(false); setForm({ propertyId: '', leadId: '', scheduledAt: '', notes: '' }); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to schedule'),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/crm/viewings/${id}/status`, { status }),
    onSuccess: () => { toast.success('Status updated'); qc.invalidateQueries({ queryKey: ['viewings'] }); },
  });

  return (
    <DashboardShell title="Viewings" subtitle="Manage all property viewings and attendance">
      <div className="page-container space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex gap-1">
            {(['upcoming', 'past', 'all'] as const).map(t => (
              <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${tab === t ? 'bg-teal-600 text-white' : 'text-slate-500 hover:bg-slate-100'}`}>{t}</button>
            ))}
          </div>
          <button onClick={() => setShowNew(v => !v)} className="btn-teal btn-sm gap-2">
            <Plus className="w-4 h-4" /> Schedule Viewing
          </button>
        </div>

        {showNew && (
          <div className="card p-5 space-y-4 border-2 border-teal-200">
            <h3 className="font-bold text-slate-900">New Viewing</h3>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Property ID</label><input className="input w-full" value={form.propertyId} onChange={e => setForm(f => ({ ...f, propertyId: e.target.value }))} /></div>
              <div><label className="label">Lead ID</label><input className="input w-full" value={form.leadId} onChange={e => setForm(f => ({ ...f, leadId: e.target.value }))} /></div>
              <div><label className="label">Date & Time</label><input type="datetime-local" className="input w-full" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} /></div>
              <div><label className="label">Notes</label><input className="input w-full" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => create.mutate()} disabled={create.isPending || !form.propertyId || !form.leadId || !form.scheduledAt} className="btn-teal gap-2">
                {create.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Schedule
              </button>
              <button onClick={() => setShowNew(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
        ) : viewings.length === 0 ? (
          <EmptyState icon={<Calendar className="w-8 h-8" />} title="No viewings" description="Schedule viewings to start tracking attendance and converting leads." />
        ) : (
          <div className="space-y-3">
            {viewings.map((v: any) => {
              const cfg = STATUS_CONFIG[v.status] ?? STATUS_CONFIG.scheduled;
              const dt = new Date(v.scheduledAt);
              return (
                <div key={v.id} className="card p-4 flex items-start gap-4 flex-wrap">
                  <div className="w-14 h-14 rounded-xl bg-blue-50 border border-blue-100 flex flex-col items-center justify-center flex-shrink-0">
                    <span className="text-xs font-bold text-blue-600">{dt.toLocaleDateString('en-GB', { month: 'short' })}</span>
                    <span className="text-lg font-extrabold text-blue-900 leading-none">{dt.getDate()}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-semibold text-slate-900">{v.property?.addressLine1 ?? 'Property'}</p>
                        <p className="text-sm text-slate-500">{v.property?.city}</p>
                      </div>
                      <span className={`badge ${cfg.color}`}>{cfg.label}</span>
                    </div>
                    <div className="flex flex-wrap gap-4 mt-2 text-sm text-slate-500">
                      <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                      <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" />{v.lead?.name ?? v.leadId}</span>
                      {v.notes && <span className="flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5" />{v.notes}</span>}
                    </div>
                  </div>
                  {v.status === 'scheduled' && (
                    <div className="flex gap-2">
                      <button onClick={() => updateStatus.mutate({ id: v.id, status: 'confirmed' })} className="btn-teal btn-sm gap-1"><CheckCircle className="w-3.5 h-3.5" />Confirm</button>
                      <button onClick={() => updateStatus.mutate({ id: v.id, status: 'cancelled' })} className="btn-secondary btn-sm gap-1"><XCircle className="w-3.5 h-3.5" />Cancel</button>
                    </div>
                  )}
                  {v.status === 'confirmed' && (
                    <button onClick={() => updateStatus.mutate({ id: v.id, status: 'completed' })} className="btn-teal btn-sm gap-1"><CheckCircle className="w-3.5 h-3.5" />Mark Complete</button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
