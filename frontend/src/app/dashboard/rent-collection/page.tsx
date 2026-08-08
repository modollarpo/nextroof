'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote, Plus, Trash2, RefreshCw, ExternalLink, DollarSign, CheckCircle, XCircle, Clock, Calendar, Home, User, CreditCard, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { listRentMandates, getRentMandate, cancelRentMandate, collectRentPayment, listRentPayments, syncRentPayment, completeRentMandate, getRentCollectionStats, createRentMandate } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_COLORS: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate' | 'purple'> = {
  active: 'green', pending: 'amber', cancelled: 'red', failed: 'red',
  collected: 'green', paid_out: 'green',
};

export default function RentCollectionPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'mandates' | 'payments'>('mandates');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [tenancyId, setTenancyId] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [collectOpen, setCollectOpen] = useState<string | null>(null);
  const [collectAmount, setCollectAmount] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: [tab === 'mandates' ? 'rent-mandates' : 'rent-payments', page, statusFilter],
    queryFn: () => tab === 'mandates'
      ? listRentMandates({ page, limit: 20, status: statusFilter || undefined })
      : listRentPayments({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['rent-collection-stats'],
    queryFn: getRentCollectionStats,
    staleTime: 60_000,
  });

  const { data: detail } = useQuery({
    queryKey: ['rent-mandate-detail', detailId],
    queryFn: () => getRentMandate(detailId!),
    enabled: !!detailId,
  });

  const items: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createRentMandate({ tenancyId }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['rent-mandates'] });
      qc.invalidateQueries({ queryKey: ['rent-collection-stats'] });
      setCreateOpen(false);
      if (res.authorisationUrl) window.open(res.authorisationUrl, '_blank');
      toast.success('Mandate setup initiated');
    },
    onError: () => toast.error('Failed to create mandate'),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelRentMandate(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rent-mandates'] }); qc.invalidateQueries({ queryKey: ['rent-collection-stats'] }); toast.success('Mandate cancelled'); },
  });

  const collectMut = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount?: number }) => collectRentPayment(id, amount),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rent-payments'] }); qc.invalidateQueries({ queryKey: ['rent-collection-stats'] }); setCollectOpen(null); toast.success('Payment initiated'); },
    onError: () => toast.error('Failed to collect payment'),
  });

  return (
    <DashboardShell title="Rent Collection" subtitle="Automated direct debit rent collection via GoCardless">
      <div className="page-container section-gap">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard label="Total Mandates" value={stats.total_mandates} icon={<CreditCard className="w-4 h-4" />} />
            <StatCard label="Active" value={stats.active_mandates} icon={<CheckCircle className="w-4 h-4" />} />
            <StatCard label="Collected" value={`\u00a3${Number(stats.total_collected_amount).toLocaleString()}`} icon={<Banknote className="w-4 h-4" />} />
            <StatCard label="Failed" value={stats.failed_payments} icon={<XCircle className="w-4 h-4" />} />
            <StatCard label="Pending" value={stats.pending_payments} icon={<Clock className="w-4 h-4" />} />
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-2">
            <div className="flex bg-slate-100 rounded-lg p-0.5">
              <button onClick={() => { setTab('mandates'); setPage(1); setStatusFilter(''); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'mandates' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Mandates</button>
              <button onClick={() => { setTab('payments'); setPage(1); setStatusFilter(''); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'payments' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Payments</button>
            </div>
            <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="input text-sm w-36">
              <option value="">All</option>
              {tab === 'mandates' ? (
                <><option value="active">Active</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></>
              ) : (
                <><option value="collected">Collected</option><option value="pending">Pending</option><option value="failed">Failed</option><option value="cancelled">Cancelled</option></>
              )}
            </select>
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>New Mandate</Button>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<CreditCard className="w-6 h-6" />} title={tab === 'mandates' ? 'No mandates' : 'No payments'} description={tab === 'mandates' ? 'Set up a GoCardless direct debit mandate to automate rent collection.' : 'Payments will appear here once collected via active mandates.'} />
        ) : tab === 'mandates' ? (
          <div className="space-y-3">
            {items.map((m: any) => (
              <div key={m.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <CreditCard className="w-5 h-5 text-blue-500" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">{m.tenant_name || 'Unknown'}</span>
                      <Badge color={STATUS_COLORS[m.status] ?? 'slate'}>{m.status}</Badge>
                      {m.scheme && <span className="text-xs text-slate-400">{m.scheme}</span>}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {m.address_line1 && `${m.address_line1}, ${m.city || ''}`}
                      {m.rent_amount && ` · \u00a3${m.rent_amount}/${m.rent_frequency || 'month'}`}
                    </div>
                    <div className="text-xs text-slate-400">
                      Total collected: \u00a3{Number(m.total_collected || 0).toLocaleString()} · Failed: {m.failed_count || 0}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDetailId(m.id)}>Details</Button>
                  {m.status === 'active' && (
                    <>
                      <Button variant="primary" size="sm" leftIcon={<Banknote className="w-3.5 h-3.5" />} onClick={() => { setCollectOpen(m.id); setCollectAmount(String(m.rent_amount || '')); }}>Collect</Button>
                      <Button variant="secondary" size="sm" onClick={() => { if (confirm('Cancel this mandate?')) cancelMut.mutate(m.id); }}>Cancel</Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((p: any) => (
              <div key={p.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0">
                    <Banknote className="w-5 h-5 text-green-500" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">\u00a3{Number(p.amount).toLocaleString()}</span>
                      <Badge color={STATUS_COLORS[p.status] ?? 'slate'}>{p.status}</Badge>
                    </div>
                    <div className="text-xs text-slate-400">{p.tenant_name || 'Unknown'} · {p.due_date ? new Date(p.due_date).toLocaleDateString() : ''}{p.collected_at ? ` · Collected ${new Date(p.collected_at).toLocaleDateString()}` : ''}</div>
                    {p.failure_reason && <div className="text-xs text-red-500 mt-1">{p.failure_reason}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {p.payment_id && <span className="text-[10px] text-slate-400">ID: {p.payment_id.slice(0, 12)}</span>}
                  {p.payment_id && p.status !== 'collected' && (
                    <Button variant="secondary" size="sm" onClick={async () => { try { await syncRentPayment(p.id); qc.invalidateQueries({ queryKey: ['rent-payments'] }); toast.success('Synced'); } catch { toast.error('Sync failed'); } }}>Sync</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {data && data.total > 20 && (
          <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New GoCardless Mandate" size="sm">
        <div className="space-y-4">
          <Input label="Tenancy ID" value={tenancyId} onChange={e => setTenancyId(e.target.value)} placeholder="UUID of the tenancy" required />
          <Alert variant="info">The tenant will be redirected to GoCardless to authorise the direct debit mandate.</Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!tenancyId}>Start Setup</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Mandate Details" size="md">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><span className="text-xs text-slate-500 block">Tenant</span><span className="text-sm font-medium">{detail.tenant_name}</span></div>
              <div><span className="text-xs text-slate-500 block">Email</span><span className="text-sm">{detail.tenant_email}</span></div>
              <div><span className="text-xs text-slate-500 block">Property</span><span className="text-sm">{detail.address_line1 || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Status</span><Badge color={STATUS_COLORS[detail.status] ?? 'slate'}>{detail.status}</Badge></div>
              <div><span className="text-xs text-slate-500 block">Rent</span><span className="text-sm font-medium">\u00a3{Number(detail.rent_amount || detail.max_amount).toLocaleString()}/{detail.rent_frequency || 'month'}</span></div>
              <div><span className="text-xs text-slate-500 block">Scheme</span><span className="text-sm">{detail.scheme || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Created</span><span className="text-sm">{detail.created_at ? new Date(detail.created_at).toLocaleDateString() : 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Next Collection</span><span className="text-sm">{detail.next_collection_date ? new Date(detail.next_collection_date).toLocaleDateString() : 'N/A'}</span></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {detail.status === 'active' && (
                <Button variant="secondary" onClick={() => { if (confirm('Cancel this mandate?')) { cancelMut.mutate(detail.id); setDetailId(null); } }}>Cancel Mandate</Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!collectOpen} onClose={() => setCollectOpen(null)} title="Collect Payment" size="sm">
        <div className="space-y-4">
          <Input label="Amount (\u00a3)" type="number" value={collectAmount} onChange={e => setCollectAmount(e.target.value)} placeholder="Enter amount" />
          <Alert variant="info">This will create a GoCardless payment. Ensure the mandate is active.</Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCollectOpen(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => { if (collectOpen) collectMut.mutate({ id: collectOpen, amount: collectAmount ? Number(collectAmount) : undefined }); }} loading={collectMut.isPending} disabled={!collectAmount}>
              {collectMut.isPending ? 'Processing...' : 'Collect'}
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
