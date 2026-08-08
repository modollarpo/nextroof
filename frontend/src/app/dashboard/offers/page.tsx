'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { DollarSign, Clock, CheckCircle, XCircle, MessageSquare, Plus, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { EmptyState, PageHeader } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const STATUS_CONFIG: Record<string, { color: string; icon: any; label: string }> = {
  submitted:    { color: 'badge-blue',   icon: Clock,         label: 'Submitted'    },
  under_review: { color: 'badge-purple', icon: Clock,         label: 'Under Review' },
  negotiating:  { color: 'badge-amber',  icon: MessageSquare, label: 'Negotiating'  },
  accepted:     { color: 'badge-green',  icon: CheckCircle,   label: 'Accepted'     },
  rejected:     { color: 'badge-red',    icon: XCircle,       label: 'Rejected'     },
  withdrawn:    { color: 'badge-slate',  icon: XCircle,       label: 'Withdrawn'    },
};

const CONDITIONS = ['subject_to_survey','subject_to_finance','vacant_possession','fixtures_included','quick_completion'];

export default function OffersPage() {
  const qc = useQueryClient();
  const user = useAuthStore(s => s.user);
  const searchParams = useSearchParams();
  const propertyFilter = searchParams.get('property');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ propertyId: propertyFilter ?? '', amount: '', message: '', offerType: 'purchase', conditions: [] as string[] });
  const isAgent = ['agent','admin','super_admin','landlord'].includes(user?.role ?? '');

  const { data, isLoading } = useQuery({
    queryKey: ['offers', propertyFilter],
    queryFn: () => api.get(`/crm/offers${propertyFilter ? `?propertyId=${propertyFilter}` : ''}`).then(r => r.data),
    staleTime: 30_000, refetchInterval: 30_000,
  });
  const offers: any[] = data?.results ?? [];

  const submit = useMutation({
    mutationFn: () => api.post('/crm/offers', { propertyId: form.propertyId, amount: parseFloat(form.amount), message: form.message, offerType: form.offerType, conditions: form.conditions }),
    onSuccess: () => { toast.success('Offer submitted!'); qc.invalidateQueries({ queryKey: ['offers'] }); setShowForm(false); },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Submit failed'),
  });

  const accept = useMutation({
    mutationFn: (id: string) => api.patch(`/crm/offers/${id}/status`, { status: 'accepted' }),
    onSuccess: () => { toast.success('Offer accepted!'); qc.invalidateQueries({ queryKey: ['offers'] }); },
  });
  const reject = useMutation({
    mutationFn: (id: string) => api.patch(`/crm/offers/${id}/status`, { status: 'rejected' }),
    onSuccess: () => { toast.success('Offer declined.'); qc.invalidateQueries({ queryKey: ['offers'] }); },
  });

  return (
    <DashboardShell title="Offers" subtitle="Submit and manage property offers in real-time">
      <div className="page-container max-w-3xl space-y-6">
        <PageHeader subtitle={`${offers.length} offer${offers.length !== 1 ? 's' : ''}`} actions={!isAgent ? <button onClick={() => setShowForm(v => !v)} className="btn-teal btn-sm gap-2"><Plus className="w-4 h-4" /> Make Offer</button> : undefined} />

        {showForm && (
          <div className="card p-5 space-y-4 border-2 border-teal-200">
            <h3 className="font-bold text-slate-900">Make an Offer</h3>
            <div>
              <label className="label">Property ID</label>
              <input className="input w-full" value={form.propertyId} onChange={e => setForm(f => ({ ...f, propertyId: e.target.value }))} />
            </div>
            <div>
              <label className="label">Offer type</label>
              <select className="select w-full" value={form.offerType} onChange={e => setForm(f => ({ ...f, offerType: e.target.value }))}>
                <option value="purchase">Purchase offer</option>
                <option value="rental">Rental offer</option>
              </select>
            </div>
            <div>
              <label className="label">Amount (£)</label>
              <input type="number" className="input w-full" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div>
              <label className="label">Message (optional)</label>
              <textarea className="input w-full min-h-[80px] resize-none" value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} />
            </div>
            <div>
              <label className="label">Conditions</label>
              <div className="flex flex-wrap gap-2">
                {CONDITIONS.map(c => (
                  <button key={c} onClick={() => setForm(f => ({ ...f, conditions: f.conditions.includes(c) ? f.conditions.filter(x => x !== c) : [...f.conditions, c] }))}
                    className={`badge cursor-pointer transition-colors ${form.conditions.includes(c) ? 'badge-teal' : 'badge-slate hover:bg-slate-200'}`}>
                    {c.replace(/_/g,' ')}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => submit.mutate()} disabled={!form.propertyId || !form.amount || submit.isPending}
                className="btn-teal flex-1 gap-2">
                {submit.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <DollarSign className="w-4 h-4" />}
                Submit Offer
              </button>
              <button onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}</div>
        ) : offers.length === 0 ? (
          <EmptyState icon={<DollarSign className="w-8 h-8" />} title="No offers yet"
            description={isAgent ? "Offers on your properties appear here in real-time." : "Make an offer on a property to get started."} />
        ) : (
          <div className="space-y-4">
            {offers.map((offer: any) => {
              const cfg = STATUS_CONFIG[offer.status] ?? STATUS_CONFIG.submitted;
              const Icon = cfg.icon;
              const sym = offer.currency === 'NGN' ? '₦' : '£';
              return (
                <div key={offer.id} className="card p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="font-semibold text-slate-900">{offer.property?.addressLine1 ?? 'Property'}</p>
                      <p className="text-xs text-slate-500">{offer.property?.city}</p>
                    </div>
                    <div className={`badge ${cfg.color} flex items-center gap-1`}><Icon className="w-3 h-3" />{cfg.label}</div>
                  </div>
                  <div className="flex items-end justify-between flex-wrap gap-2">
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{sym}{Number(offer.amount).toLocaleString()}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{offer.offerType === 'rental' ? 'per month' : 'purchase price'}</p>
                    </div>
                    <p className="text-xs text-slate-400">{new Date(offer.createdAt).toLocaleString('en-GB', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })}</p>
                  </div>
                  {offer.message && (<div className="bg-slate-50 rounded-xl p-3 border border-slate-100"><p className="text-sm text-slate-700">{offer.message}</p></div>)}
                  {isAgent && offer.status === 'submitted' && (
                    <div className="flex gap-2 pt-1">
                      <button onClick={() => accept.mutate(offer.id)} className="btn-teal btn-sm flex-1">Accept</button>
                      <button onClick={() => reject.mutate(offer.id)} className="btn-danger btn-sm flex-1">Decline</button>
                    </div>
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
