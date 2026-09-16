'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Plus, Trash2, Pencil, Eye, Shield, CheckCircle, XCircle, Clock, AlertTriangle, AlertOctagon, Users, Home } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { createBuildingSafetyRegistration, listBuildingSafetyRegistrations, getBuildingSafetyRegistration, updateBuildingSafetyRegistration, deleteBuildingSafetyRegistration, getBuildingSafetyStats, getBuildingSafetyDashboard } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const STATUS_COLORS: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate' | 'purple'> = {
  registered: 'green', pending: 'amber', in_review: 'blue', action_required: 'red', exempt: 'slate',
};

export default function BuildingSafetyPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({});

  const user = useAuthStore(s => s.user);
  const isAgency = user ? ['agent', 'property_manager', 'admin', 'super_admin'].includes(user.role) : false;

  const { data, isLoading, error } = useQuery({
    queryKey: ['building-safety', page, statusFilter],
    queryFn: () => listBuildingSafetyRegistrations({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['building-safety-stats'],
    queryFn: getBuildingSafetyStats,
    enabled: isAgency,
    staleTime: 60_000,
  });

  const { data: dashboard } = useQuery({
    queryKey: ['building-safety-dashboard'],
    queryFn: getBuildingSafetyDashboard,
    staleTime: 30_000,
  });

  const { data: detail } = useQuery({
    queryKey: ['building-safety-detail', detailId],
    queryFn: () => getBuildingSafetyRegistration(detailId!),
    enabled: !!detailId,
  });

  const { data: editData } = useQuery({
    queryKey: ['building-safety-edit', editId],
    queryFn: () => getBuildingSafetyRegistration(editId!),
    enabled: !!editId,
  });

  const items: any[] = data?.results ?? [];
  const registrations: any[] = dashboard?.registrations ?? [];

  const createMut = useMutation({
    mutationFn: () => createBuildingSafetyRegistration(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['building-safety'] }); qc.invalidateQueries({ queryKey: ['building-safety-stats'] }); qc.invalidateQueries({ queryKey: ['building-safety-dashboard'] }); setCreateOpen(false); toast.success('Building registered'); },
    onError: () => toast.error('Failed to register building'),
  });

  const updateMut = useMutation({
    mutationFn: () => updateBuildingSafetyRegistration(editId!, form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['building-safety'] }); qc.invalidateQueries({ queryKey: ['building-safety-stats'] }); qc.invalidateQueries({ queryKey: ['building-safety-dashboard'] }); setEditId(null); toast.success('Updated'); },
    onError: () => toast.error('Failed to update'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteBuildingSafetyRegistration(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['building-safety'] }); qc.invalidateQueries({ queryKey: ['building-safety-stats'] }); qc.invalidateQueries({ queryKey: ['building-safety-dashboard'] }); toast.success('Deleted'); },
  });

  if (error) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  return (
    <DashboardShell title="Building Safety Act" subtitle="Compliance management for UK Building Safety Act 2022">
      <div className="page-container section-gap">
        {stats && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
              <StatCard label="Total Buildings" value={stats.total} icon={<Building2 className="w-4 h-4" />} />
              <StatCard label="Registered" value={stats.registered} icon={<CheckCircle className="w-4 h-4" />} />
              <StatCard label="Pending" value={stats.pending} icon={<Clock className="w-4 h-4" />} />
              <StatCard label="Action Required" value={stats.action_required} icon={<AlertOctagon className="w-4 h-4" />} />
              <StatCard label="Exempt" value={stats.exempt} icon={<Shield className="w-4 h-4" />} />
              <StatCard label="Responsible Persons" value={stats.responsible_persons} icon={<Users className="w-4 h-4" />} />
            </div>
            {dashboard?.overdue > 0 && (
              <Alert variant="error">
                <AlertTriangle className="w-4 h-4" />
                {dashboard.overdue} building{dashboard.overdue !== 1 ? 's' : ''} with overdue assessments
              </Alert>
            )}
          </>
        )}

        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-2">
            <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="input text-sm w-40">
              <option value="">All Status</option>
              <option value="registered">Registered</option>
              <option value="pending">Pending</option>
              <option value="in_review">In Review</option>
              <option value="action_required">Action Required</option>
              <option value="exempt">Exempt</option>
            </select>
          </div>
          {isAgency && <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>Register Building</Button>}
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<Building2 className="w-6 h-6" />} title="No buildings registered" description="Register buildings to track Building Safety Act compliance." action={isAgency ? { label: 'Register Building', onClick: () => { setForm({}); setCreateOpen(true); } } : undefined} />
        ) : (
          <div className="space-y-3">
            {items.map((b: any) => (
              <div key={b.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0">
                    <Building2 className="w-5 h-5 text-blue-500" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">{b.building_name || b.buildingName}</span>
                      <Badge color={STATUS_COLORS[b.registration_status ?? b.registrationStatus] ?? 'slate'}>{b.registration_status || b.registrationStatus || 'Not started'}</Badge>
                      {(b.registration_number || b.registrationNumber) && <span className="text-xs text-slate-500">Reg: {b.registration_number || b.registrationNumber}</span>}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {b.building_address || b.buildingAddress || `${b.address_line1 || b.addressLine1 || ''}, ${b.city || ''}`}
                      {b.building_height || b.buildingHeight ? ` · ${b.building_height || b.buildingHeight}` : ''}
                      {b.building_stories || b.buildingStories ? ` · ${b.building_stories || b.buildingStories} storeys` : ''}
                    </div>
                    <div className="text-xs text-slate-500">
                      {b.responsible_person || b.responsiblePerson ? `RP: ${b.responsible_person || b.responsiblePerson}` : ''}
                      {(b.next_assessment_date || b.nextAssessmentDate) ? ` · Next: ${new Date(b.next_assessment_date || b.nextAssessmentDate).toLocaleDateString()}` : ''}
                    </div>
                  </div>
                </div>
                {isAgency && (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDetailId(b.id)}>Details</Button>
                  <button onClick={() => { setForm(b); setEditId(b.id); }} className="p-1.5 rounded text-slate-500 hover:text-blue-500 hover:bg-blue-50 transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                  <button onClick={() => { if (confirm('Delete this registration?')) deleteMut.mutate(b.id); }} className="p-1.5 rounded text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
                )}
              </div>
            ))}
          </div>
        )}

        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Register Building" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} placeholder="UUID of the property" required />
          <Input label="Building Name" value={form.buildingName || ''} onChange={e => setForm({...form, buildingName: e.target.value})} placeholder="e.g. Riverside Tower" required />
          <Input label="Building Address" value={form.buildingAddress || ''} onChange={e => setForm({...form, buildingAddress: e.target.value})} placeholder="Full address" />
          <Input label="Height" value={form.buildingHeight || ''} onChange={e => setForm({...form, buildingHeight: e.target.value})} placeholder="e.g. 18m" />
          <Input label="Stories" type="number" value={form.buildingStories || ''} onChange={e => setForm({...form, buildingStories: e.target.value ? Number(e.target.value) : undefined})} placeholder="Number of floors" />
          <Select label="Building Use" value={form.buildingUse || ''} onChange={e => setForm({...form, buildingUse: e.target.value})} options={[
            { value: '', label: 'Select...' },
            { value: 'residential', label: 'Residential' },
            { value: 'mixed_use', label: 'Mixed Use' },
            { value: 'commercial', label: 'Commercial' },
          ]} />
          <Input label="Responsible Person" value={form.responsiblePerson || ''} onChange={e => setForm({...form, responsiblePerson: e.target.value})} placeholder="Name" />
          <Input label="RP Email" value={form.responsiblePersonEmail || ''} onChange={e => setForm({...form, responsiblePersonEmail: e.target.value})} placeholder="Email" />
          <Input label="Accountable Person" value={form.accountablePerson || ''} onChange={e => setForm({...form, accountablePerson: e.target.value})} placeholder="Name" />
          <Input label="Principal Contractor" value={form.principalContractor || ''} onChange={e => setForm({...form, principalContractor: e.target.value})} placeholder="Company name" />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.propertyId || !form.buildingName}>Register</Button>
        </div>
      </Modal>

      <Modal open={!!editId} onClose={() => setEditId(null)} title="Edit Registration" size="md">
        {editData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input label="Building Name" value={form.buildingName || editData.buildingName || ''} onChange={e => setForm({...form, buildingName: e.target.value})} />
              <Select label="Status" value={form.registrationStatus || editData.registration_status || ''} onChange={e => setForm({...form, registrationStatus: e.target.value})} options={[
                { value: 'pending', label: 'Pending' },
                { value: 'in_review', label: 'In Review' },
                { value: 'registered', label: 'Registered' },
                { value: 'action_required', label: 'Action Required' },
                { value: 'exempt', label: 'Exempt' },
              ]} />
              <Input label="Registration Number" value={form.registrationNumber || editData.registration_number || ''} onChange={e => setForm({...form, registrationNumber: e.target.value})} />
              <Input label="Next Assessment Date" type="date" value={form.nextAssessmentDate || (editData.next_assessment_date ? new Date(editData.next_assessment_date).toISOString().split('T')[0] : '')} onChange={e => setForm({...form, nextAssessmentDate: e.target.value})} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setEditId(null)}>Cancel</Button>
              <Button variant="primary" onClick={() => updateMut.mutate()} loading={updateMut.isPending}>Save</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Building Details" size="lg">
        {detail && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-4">
              <div><span className="text-xs text-slate-500 block">Building</span><span className="text-sm font-medium">{detail.building_name}</span></div>
              <div><span className="text-xs text-slate-500 block">Status</span><Badge color={STATUS_COLORS[detail.registration_status] ?? 'slate'}>{detail.registration_status || 'Not started'}</Badge></div>
              <div><span className="text-xs text-slate-500 block">Registration</span><span className="text-sm">{detail.registration_number || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Address</span><span className="text-sm">{detail.building_address || `${detail.address_line1 || ''}, ${detail.city || ''}`}</span></div>
              <div><span className="text-xs text-slate-500 block">Height / Storeys</span><span className="text-sm">{detail.building_height || 'N/A'} / {detail.building_stories || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Use</span><span className="text-sm">{detail.building_use || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Responsible Person</span><span className="text-sm">{detail.responsible_person || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Accountable Person</span><span className="text-sm">{detail.accountable_person || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Principal Contractor</span><span className="text-sm">{detail.principal_contractor || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Next Assessment</span><span className="text-sm">{detail.next_assessment_date ? new Date(detail.next_assessment_date).toLocaleDateString() : 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Registered At</span><span className="text-sm">{detail.registered_at ? new Date(detail.registered_at).toLocaleDateString() : 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Created</span><span className="text-sm">{detail.created_at ? new Date(detail.created_at).toLocaleDateString() : 'N/A'}</span></div>
            </div>
            {(detail.fire_risk_assessment || detail.compliance_documents) && (
              <div>
                <h4 className="text-sm font-medium text-slate-700 mb-2">Compliance Documents</h4>
                <pre className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg overflow-auto max-h-48">{JSON.stringify(detail.fire_risk_assessment || detail.compliance_documents, null, 2)}</pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
