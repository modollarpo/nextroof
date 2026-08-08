'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Gift, Plus, Trash2, Users, DollarSign, CheckCircle, Copy, Hash } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { createReferralCode, listReferralCodes, getReferralCode, deleteReferralCode, recordReferralEarning, listReferralEarnings, getReferralEarning, getReferralStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function ReferralProgramPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'codes' | 'earnings'>('codes');
  const [page, setPage] = useState(1);
  const [genOpen, setGenOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [earnOpen, setEarnOpen] = useState(false);
  const [codesPage, setCodesPage] = useState(1);
  const [earnPage, setEarnPage] = useState(1);
  const [form, setForm] = useState<any>({});
  const [earnForm, setEarnForm] = useState<any>({});

  const { data: codesData, isLoading: codesLoading } = useQuery({
    queryKey: ['referral-codes', codesPage],
    queryFn: () => listReferralCodes({ page: codesPage, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: earnData, isLoading: earnLoading } = useQuery({
    queryKey: ['referral-earnings', earnPage],
    queryFn: () => listReferralEarnings({ page: earnPage, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: stats } = useQuery({ queryKey: ['referral-stats'], queryFn: getReferralStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['referral-detail', detailId], queryFn: () => getReferralCode(detailId!), enabled: !!detailId });
  const codes: any[] = codesData?.results ?? [];
  const earnings: any[] = earnData?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createReferralCode(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['referral-codes'] }); qc.invalidateQueries({ queryKey: ['referral-stats'] }); setGenOpen(false); toast.success('Referral code created'); },
    onError: () => toast.error('Failed to create code'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteReferralCode(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['referral-codes'] }); qc.invalidateQueries({ queryKey: ['referral-stats'] }); toast.success('Code deactivated'); },
  });
  const earnMut = useMutation({
    mutationFn: () => recordReferralEarning(earnForm.code, earnForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['referral-earnings'] }); qc.invalidateQueries({ queryKey: ['referral-stats'] }); setEarnOpen(false); toast.success('Earning recorded'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to record earning'),
  });

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    toast.success('Copied!');
  };

  return (
    <DashboardShell title="Referral / Introducer Program" subtitle="Manage referral codes, track commissions, and record introducer earnings">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <StatCard label="Total Codes" value={stats.total_codes} icon={<Hash className="w-4 h-4" />} />
          <StatCard label="Active" value={stats.active_codes} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Total Earnings" value={`\u00a3${Number(stats.total_earnings || 0).toLocaleString()}`} icon={<DollarSign className="w-4 h-4" />} />
          <StatCard label="Paid" value={`\u00a3${Number(stats.paid_earnings || 0).toLocaleString()}`} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Pending" value={`\u00a3${Number(stats.pending_earnings || 0).toLocaleString()}`} icon={<DollarSign className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => { setTab('codes'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'codes' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Codes</button>
            <button onClick={() => { setTab('earnings'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'earnings' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Earnings</button>
          </div>
          <div className="flex gap-2">
            {tab === 'earnings' && <Button variant="secondary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setEarnForm({}); setEarnOpen(true); }}>Record Earning</Button>}
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setGenOpen(true); }}>Generate Code</Button>
          </div>
        </div>

        {tab === 'codes' ? (
          codesLoading ? <Spinner /> : codes.length === 0 ? (
            <EmptyState icon={<Gift className="w-6 h-6" />} title="No referral codes" description="Generate referral codes for agents, landlords, or third-party introducers." />
          ) : (
            <div className="space-y-3">{(codes as any[]).map((c: any) => (
              <div key={c.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center flex-shrink-0"><Gift className="w-5 h-5 text-purple-500" /></div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono font-medium">{c.code}</span>
                      <Badge color={c.status === 'active' ? 'green' : 'slate'}>{c.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-400">{c.referrer_name || c.referrer_id} · {c.referrer_type?.replace('_', ' ')}</div>
                    <div className="text-xs text-slate-400">
                      {c.commission_percent ? `${c.commission_percent}%` : ''}{c.commission_percent && c.commission_flat ? ' + ' : ''}{c.commission_flat ? `\u00a3${Number(c.commission_flat).toLocaleString()}` : ''}
                      {!c.commission_percent && !c.commission_flat ? 'No commission set' : ''}
                      {' · '}{c.uses ?? 0}/{c.max_uses || '\u221e'} uses{c.expires_at ? ` · expires ${new Date(c.expires_at).toLocaleDateString()}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => copyCode(c.code)} className="p-1.5 rounded text-slate-400 hover:text-teal-500 hover:bg-teal-50"><Copy className="w-3.5 h-3.5" /></button>
                  <Button variant="secondary" size="sm" onClick={() => setDetailId(c.id)}>View</Button>
                  <button onClick={() => { if (confirm('Deactivate this code?')) deleteMut.mutate(c.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}</div>
          )
        ) : (
          earnLoading ? <Spinner /> : earnings.length === 0 ? (
            <EmptyState icon={<DollarSign className="w-6 h-6" />} title="No earnings recorded" description="Earnings appear once referral commission is recorded against a code." />
          ) : (
            <div className="space-y-3">{(earnings as any[]).map((e: any) => (
              <div key={e.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0"><DollarSign className="w-5 h-5 text-emerald-500" /></div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">\u00a3{Number(e.amount).toLocaleString()}</span>
                      <Badge color={e.status === 'paid' ? 'green' : e.status === 'pending' ? 'amber' : 'slate'}>{e.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-400">{e.type?.replace('_', ' ')} · code: {e.code}</div>
                    <div className="text-xs text-slate-400">{e.paid_at ? `Paid ${new Date(e.paid_at).toLocaleDateString()}` : ''}{e.referred_tenancy_id ? ` · tenancy ${e.referred_tenancy_id}` : ''}{e.referred_property_id ? ` · property ${e.referred_property_id}` : ''}</div>
                  </div>
                </div>
              </div>
            ))}</div>
          )
        )}
        {tab === 'codes' && codesData && codesData.total > 20 && <Pagination page={codesPage} total={codesData.total} limit={20} onPageChange={setCodesPage} />}
        {tab === 'earnings' && earnData && earnData.total > 20 && <Pagination page={earnPage} total={earnData.total} limit={20} onPageChange={setEarnPage} />}
      </div>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generate Referral Code" size="md">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Referrer ID" value={form.referrerId || ''} onChange={e => setForm({...form, referrerId: e.target.value})} required />
          <Select label="Referrer Type" value={form.referrerType || ''} onChange={e => setForm({...form, referrerType: e.target.value})} required placeholder="Select type" options={[
            { label: 'Agent', value: 'agent' },
            { label: 'Landlord', value: 'landlord' },
            { label: 'Third Party', value: 'third_party' },
          ]} />
          <Input label="Commission %" type="number" value={form.commissionPercent || ''} onChange={e => setForm({...form, commissionPercent: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Commission Flat (\u00a3)" type="number" value={form.commissionFlat || ''} onChange={e => setForm({...form, commissionFlat: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Max Uses" type="number" value={form.maxUses || ''} onChange={e => setForm({...form, maxUses: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Expires At" type="date" value={form.expiresAt || ''} onChange={e => setForm({...form, expiresAt: e.target.value || undefined})} />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setGenOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.referrerId || !form.referrerType}>Generate</Button>
        </div>
      </Modal>

      <Modal open={earnOpen} onClose={() => setEarnOpen(false)} title="Record Referral Earning" size="md">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Referral Code" value={earnForm.code || ''} onChange={e => setEarnForm({...earnForm, code: e.target.value})} placeholder="e.g. REF-XXX" required />
          <Input label="Amount (\u00a3)" type="number" value={earnForm.amount || ''} onChange={e => setEarnForm({...earnForm, amount: e.target.value ? Number(e.target.value) : undefined})} required />
          <Input label="Referred Tenancy ID" value={earnForm.referredTenancyId || ''} onChange={e => setEarnForm({...earnForm, referredTenancyId: e.target.value})} />
          <Input label="Referred Property ID" value={earnForm.referredPropertyId || ''} onChange={e => setEarnForm({...earnForm, referredPropertyId: e.target.value})} />
          <Select label="Type" value={earnForm.type || ''} onChange={e => setEarnForm({...earnForm, type: e.target.value})} placeholder="Select type (optional)" options={[
            { label: 'Letting Fee', value: 'letting_fee' },
            { label: 'Commission', value: 'commission' },
            { label: 'Referral Bonus', value: 'referral_bonus' },
            { label: 'Other', value: 'other' },
          ]} />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setEarnOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => earnMut.mutate()} loading={earnMut.isPending} disabled={!earnForm.code || !earnForm.amount}>Record</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Referral Code Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Code</span><span className="text-sm font-mono font-medium">{detail.code}</span></div>
          <div><span className="text-xs text-slate-500 block">Referrer</span><span className="text-sm">{detail.referrer_name || detail.referrer_id}</span></div>
          <div><span className="text-xs text-slate-500 block">Referrer Type</span><span className="text-sm capitalize">{detail.referrer_type?.replace(/_/g, ' ')}</span></div>
          <div><span className="text-xs text-slate-500 block">Status</span><Badge color={detail.status === 'active' ? 'green' : 'slate'}>{detail.status}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Commission</span><span className="text-sm">{detail.commission_percent ? `${detail.commission_percent}%` : ''}{detail.commission_percent && detail.commission_flat ? ' + ' : ''}{detail.commission_flat ? `\u00a3${Number(detail.commission_flat).toLocaleString()}` : '—'}</span></div>
          <div><span className="text-xs text-slate-500 block">Uses</span><span className="text-sm">{detail.uses ?? 0}{detail.max_uses ? ` / ${detail.max_uses}` : ''}</span></div>
          <div><span className="text-xs text-slate-500 block">Expires</span><span className="text-sm">{detail.expires_at ? new Date(detail.expires_at).toLocaleDateString() : 'No expiry'}</span></div>
          <div><span className="text-xs text-slate-500 block">Created</span><span className="text-sm">{detail.created_at ? new Date(detail.created_at).toLocaleDateString() : '—'}</span></div>
        </div>}
      </Modal>
    </DashboardShell>
  );
}
