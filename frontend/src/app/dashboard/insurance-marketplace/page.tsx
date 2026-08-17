'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Shield, Plus, Trash2, Building2, DollarSign, CheckCircle, Clock, Eye } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { listInsuranceProviders, createInsurancePolicy, listInsurancePolicies, getInsurancePolicy, deleteInsurancePolicy, getInsuranceStats, getInsuranceQuotes } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function InsuranceMarketplacePage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'policies' | 'providers' | 'quotes'>('policies');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [quotePropId, setQuotePropId] = useState('');
  const [form, setForm] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: ['insurance-policies', page],
    queryFn: () => listInsurancePolicies({ page, limit: 20 }),
    staleTime: 15_000,
    enabled: tab === 'policies',
  });
  const { data: providers } = useQuery({ queryKey: ['insurance-providers'], queryFn: listInsuranceProviders, staleTime: 60_000, enabled: tab === 'providers' || createOpen });
  const { data: quotes } = useQuery({ queryKey: ['insurance-quotes', quotePropId], queryFn: () => getInsuranceQuotes(quotePropId), enabled: !!quotePropId && tab === 'quotes' });
  const { data: stats } = useQuery({ queryKey: ['insurance-stats'], queryFn: getInsuranceStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['insurance-detail', detailId], queryFn: () => getInsurancePolicy(detailId!), enabled: !!detailId });
  const items: any[] = data?.results ?? [];
  const providerList: any[] = providers ?? [];

  const createMut = useMutation({
    mutationFn: () => createInsurancePolicy(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['insurance-policies'] }); qc.invalidateQueries({ queryKey: ['insurance-stats'] }); setCreateOpen(false); toast.success('Policy created'); },
    onError: () => toast.error('Failed to create policy'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteInsurancePolicy(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['insurance-policies'] }); qc.invalidateQueries({ queryKey: ['insurance-stats'] }); toast.success('Policy deleted'); },
  });

  return (
    <DashboardShell title="Insurance Marketplace" subtitle="Manage insurance policies, providers, and quotes">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total Policies" value={stats.total_policies} icon={<Shield className="w-4 h-4" />} />
          <StatCard label="Active" value={stats.active_policies} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Total Premium" value={`\u00a3${Number(stats.total_premium || 0).toLocaleString()}`} icon={<DollarSign className="w-4 h-4" />} />
          <StatCard label="Providers" value={stats.unique_providers} icon={<Building2 className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => { setTab('policies'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'policies' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Policies</button>
            <button onClick={() => { setTab('providers'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'providers' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Providers</button>
            <button onClick={() => { setTab('quotes'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'quotes' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>Quotes</button>
          </div>
          <div className="flex gap-2">
            {tab === 'policies' && <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>New Policy</Button>}
          </div>
        </div>

        {tab === 'policies' && (isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<Shield className="w-6 h-6" />} title="No insurance policies" description="Create a policy to get started." />
        ) : (
          <div className="space-y-3">{(items as any[]).map((p: any) => (
            <div key={p.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0"><Shield className="w-5 h-5 text-blue-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{p.provider_name || p.provider}</span><Badge color={p.status === 'active' ? 'green' : p.status === 'expired' ? 'red' : 'slate'}>{p.status}</Badge></div>
                  <div className="text-xs text-slate-400">{p.policy_type} · \u00a3{Number(p.premium).toLocaleString()}/{p.premium_frequency || 'year'}</div>
                  <div className="text-xs text-slate-400">{new Date(p.start_date).toLocaleDateString()} – {new Date(p.end_date).toLocaleDateString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(p.id)}><Eye className="w-3.5 h-3.5" /></Button>
                <button onClick={() => { if (confirm('Delete this policy?')) deleteMut.mutate(p.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ))}

        {tab === 'policies' && data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}

        {tab === 'providers' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {providerList.length === 0 ? (
              <div className="col-span-full"><EmptyState icon={<Building2 className="w-6 h-6" />} title="No providers" description="No insurance providers are available at the moment." /></div>
            ) : providerList.map((pr: any) => (
              <div key={pr.id} className="card p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center flex-shrink-0"><Building2 className="w-5 h-5 text-indigo-500" /></div>
                  <div>
                    <div className="text-sm font-medium">{pr.name}</div>
                    <div className="text-xs text-slate-400">{pr.rating && `Rating: ${pr.rating}`}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-500">{pr.description || pr.email}</div>
                <div className="text-xs text-slate-400 mt-2">{pr.phone && `Tel: ${pr.phone}`}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'quotes' && (
          <div>
            <div className="card p-4 mb-4 max-w-md">
              <Input label="Property ID" value={quotePropId} onChange={e => setQuotePropId(e.target.value)} placeholder="Enter a property ID to get quotes" />
            </div>
            {quotePropId && (
              quotes && quotes.quotes && quotes.quotes.length > 0 ? (
                <div className="space-y-3">{(quotes.quotes as any[]).map((q: any, i: number) => (
                  <div key={i} className="card p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0"><DollarSign className="w-5 h-5 text-green-500" /></div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium">{q.providerName}</div>
                        <div className="text-xs text-slate-400">{q.coverageTypes?.join(', ') || 'Standard'} · \u00a3{Number(q.annualPremium).toLocaleString()}/year</div>
                        <div className="text-xs text-slate-400">Excess: \u00a3{Number(q.estimatedExcess || 0).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-xs text-slate-400">{q.validUntil ? `Valid until ${new Date(q.validUntil).toLocaleDateString()}` : ''}</div>
                  </div>
                ))}</div>
              ) : quotes && quotes.quotes ? (
                <EmptyState icon={<DollarSign className="w-6 h-6" />} title="No quotes" description="No providers returned indicative quotes for this property." />
              ) : <Spinner />
            )}
          </div>
        )}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Insurance Policy" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} required />
          <Select label="Provider" value={form.provider || ''} onChange={e => setForm({...form, provider: e.target.value})} required
            options={[{value:'',label:'Select provider...'}, ...(providerList||[]).map((pr:any)=>({value:pr.id,label:pr.name}))]} />
          <Select label="Policy Type" value={form.policyType || ''} onChange={e => setForm({...form, policyType: e.target.value})} required
            options={[{value:'',label:'Select type...'},{value:'Buildings',label:'Buildings'},{value:'Contents',label:'Contents'},{value:'Buildings & Contents',label:'Buildings & Contents'},{value:'Liability',label:'Liability'},{value:'Landlord',label:'Landlord'}]} />
          <Input label="Premium" type="number" value={form.premium || ''} onChange={e => setForm({...form, premium: e.target.value ? Number(e.target.value) : undefined})} required />
          <Select label="Premium Frequency" value={form.premiumFrequency || ''} onChange={e => setForm({...form, premiumFrequency: e.target.value})}
            options={[{value:'',label:'Select frequency...'},{value:'monthly',label:'Monthly'},{value:'quarterly',label:'Quarterly'},{value:'annual',label:'Annual'}]} />
          <Input label="Coverage Amount" type="number" value={form.coverageAmount || ''} onChange={e => setForm({...form, coverageAmount: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Start Date" type="date" value={form.startDate || ''} onChange={e => setForm({...form, startDate: e.target.value})} required />
          <Input label="End Date" type="date" value={form.endDate || ''} onChange={e => setForm({...form, endDate: e.target.value})} required />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.propertyId || !form.provider || !form.policyType || !form.premium || !form.startDate || !form.endDate}>Create Policy</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Policy Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Provider</span><span className="text-sm font-medium">{detail.provider_name || detail.provider}</span></div>
          <div><span className="text-xs text-slate-500 block">Policy Type</span><span className="text-sm">{detail.policy_type}</span></div>
          <div><span className="text-xs text-slate-500 block">Status</span><span className="text-sm"><Badge color={detail.status === 'active' ? 'green' : detail.status === 'expired' ? 'red' : 'slate'}>{detail.status}</Badge></span></div>
          <div><span className="text-xs text-slate-500 block">Premium</span><span className="text-sm">\u00a3{Number(detail.premium).toLocaleString()} / {detail.premium_frequency || 'year'}</span></div>
          <div><span className="text-xs text-slate-500 block">Coverage Amount</span><span className="text-sm">\u00a3{Number(detail.coverage_amount || 0).toLocaleString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Start Date</span><span className="text-sm">{new Date(detail.start_date).toLocaleDateString()}</span></div>
          <div><span className="text-xs text-slate-500 block">End Date</span><span className="text-sm">{new Date(detail.end_date).toLocaleDateString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Property ID</span><span className="text-sm">{detail.property_id || detail.propertyId}</span></div>
        </div>}
      </Modal>
    </DashboardShell>
  );
}
