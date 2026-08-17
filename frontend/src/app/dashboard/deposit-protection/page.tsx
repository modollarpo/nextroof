'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Plus, Banknote, Building2, User, Calendar, ExternalLink } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { protectDeposit, listDepositProtections, getDepositProtection, releaseDeposit, getDepositProtectionStats } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const STATUS_COLORS: Record<string, 'green' | 'blue' | 'red' | 'slate'> = {
  protected: 'green',
  released: 'blue',
  disputed: 'red',
};

const SCHEME_LABELS: Record<string, string> = {
  dps: 'DPS',
  tds: 'TDS',
  mydeposits: 'MyDeposits',
};

export default function DepositProtectionPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [protectOpen, setProtectOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [protectForm, setProtectForm] = useState<any>({});
  const [releaseAmount, setReleaseAmount] = useState('');

  const user = useAuthStore(s => s.user);
  const isAgency = user ? ['agent', 'property_manager', 'admin', 'super_admin'].includes(user.role) : false;

  const { data, isLoading, error } = useQuery({
    queryKey: ['deposit-protections', page, statusFilter],
    queryFn: () => listDepositProtections({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({ queryKey: ['deposit-protection-stats'], queryFn: getDepositProtectionStats, enabled: isAgency, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['deposit-protection-detail', detailId], queryFn: () => getDepositProtection(detailId!), enabled: !!detailId });
  const items: any[] = data?.results ?? [];

  const protectMut = useMutation({
    mutationFn: () => protectDeposit(protectForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deposit-protections'] }); qc.invalidateQueries({ queryKey: ['deposit-protection-stats'] }); setProtectOpen(false); toast.success('Deposit protected'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to protect deposit'),
  });
  const releaseMut = useMutation({
    mutationFn: () => releaseDeposit(releaseOpen!, releaseAmount ? { amount: Number(releaseAmount) } : undefined),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['deposit-protections'] }); qc.invalidateQueries({ queryKey: ['deposit-protection-stats'] }); setReleaseOpen(null); setReleaseAmount(''); toast.success('Deposit released'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to release deposit'),
  });

  if (error) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="Deposit Protection" subtitle="Manage tenancy deposit protection across all schemes">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <StatCard label="Total Protections" value={stats.total ?? 0} icon={<ShieldCheck className="w-4 h-4" />} />
          <StatCard label="Protected" value={stats.protected ?? 0} icon={<ShieldCheck className="w-4 h-4" />} />
          <StatCard label="Released" value={stats.released ?? 0} icon={<Banknote className="w-4 h-4" />} />
          <StatCard label="Disputed" value={stats.disputed ?? 0} icon={<ShieldCheck className="w-4 h-4" />} />
          <StatCard label="Total Amount" value={`\u00a3${Number(stats.total_protected_amount ?? 0).toLocaleString()}`} icon={<Banknote className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} options={[{value:'',label:'All Statuses'},{value:'protected',label:'Protected'},{value:'released',label:'Released'},{value:'disputed',label:'Disputed'}]} />
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setProtectForm({}); setProtectOpen(true); }}>Protect Deposit</Button>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="w-6 h-6" />} title="No deposit protections" description="Protect a tenancy deposit to get started with a government-approved scheme." />
        ) : (
          <div className="space-y-3">{items.map((d: any) => (
            <div key={d.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center flex-shrink-0"><User className="w-5 h-5 text-teal-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{d.tenant_name || d.tenantName || 'N/A'}</span><Badge color={STATUS_COLORS[d.status] ?? 'slate'}>{d.status}</Badge></div>
                  <div className="text-xs text-slate-400"><Building2 className="w-3 h-3 inline mr-1" />{d.property_address || d.propertyAddress || [d.addressLine1, d.city, d.postcode].filter(Boolean).join(', ') || 'N/A'}</div>
                  <div className="text-xs text-slate-400"><Banknote className="w-3 h-3 inline mr-1" />\u00a3{Number(d.amount ?? d.depositAmount ?? 0).toLocaleString()} &middot; {SCHEME_LABELS[d.scheme] ?? d.scheme ?? 'N/A'} &middot; <Calendar className="w-3 h-3 inline mr-1" />{new Date(d.protected_at || d.protectedAt || d.created_at).toLocaleDateString()}</div>
                </div>
              </div>
              {isAgency && (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(d.id)}>View</Button>
                {d.status === 'protected' && <Button variant="secondary" size="sm" onClick={() => { setReleaseOpen(d.id); setReleaseAmount(''); }}>Release</Button>}
              </div>
              )}
            </div>
          ))}</div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={protectOpen} onClose={() => setProtectOpen(false)} title="Protect a Deposit" size="md">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Tenancy ID" value={protectForm.tenancyId || ''} onChange={e => setProtectForm({...protectForm, tenancyId: e.target.value})} required />
          <Select label="Scheme" value={protectForm.scheme || 'dps'} onChange={e => setProtectForm({...protectForm, scheme: e.target.value})} options={[{value:'dps',label:'DPS'},{value:'tds',label:'TDS'},{value:'mydeposits',label:'MyDeposits'}]} />
        </div>
        <Alert variant="info">Deposit will be registered with the selected government-approved scheme.</Alert>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setProtectOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => protectMut.mutate()} loading={protectMut.isPending} disabled={!protectForm.tenancyId}>Protect</Button>
        </div>
      </Modal>

      <Modal open={!!releaseOpen} onClose={() => setReleaseOpen(null)} title="Release Deposit" size="sm">
        <Input label="Release Amount (optional)" type="number" value={releaseAmount} onChange={e => setReleaseAmount(e.target.value)} placeholder="Leave blank for full amount" />
        <Alert variant="warning">Releasing a deposit is irreversible. Ensure all deductions are agreed before proceeding.</Alert>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setReleaseOpen(null)}>Cancel</Button>
          <Button variant="primary" onClick={() => releaseMut.mutate()} loading={releaseMut.isPending}>Release</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Deposit Protection Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Tenant</span><span className="text-sm font-medium">{detail.tenant_name || detail.tenantName || 'N/A'}</span></div>
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Property</span><span className="text-sm">{detail.property_address || detail.propertyAddress || [detail.addressLine1, detail.city, detail.postcode].filter(Boolean).join(', ') || 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Amount</span><span className="text-sm">\u00a3{Number(detail.amount ?? detail.depositAmount ?? 0).toLocaleString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Scheme</span><span className="text-sm">{SCHEME_LABELS[detail.scheme] ?? detail.scheme ?? 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Status</span><span className="text-sm"><Badge color={STATUS_COLORS[detail.status] ?? 'slate'}>{detail.status}</Badge></span></div>
          <div><span className="text-xs text-slate-500 block">Protected Date</span><span className="text-sm">{new Date(detail.protected_at || detail.protectedAt || detail.created_at || detail.createdAt).toLocaleDateString()}</span></div>
          {detail.scheme_reference || detail.schemeReference || detail.depositReference ? <div className="col-span-2"><span className="text-xs text-slate-500 block">Scheme Reference</span><span className="text-sm font-mono">{detail.scheme_reference || detail.schemeReference || detail.depositReference}</span></div> : null}
          {detail.certificate_url || detail.certificateUrl ? <div className="col-span-2"><span className="text-xs text-slate-500 block">Certificate</span><a href={detail.certificate_url || detail.certificateUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-teal-600 inline-flex items-center gap-1 hover:underline">{detail.certificate_url || detail.certificateUrl} <ExternalLink className="w-3 h-3" /></a></div> : null}
          {detail.status === 'released' && <><div className="col-span-2"><span className="text-xs text-slate-500 block">Repayment Amount</span><span className="text-sm">\u00a3{Number(detail.repaid_amount ?? detail.repaidAmount ?? detail.repaymentAmount ?? 0).toLocaleString()}</span></div>
            <div className="col-span-2"><span className="text-xs text-slate-500 block">Release Date</span><span className="text-sm">{new Date(detail.released_at || detail.releasedAt || detail.repaidAt).toLocaleDateString()}</span></div></>}
          {detail.tenancy_reference || detail.tenancyReference || detail.tenancyId ? <div><span className="text-xs text-slate-500 block">Tenancy Ref</span><span className="text-sm">{detail.tenancy_reference || detail.tenancyReference || detail.tenancyId}</span></div> : null}
        </div>}
      </Modal>
    </DashboardShell>
  );
}
