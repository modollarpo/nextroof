'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Camera, Plus, CheckCircle, AlertTriangle, Clock, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { EmptyState, PageHeader } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  move_in:    { label: 'Move-in',    color: 'badge-green'  },
  move_out:   { label: 'Move-out',   color: 'badge-red'    },
  periodic:   { label: 'Periodic',   color: 'badge-blue'   },
  complaint:  { label: 'Complaint',  color: 'badge-amber'  },
  maintenance:{ label: 'Maintenance',color: 'badge-purple' },
};

export default function InspectionsPage() {
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ propertyId: '', tenancyId: '', inspectionType: 'periodic', scheduledAt: '', notes: '' });

  const { data, isLoading, error } = useQuery({
    queryKey: ['inspections'],
    queryFn: () => api.get('/properties/inspections?limit=40').then(r => r.data),
    staleTime: 60_000,
  });

  const inspections: any[] = data?.results ?? [];

  const create = useMutation({
    mutationFn: () => api.post('/properties/inspections', form),
    onSuccess: () => { toast.success('Inspection scheduled'); qc.invalidateQueries({ queryKey: ['inspections'] }); setShowNew(false); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed'),
  });

  if (error) return <DashboardShell title="Inspections" subtitle="Schedule and track property condition inspections"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  return (
    <DashboardShell title="Inspections" subtitle="Schedule and track property condition inspections">
      <div className="page-container space-y-6">
        <PageHeader actions={<button onClick={() => setShowNew(v => !v)} className="btn-teal btn-sm gap-2"><Plus className="w-4 h-4" />Schedule Inspection</button>}>
          <div className="flex gap-4 text-sm text-slate-500">
            {[['scheduled', 'blue'], ['completed', 'green'], ['overdue', 'red']].map(([s, c]) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full bg-${c}-500`} />
                {inspections.filter((i: any) => i.status === s).length} {s}
              </span>
            ))}
          </div>
        </PageHeader>

        {showNew && (
          <div className="card p-5 space-y-4 border-2 border-teal-200">
            <h3 className="font-bold text-slate-900">New Inspection</h3>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Property ID</label><input className="input w-full" value={form.propertyId} onChange={e => setForm(f => ({ ...f, propertyId: e.target.value }))} /></div>
              <div><label className="label">Tenancy ID</label><input className="input w-full" value={form.tenancyId} onChange={e => setForm(f => ({ ...f, tenancyId: e.target.value }))} /></div>
              <div>
                <label className="label">Type</label>
                <select className="select w-full" value={form.inspectionType} onChange={e => setForm(f => ({ ...f, inspectionType: e.target.value }))}>
                  {Object.entries(TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <div><label className="label">Date & Time</label><input type="datetime-local" className="input w-full" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} /></div>
            </div>
            <div><label className="label">Notes</label><textarea className="input w-full min-h-[80px] resize-none" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
            <div className="flex gap-2">
              <button onClick={() => create.mutate()} disabled={create.isPending} className="btn-teal gap-2">
                {create.isPending && <Loader2 className="w-4 h-4 animate-spin" />}Schedule
              </button>
              <button onClick={() => setShowNew(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
        ) : inspections.length === 0 ? (
          <EmptyState icon={<ClipboardCheck className="w-8 h-8" />} title="No inspections yet" description="Schedule move-in, periodic and move-out inspections to maintain property standards." />
        ) : (
          <div className="space-y-3">
            {inspections.map((ins: any) => {
              const typeCfg = TYPE_CONFIG[ins.inspectionType] ?? { label: ins.inspectionType, color: 'badge-slate' };
              return (
                <div key={ins.id} className="card p-4 flex items-center gap-4 flex-wrap">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${ins.status === 'completed' ? 'bg-green-50' : ins.status === 'overdue' ? 'bg-red-50' : 'bg-blue-50'}`}>
                    {ins.status === 'completed' ? <CheckCircle className="w-6 h-6 text-green-500" /> : ins.status === 'overdue' ? <AlertTriangle className="w-6 h-6 text-red-500" /> : <Clock className="w-6 h-6 text-blue-500" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-900">{ins.property?.addressLine1 ?? 'Property'}</p>
                      <span className={`badge ${typeCfg.color}`}>{typeCfg.label}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1">
                      {ins.scheduledAt ? new Date(ins.scheduledAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Date TBC'}
                      {ins.inspector && ` · ${ins.inspector}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {ins.reportUrl && <a href={ins.reportUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm gap-1.5"><Camera className="w-3.5 h-3.5" />View Report</a>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
