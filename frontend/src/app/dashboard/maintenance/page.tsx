'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wrench, Plus, Clock, CheckCircle, AlertTriangle, ChevronRight, X, Loader2, Camera } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { EmptyState, PageHeader, QueryBoundary, CardSkeleton } from '@/components/ui/index';
import { getMaintenanceRequests, raiseMaintenance } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const CATEGORIES = [
  { value: 'plumbing',     label: 'Plumbing',        emoji: '' },
  { value: 'electrical',   label: 'Electrical',      emoji: '' },
  { value: 'heating',      label: 'Heating / Boiler', emoji: '' },
  { value: 'appliance',    label: 'Appliance',       emoji: '' },
  { value: 'structural',   label: 'Structural',      emoji: '' },
  { value: 'damp_mould',   label: 'Damp / Mould',    emoji: '' },
  { value: 'pest',         label: 'Pest Control',    emoji: '' },
  { value: 'security',     label: 'Security / Locks', emoji: '' },
  { value: 'other',        label: 'Other',           emoji: '' },
];

const PRIORITY = [
  { value: 'emergency', label: 'Emergency',  desc: 'Immediate risk to safety or property', color: 'text-red-700 bg-red-50 border-red-200' },
  { value: 'urgent',    label: 'Urgent',     desc: 'Needs fixing within 24–48 hours',      color: 'text-orange-700 bg-orange-50 border-orange-200' },
  { value: 'routine',   label: 'Routine',    desc: 'Can wait up to 2 weeks',               color: 'text-blue-700 bg-blue-50 border-blue-200' },
];

const STATUS_CONFIG: Record<string, { label: string; icon: any; class: string }> = {
  open:        { label: 'Open',        icon: Clock,        class: 'badge-blue' },
  in_progress: { label: 'In Progress', icon: Wrench,       class: 'badge-amber' },
  resolved:    { label: 'Resolved',    icon: CheckCircle,  class: 'badge-green' },
  escalated:   { label: 'Escalated',   icon: AlertTriangle,class: 'badge-red'  },
};

export default function MaintenancePage() {
  const qc = useQueryClient();
  const [showForm, setShowForm]     = useState(false);
  const [step, setStep]             = useState<'category'|'detail'|'priority'|'confirm'|'done'>('category');
  const [form, setForm]             = useState({ category: '', title: '', description: '', priority: '' });
  const [filter, setFilter]         = useState<string>('all');

  const resetForm = () => {
    setShowForm(false);
    setStep('category');
    setForm({ category: '', title: '', description: '', priority: '' });
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('new') === '1') {
      setShowForm(true);
    }
  }, []);

  const query = useQuery({
    queryKey: ['maintenance-requests'],
    queryFn: () => getMaintenanceRequests(),
    staleTime: 30_000,
  });

  const { mutate: submitRequest, isPending: submitting } = useMutation({
    mutationFn: () => raiseMaintenance({
      category:    form.category,
      title:       form.title,
      description: form.description,
      priority:    form.priority,
    }),
    onSuccess: () => {
      setStep('done');
      qc.invalidateQueries({ queryKey: ['maintenance-requests'] });
    },
    onError: () => toast.error('Failed to submit. Please try again.'),
  });

  const getRef = (req: any) => req.reference ?? req.ref ?? `MNT-${(req.id ?? '').slice(0, 6).toUpperCase()}`;

  return (
    <DashboardShell title="Maintenance" subtitle="Report and track repair requests">
      <div className="page-container max-w-2xl">
        <PageHeader 
          subtitle="Manage maintenance requests" 
          actions={<button onClick={() => setShowForm(true)} className="btn-teal btn-sm gap-2"><Plus className="w-4 h-4" /> New Request</button>} 
        />

        <QueryBoundary
          query={query}
          loadingFallback={<CardSkeleton count={3} />}
          isEmpty={(data: any) => !(data?.results || data)?.length}
          emptyFallback={
            <EmptyState icon={<Wrench className="w-8 h-8" />} title="No requests here" description="Submit a new maintenance request and we'll get it sorted." />
          }
        >
          {(data: any) => {
            const requests: any[] = data?.results ?? data ?? [];
            const filtered = filter === 'all' ? requests : requests.filter((r: any) => r.status === filter);
            const activeCount = requests.filter((r: any) => r.status !== 'resolved').length;

            return (
              <>
                <div className="tabs-scroll mb-5">
                  {[
                    { key: 'all',        label: 'All',         count: requests.length },
                    { key: 'open',       label: 'Open',        count: requests.filter((r:any)=>r.status==='open').length },
                    { key: 'in_progress',label: 'In Progress', count: requests.filter((r:any)=>r.status==='in_progress').length },
                    { key: 'resolved',   label: 'Resolved',    count: requests.filter((r:any)=>r.status==='resolved').length },
                  ].map(t => (
                    <button key={t.key} onClick={() => setFilter(t.key)}
                      className={filter === t.key ? 'tab-scroll-active' : 'tab-scroll'}>
                      {t.label}
                      {t.count > 0 && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ml-1 ${filter===t.key ? 'bg-teal-100 text-teal-700' : 'bg-[rgb(var(--surface-muted))] text-[rgb(var(--text-secondary))]'}`}>
                          {t.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="space-y-3">
                  {filtered.length === 0 ? (
                    <EmptyState icon={<Wrench className="w-8 h-8" />} title="No requests found" description="No requests match your current filter." />
                  ) : (
                    filtered.map((req: any) => {
                      const cat        = CATEGORIES.find(c => c.value === req.category);
                      const status     = STATUS_CONFIG[req.status] ?? STATUS_CONFIG.open;
                      const StatusIcon = status.icon;
                      const borderCol  = req.priority === 'emergency' ? 'border-red-200' : req.priority === 'urgent' ? 'border-orange-200' : 'border-[rgb(var(--border))]';
                      return (
                        <div key={req.id} className={`card p-4 border ${borderCol} cursor-pointer hover:shadow-md transition-all`}>
                          <div className="flex items-start gap-3">
                            <div className="text-2xl flex-shrink-0 mt-0.5">{cat?.emoji ?? ''}</div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-[rgb(var(--text-primary))] text-sm leading-tight">{req.title}</p>
                                <span className={`badge ${status.class} flex-shrink-0 gap-1`}>
                                  <StatusIcon className="w-3 h-3" />{status.label}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                                <span className="text-xs text-[rgb(var(--text-secondary))]">{getRef(req)}</span>
                                <span className="text-xs text-[rgb(var(--text-faint))]">·</span>
                                <span className="text-xs text-[rgb(var(--text-secondary))] capitalize">{cat?.label ?? req.category}</span>
                                <span className="text-xs text-[rgb(var(--text-faint))]">·</span>
                                <span className="text-xs text-[rgb(var(--text-secondary))]">
                                  {req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-GB', { day:'numeric', month:'short' }) : req.created ?? '—'}
                                </span>
                              </div>
                              {req.contractorName && (
                                <p className="text-xs text-teal-700 font-medium mt-1.5">Assigned to: {req.contractorName}</p>
                              )}
                            </div>
                            <ChevronRight className="w-4 h-4 text-[rgb(var(--text-faint))] flex-shrink-0 mt-1" />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            );
          }}
        </QueryBoundary>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={e => { if(e.target===e.currentTarget) resetForm(); }}>
          <div className="modal">
            <div className="modal-drag-handle" />

            <div className="flex items-center justify-between px-5 pb-4">
              <h2 className="font-bold text-[rgb(var(--text-primary))]">
                {step === 'category' ? 'What needs fixing?' :
                 step === 'detail'   ? 'Tell us more' :
                 step === 'priority' ? 'How urgent is this?' :
                 step === 'confirm'  ? 'Review & Submit' : 'Request Submitted'}
              </h2>
              <button onClick={resetForm} className="p-1.5 text-[rgb(var(--text-secondary))] hover:text-[rgb(var(--text-primary))] rounded-lg hover:bg-[rgb(var(--surface-muted))]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pb-8">
              {step === 'category' && (
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map(cat => (
                    <button key={cat.value} onClick={() => { setForm(f=>({...f,category:cat.value})); setStep('detail'); }}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all press-scale ${form.category===cat.value ? 'border-teal-500 bg-teal-50' : 'border-[rgb(var(--border))] hover:border-[rgb(var(--border-strong))] bg-white'}`}>
                      <span className="text-2xl">{cat.emoji}</span>
                      <span className="text-xs font-medium text-[rgb(var(--text-primary))] text-center leading-tight">{cat.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {step === 'detail' && (
                <div className="space-y-4">
                  <div>
                    <label className="label">Short title</label>
                    <input className="input" placeholder="e.g. Boiler not heating water"
                      value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))} />
                  </div>
                  <div>
                    <label className="label">Description <span className="text-[rgb(var(--text-faint))] font-normal">(optional)</span></label>
                    <textarea className="input min-h-[80px]" placeholder="Describe the problem in detail — when it started, what you've already tried…"
                      value={form.description} onChange={e => setForm(f=>({...f,description:e.target.value}))} />
                  </div>
                  <div>
                    <label className="label">Photos <span className="text-[rgb(var(--text-faint))] font-normal">(optional)</span></label>
                    <button className="w-full border-2 border-dashed border-[rgb(var(--border))] rounded-xl p-5 flex flex-col items-center gap-2 text-[rgb(var(--text-secondary))] hover:border-teal-400 hover:text-teal-500 transition-colors">
                      <Camera className="w-6 h-6" />
                      <span className="text-sm font-medium">Tap to add photos</span>
                      <span className="text-xs">Helps contractors diagnose faster</span>
                    </button>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button onClick={() => setStep('category')} className="btn-secondary flex-1">Back</button>
                    <button onClick={() => setStep('priority')} disabled={!form.title.trim()} className="btn-teal flex-1">Continue</button>
                  </div>
                </div>
              )}

              {step === 'priority' && (
                <div className="space-y-3">
                  {PRIORITY.map(p => (
                    <button key={p.value} onClick={() => { setForm(f=>({...f,priority:p.value})); setStep('confirm'); }}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all press-scale ${form.priority===p.value ? 'border-teal-500 bg-teal-50' : `border ${p.color}`}`}>
                      <p className="font-semibold text-sm">{p.label}</p>
                      <p className="text-xs opacity-70 mt-0.5">{p.desc}</p>
                    </button>
                  ))}
                  <button onClick={() => setStep('detail')} className="btn-secondary w-full mt-2">Back</button>
                </div>
              )}

              {step === 'confirm' && (
                <div className="space-y-4">
                  <div className="card p-4 space-y-2.5">
                    {[
                      { label: 'Category',    value: CATEGORIES.find(c=>c.value===form.category)?.label },
                      { label: 'Issue',       value: form.title },
                      { label: 'Priority',    value: PRIORITY.find(p=>p.value===form.priority)?.label },
                      { label: 'Description', value: form.description || '—' },
                    ].map(row => (
                      <div key={row.label} className="flex gap-3 text-sm">
                        <span className="text-[rgb(var(--text-secondary))] w-24 flex-shrink-0">{row.label}</span>
                        <span className="font-medium text-[rgb(var(--text-primary))]">{row.value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-[rgb(var(--text-secondary))]">By submitting, your landlord and property manager will be notified immediately. Emergency requests trigger an automated call.</p>
                  <div className="flex gap-3">
                    <button onClick={() => setStep('priority')} className="btn-secondary flex-1">Back</button>
                    <button onClick={() => submitRequest()} disabled={submitting} className="btn-teal flex-1 gap-2">
                      {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting…</> : 'Submit Request'}
                    </button>
                  </div>
                </div>
              )}

              {step === 'done' && (
                <div className="text-center py-6">
                  <div className="w-16 h-16 rounded-full bg-green-50 border-2 border-green-200 flex items-center justify-center mx-auto mb-4">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="font-bold text-[rgb(var(--text-primary))] mb-1">Request Submitted</h3>
                  <p className="text-sm text-[rgb(var(--text-secondary))] mb-2">Reference: <span className="font-mono font-medium text-[rgb(var(--text-primary))]">MNT-005</span></p>
                  <p className="text-sm text-[rgb(var(--text-secondary))] mb-6">Your landlord has been notified and will respond within 24 hours.</p>
                  <button onClick={resetForm} className="btn-primary w-full">Done</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
