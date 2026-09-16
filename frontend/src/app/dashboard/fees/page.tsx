'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DollarSign, Plus, FileText, AlertCircle,
  TrendingUp, Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select } from '@/components/ui/index';
import { getFeeStructures, getFeeAgreements, getFeeInvoices, getFeeStats, createFeeStructure, createFeeAgreement } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function FeesPage() {
  const [tab, setTab] = useState<'structures' | 'agreements' | 'invoices'>('structures');
  const [createOpen, setCreateOpen] = useState(false);
  const [feeName, setFeeName] = useState('');
  const [feeDesc, setFeeDesc] = useState('');
  const [feeType, setFeeType] = useState('percentage');
  const [feeRate, setFeeRate] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailStructure, setDetailStructure] = useState<any>(null);
  const [agreeOpen, setAgreeOpen] = useState(false);
  const [agreeStructureId, setAgreeStructureId] = useState('');
  const [agreeClientId, setAgreeClientId] = useState('');
  const [agreeRate, setAgreeRate] = useState('');
  const [agreeStartDate, setAgreeStartDate] = useState(new Date().toISOString().split('T')[0]);
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['fee-stats'],
    queryFn: getFeeStats,
    staleTime: 60_000,
  });

  const { data: structures, isLoading: structuresLoading } = useQuery({
    queryKey: ['fee-structures'],
    queryFn: () => getFeeStructures({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'structures',
  });

  const { data: agreements, isLoading: agreementsLoading } = useQuery({
    queryKey: ['fee-agreements'],
    queryFn: () => getFeeAgreements({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'agreements',
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ['fee-invoices'],
    queryFn: () => getFeeInvoices({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'invoices',
  });

  if (statsError) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(statsError as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="Fee Management" subtitle="Fee structures, agreements, and invoicing">
      <div className="page-container section-gap">

        {/* Stats */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalStructures ?? 0}</p>
                    <p className="stat-label">Structures</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.activeAgreements ?? 0}</p>
                    <p className="stat-label">Active Agreements</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">£{(stats?.totalInvoiced ?? 0).toLocaleString()}</p>
                    <p className="stat-label">Total Invoiced</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">£{(stats?.outstanding ?? 0).toLocaleString()}</p>
                    <p className="stat-label">Outstanding</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <Tabs
          tabs={[
            { key: 'structures', label: 'Fee Structures', count: structures?.structures?.length },
            { key: 'agreements', label: 'Agreements', count: agreements?.agreements?.length },
            { key: 'invoices', label: 'Invoices', count: invoices?.invoices?.length },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Structures tab */}
        {tab === 'structures' && (
          <div className="section-gap">
            <div className="flex justify-end">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>
                New Structure
              </Button>
            </div>
            {structuresLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (structures?.structures ?? []).length === 0 ? (
              <EmptyState icon={<DollarSign className="w-6 h-6" />} title="No fee structures"
                description="Create fee structures for your management and letting services" />
            ) : (
              <div className="space-y-3">
                {(structures?.structures ?? []).map((s: any) => (
                  <div key={s.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{s.name}</p>
                          <Badge color={s.active ? 'green' : 'slate'}>{s.active ? 'Active' : 'Inactive'}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{s.description}</p>
                        <p className="text-xs text-slate-500 mt-1">Type: {s.type} · Rate: {s.rate}</p>
                      </div>
                      <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => { setDetailStructure(s); setDetailOpen(true); }}>View</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Agreements tab */}
        {tab === 'agreements' && (
          <div className="section-gap">
            <div className="flex justify-end">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setAgreeOpen(true)}>New Agreement</Button>
            </div>
            {agreementsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (agreements?.agreements ?? []).length === 0 ? (
              <EmptyState icon={<FileText className="w-6 h-6" />} title="No agreements"
                description="Link fee structures to specific clients or properties" />
            ) : (
              <div className="space-y-3">
                {(agreements?.agreements ?? []).map((a: any) => (
                  <div key={a.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{a.clientName}</p>
                          <Badge color={a.status === 'active' ? 'green' : 'amber'}>{a.status}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{a.structureName} · {a.propertyAddress}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-slate-900">{a.rate}</p>
                        <p className="text-xs text-slate-500">Since {a.startDate}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Invoices tab */}
        {tab === 'invoices' && (
          <div className="section-gap">
            {invoicesLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (invoices?.invoices ?? []).length === 0 ? (
              <EmptyState icon={<FileText className="w-6 h-6" />} title="No fee invoices"
                description="Invoices are generated automatically based on fee agreements" />
            ) : (
              <div className="space-y-3">
                {(invoices?.invoices ?? []).map((inv: any) => (
                  <div key={inv.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{inv.invoiceNumber}</p>
                          <Badge color={inv.status === 'paid' ? 'green' : inv.status === 'overdue' ? 'red' : 'amber'}>{inv.status}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{inv.clientName} · {inv.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-slate-900">£{inv.amount.toLocaleString()}</p>
                        <p className="text-xs text-slate-500">Due: {inv.dueDate}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Structure detail modal */}
        <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title={detailStructure?.name ?? 'Fee Structure'} size="md">
          <div className="space-y-3 text-sm">
            <div><p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Description</p><p>{detailStructure?.description || '—'}</p></div>
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Type</p><p className="capitalize">{detailStructure?.type || detailStructure?.feeType || '—'}</p></div>
              <div><p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Rate</p><p>{detailStructure?.rate ?? (detailStructure?.baseRate != null ? `${detailStructure.baseRate}${detailStructure?.currency ?? ''}` : '—')}</p></div>
              <div><p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Status</p><p>{detailStructure?.active ? 'Active' : 'Inactive'}</p></div>
              <div><p className="text-xs text-slate-500 uppercase tracking-wide mb-1">Frequency</p><p className="capitalize">{detailStructure?.frequency || 'one-off'}</p></div>
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setDetailOpen(false)}>Close</Button>
            </div>
          </div>
        </Modal>

        {/* Create agreement modal */}
        <Modal open={agreeOpen} onClose={() => setAgreeOpen(false)} title="New Fee Agreement" size="md">
          <div className="space-y-4">
            <Select label="Fee Structure" value={agreeStructureId} onChange={e => setAgreeStructureId(e.target.value)} options={[
              ...((structures?.structures ?? []).map((s: any) => ({ value: s.id, label: s.name }))),
            ]} />
            <Input label="Client ID" placeholder="Client/user ID" value={agreeClientId} onChange={e => setAgreeClientId(e.target.value)} />
            <Input label="Agreed Rate" placeholder="e.g. 10 or 150" value={agreeRate} onChange={e => setAgreeRate(e.target.value)} />
            <Input label="Start Date" type="date" value={agreeStartDate} onChange={e => setAgreeStartDate(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAgreeOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                if (!agreeStructureId || !agreeClientId.trim()) { toast.error('Fee structure and client are required'); return; }
                createFeeAgreement({ feeStructureId: agreeStructureId, clientId: agreeClientId.trim(), rate: Number(agreeRate) || undefined, startDate: agreeStartDate })
                  .then(() => { toast.success('Agreement created'); setAgreeOpen(false); setAgreeStructureId(''); setAgreeClientId(''); setAgreeRate(''); qc.invalidateQueries({ queryKey: ['fee-agreements'] }); })
                  .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create Agreement</Button>
            </div>
          </div>
        </Modal>

        {/* Create structure modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Fee Structure" size="md">
          <div className="space-y-4">
            <Input label="Name" placeholder="e.g. Management Fee Standard" value={feeName} onChange={e => setFeeName(e.target.value)} />
            <Input label="Description" placeholder="Describe this fee structure" value={feeDesc} onChange={e => setFeeDesc(e.target.value)} />
            <Select label="Type" value={feeType} onChange={e => setFeeType(e.target.value)} options={[
              { value: 'percentage', label: 'Percentage of rent' },
              { value: 'fixed', label: 'Fixed monthly' },
              { value: 'tiered', label: 'Tiered' },
            ]} />
            <Input label="Rate" placeholder="e.g. 10% or £150" value={feeRate} onChange={e => setFeeRate(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => {
                createFeeStructure({ name: feeName, description: feeDesc, type: feeType, rate: feeRate })
                  .then(() => { toast.success('Structure created'); setCreateOpen(false); qc.invalidateQueries({ queryKey: ['fee-structures'] }); })
                  .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
              }}>Create</Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
