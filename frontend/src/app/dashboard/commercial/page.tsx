'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Trash2, Calendar, DollarSign, Shield } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { listCommercialProperties, getCommercialProperty, updateCommercialProperty, deleteCommercialProperty, getCommercialPropertyStats, createCommercialProperty, listCommercialLeases, createCommercialLease, getCommercialLease } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function CommercialPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'properties' | 'leases'>('properties');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [leaseOpen, setLeaseOpen] = useState(false);
  const [leaseForm, setLeaseForm] = useState<any>({});
  const [form, setForm] = useState<any>({});

  const { data, isLoading, error } = useQuery({
    queryKey: [tab === 'properties' ? 'commercial-props' : 'commercial-leases', page],
    queryFn: () => tab === 'properties' ? listCommercialProperties({ page, limit: 20 }) : listCommercialLeases({ page, limit: 20 }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({ queryKey: ['commercial-stats'], queryFn: getCommercialPropertyStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['commercial-detail', detailId], queryFn: () => getCommercialProperty(detailId!), enabled: !!detailId });
  const items: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createCommercialProperty(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['commercial-props'] }); qc.invalidateQueries({ queryKey: ['commercial-stats'] }); setCreateOpen(false); toast.success('Commercial property registered'); },
    onError: () => toast.error('Failed to register'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteCommercialProperty(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['commercial-props'] }); qc.invalidateQueries({ queryKey: ['commercial-stats'] }); toast.success('Deleted'); },
  });
  const leaseMut = useMutation({
    mutationFn: () => createCommercialLease(leaseForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['commercial-leases'] }); setLeaseOpen(false); toast.success('Lease created'); },
    onError: () => toast.error('Failed to create lease'),
  });

  if (error) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(error as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="Commercial Property" subtitle="Commercial property and lease management">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total" value={stats.total} icon={<Building2 className="w-4 h-4" />} />
          <StatCard label="Typed" value={stats.typed} icon={<Shield className="w-4 h-4" />} />
          <StatCard label="Service Charges" value={`\u00a3${Number(stats.total_service_charges).toLocaleString()}`} icon={<DollarSign className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => { setTab('properties'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'properties' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Properties</button>
            <button onClick={() => { setTab('leases'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'leases' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Leases</button>
          </div>
          <div className="flex gap-2">
            {tab === 'leases' && <Button variant="secondary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setLeaseForm({}); setLeaseOpen(true); }}>New Lease</Button>}
            <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>Register Property</Button>
          </div>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<Building2 className="w-6 h-6" />} title={tab === 'properties' ? 'No commercial properties' : 'No commercial leases'} description={tab === 'properties' ? 'Register commercial properties with specific details.' : 'Create commercial leases for registered properties.'} />
        ) : tab === 'properties' ? (
          <div className="space-y-3">{(items as any[]).map((c: any) => (
            <div key={c.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0"><Building2 className="w-5 h-5 text-blue-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium text-slate-800">{c.address_line1 || c.property_id?.slice(0,8)}</span><Badge color="blue">{c.property_type || 'Unspecified'}</Badge></div>
                  <div className="text-xs text-slate-400">{c.use_class && `${c.use_class} · `}{c.floor_area && `${c.floor_area} sqft · `}{c.parking_spaces && `${c.parking_spaces} spaces`}</div>
                  <div className="text-xs text-slate-400">EPC: {c.epc_rating || 'N/A'} · Service Charge: \u00a3{Number(c.service_charge || 0).toLocaleString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(c.id)}>Details</Button>
                <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(c.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ) : (
          <div className="space-y-3">{(items as any[]).map((l: any) => (
            <div key={l.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center flex-shrink-0"><Calendar className="w-5 h-5 text-green-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium text-slate-800">{l.tenant_name}</span><Badge color={l.status === 'active' ? 'green' : 'slate'}>{l.status}</Badge></div>
                  <div className="text-xs text-slate-400">{l.address_line1} · \u00a3{Number(l.rent_amount).toLocaleString()}/{l.rent_frequency || 'year'}</div>
                  <div className="text-xs text-slate-400">{l.start_date ? new Date(l.start_date).toLocaleDateString() : ''} - {l.end_date ? new Date(l.end_date).toLocaleDateString() : ''} · {l.term_years}yr {l.lease_type || ''}</div>
                </div>
              </div>
            </div>
          ))}</div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register Commercial Property" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} placeholder="UUID" required />
          <Select label="Property Type" value={form.propertyType || ''} onChange={e => setForm({...form, propertyType: e.target.value})} options={[{value:'',label:'Select...'},{value:'office',label:'Office'},{value:'retail',label:'Retail'},{value:'industrial',label:'Industrial'},{value:'warehouse',label:'Warehouse'},{value:'leisure',label:'Leisure'},{value:'mixed',label:'Mixed Use'}]} />
          <Select label="Use Class" value={form.useClass || ''} onChange={e => setForm({...form, useClass: e.target.value})} options={[{value:'',label:'Select...'},{value:'A1',label:'A1 - Shops'},{value:'A3',label:'A3 - Restaurants'},{value:'B1',label:'B1 - Business'},{value:'B2',label:'B2 - General Industrial'},{value:'B8',label:'B8 - Storage'},{value:'D1',label:'D1 - Non-residential'},{value:'D2',label:'D2 - Assembly'}]} />
          <Input label="Floor Area" value={form.floorArea || ''} onChange={e => setForm({...form, floorArea: e.target.value})} placeholder="sq ft" />
          <Input label="Parking Spaces" type="number" value={form.parkingSpaces || ''} onChange={e => setForm({...form, parkingSpaces: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="EPC Rating" value={form.epcRating || ''} onChange={e => setForm({...form, epcRating: e.target.value})} placeholder="A-G" />
          <Input label="Service Charge" type="number" value={form.serviceCharge || ''} onChange={e => setForm({...form, serviceCharge: e.target.value ? Number(e.target.value) : undefined})} placeholder="Annual amount" />
          <Input label="Insurance Cost" type="number" value={form.insuranceCost || ''} onChange={e => setForm({...form, insuranceCost: e.target.value ? Number(e.target.value) : undefined})} placeholder="Annual" />
          <Input label="Business Rates" type="number" value={form.businessRates || ''} onChange={e => setForm({...form, businessRates: e.target.value ? Number(e.target.value) : undefined})} />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.propertyId}>Register</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Commercial Property Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div><span className="text-xs text-slate-500 block">Address</span><span className="text-sm">{detail.address_line1}</span></div>
          <div><span className="text-xs text-slate-500 block">Type</span><Badge color="blue">{detail.property_type || 'Unspecified'}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Use Class</span><span className="text-sm">{detail.use_class || 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Floor Area</span><span className="text-sm">{detail.floor_area || 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Parking</span><span className="text-sm">{detail.parking_spaces || 0} spaces</span></div>
          <div><span className="text-xs text-slate-500 block">EPC</span><span className="text-sm">{detail.epc_rating || 'N/A'} {detail.epc_expiry ? `(exp ${new Date(detail.epc_expiry).toLocaleDateString()})` : ''}</span></div>
          <div><span className="text-xs text-slate-500 block">Service Charge</span><span className="text-sm">\u00a3{Number(detail.service_charge || 0).toLocaleString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Business Rates</span><span className="text-sm">\u00a3{Number(detail.business_rates || 0).toLocaleString()}</span></div>
        </div>}
      </Modal>

      <Modal open={leaseOpen} onClose={() => setLeaseOpen(false)} title="New Commercial Lease" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={leaseForm.propertyId || ''} onChange={e => setLeaseForm({...leaseForm, propertyId: e.target.value})} required />
          <Input label="Tenant Name" value={leaseForm.tenantName || ''} onChange={e => setLeaseForm({...leaseForm, tenantName: e.target.value})} required />
          <Select label="Lease Type" value={leaseForm.leaseType || ''} onChange={e => setLeaseForm({...leaseForm, leaseType: e.target.value})} options={[{value:'full_repairing',label:'Full Repairing'},{value:'internal_repairing',label:'Internal Repairing'},{value:'fully_insuring',label:'Fully Insuring'}]} />
          <Input label="Rent Amount" type="number" value={leaseForm.rentAmount || ''} onChange={e => setLeaseForm({...leaseForm, rentAmount: e.target.value ? Number(e.target.value) : undefined})} required />
          <Select label="Frequency" value={leaseForm.rentFrequency || 'yearly'} onChange={e => setLeaseForm({...leaseForm, rentFrequency: e.target.value})} options={[{value:'yearly',label:'Yearly'},{value:'quarterly',label:'Quarterly'},{value:'monthly',label:'Monthly'}]} />
          <Input label="Term (years)" type="number" value={leaseForm.termYears || ''} onChange={e => setLeaseForm({...leaseForm, termYears: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Start Date" type="date" value={leaseForm.startDate || ''} onChange={e => setLeaseForm({...leaseForm, startDate: e.target.value})} />
          <Input label="End Date" type="date" value={leaseForm.endDate || ''} onChange={e => setLeaseForm({...leaseForm, endDate: e.target.value})} />
          <Input label="Break Date" type="date" value={leaseForm.breakDate || ''} onChange={e => setLeaseForm({...leaseForm, breakDate: e.target.value})} />
          <Input label="Break Notice (months)" type="number" value={leaseForm.breakNoticeMonths || ''} onChange={e => setLeaseForm({...leaseForm, breakNoticeMonths: e.target.value ? Number(e.target.value) : undefined})} />
          <div className="col-span-2"><Input label="Permitted Use" value={leaseForm.permittedUse || ''} onChange={e => setLeaseForm({...leaseForm, permittedUse: e.target.value})} placeholder="Description of permitted use" /></div>
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setLeaseOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => leaseMut.mutate()} loading={leaseMut.isPending} disabled={!leaseForm.propertyId || !leaseForm.tenantName || !leaseForm.rentAmount}>Create Lease</Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
