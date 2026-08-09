'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { TrendingUp, Loader2, ArrowLeft, Calendar, StickyNote } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Alert } from '@/components/ui/index';
import { getTenancy, raiseTenancyRent } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function RaiseRentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [newRent, setNewRent] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [reason, setReason] = useState('');

  const { data: tenancy, isLoading, error } = useQuery({
    queryKey: ['tenancy', id],
    queryFn: () => getTenancy(id),
    staleTime: 30_000,
  });

  const mutation = useMutation({
    mutationFn: () => raiseTenancyRent(id, {
      newRent: Number(newRent),
      ...(effectiveDate ? { effectiveDate } : {}),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    }),
    onSuccess: () => {
      toast.success('Rent updated');
      qc.invalidateQueries({ queryKey: ['tenancy', id] });
      qc.invalidateQueries({ queryKey: ['rent-schedule', id] });
      router.push(`/dashboard/tenancies/${id}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to update rent'),
  });

  if (isLoading) return (
    <DashboardShell title="Raise Rent">
      <div className="page-container max-w-2xl space-y-4">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-48 rounded-2xl" />
      </div>
    </DashboardShell>
  );

  if (error || !tenancy) return (
    <DashboardShell title="Raise Rent">
      <div className="page-container max-w-2xl"><Alert variant="error">Tenancy not found</Alert></div>
    </DashboardShell>
  );

  const t = tenancy as any;
  const current = Number(t.rentAmount ?? t.monthlyRent ?? 0);
  const symbol = t.currency === 'NGN' ? '₦' : t.currency === 'GHS' ? '₵' : t.currency === 'KES' ? 'KSh ' : t.currency === 'ZAR' ? 'R ' : t.currency === 'AED' ? 'AED ' : '£';

  const submit = () => {
    const value = Number(newRent);
    if (!newRent || Number.isNaN(value) || value <= 0) return toast.error('Enter a valid new rent amount');
    if (value === current) return toast.error('New rent is the same as the current rent');
    mutation.mutate();
  };

  return (
    <DashboardShell title="Raise Rent" subtitle="Update the monthly rent for this tenancy">
      <div className="page-container max-w-2xl space-y-5">
        <button onClick={() => router.push(`/dashboard/tenancies/${id}`)} className="btn-ghost btn-sm gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to tenancy
        </button>

        {/* Current tenancy */}
        <div className="card p-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-slate-900">{t.tenant?.firstName} {t.tenant?.lastName} · {t.property?.addressLine1 ?? 'Property'}</p>
              <p className="text-sm text-slate-500 mt-0.5">{t.property?.city}, {t.property?.postcode}</p>
            </div>
            <Badge color={t.status === 'active' ? 'green' : 'slate'}>{t.status}</Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-100">
            <div className="stat-card">
              <p className="stat-value text-base">{symbol}{current.toLocaleString()}</p>
              <p className="stat-label">Current rent / month</p>
            </div>
            <div className="stat-card">
              <p className="stat-value text-base">{newRent ? symbol + Number(newRent).toLocaleString() : '—'}</p>
              <p className="stat-label">New rent / month</p>
            </div>
            <div className="stat-card">
              <p className={`stat-value text-base ${newRent && Number(newRent) > current ? 'text-green-600' : ''}`}>
                {newRent ? `${Number(newRent) >= current ? '+' : ''}${(Number(newRent) - current).toLocaleString()}` : '—'}
              </p>
              <p className="stat-label">Change</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="card p-5 space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-teal-600" /> New rent details</h3>
          <div>
            <label className="label">New monthly rent *</label>
            <input type="number" min="1" step="0.01" className="input w-full" placeholder={`Current: ${symbol}${current}`}
              value={newRent} onChange={e => setNewRent(e.target.value)} />
          </div>
          <div>
            <label className="label flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Effective date (optional)</label>
            <input type="date" className="input w-full" value={effectiveDate} onChange={e => setEffectiveDate(e.target.value)} />
            <p className="text-xs text-slate-400 mt-1">Defaults to today. All upcoming unpaid rent entries from this date will use the new amount.</p>
          </div>
          <div>
            <label className="label flex items-center gap-1.5"><StickyNote className="w-3.5 h-3.5" /> Reason (optional)</label>
            <textarea className="input w-full min-h-[80px] resize-none" placeholder="e.g. Market rent review, annual increase per clause 4.2…"
              value={reason} onChange={e => setReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => router.push(`/dashboard/tenancies/${id}`)} className="btn-secondary">Cancel</button>
            <button onClick={submit} disabled={mutation.isPending} className="btn-teal gap-2">
              {mutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}Apply Rent Change
            </button>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
