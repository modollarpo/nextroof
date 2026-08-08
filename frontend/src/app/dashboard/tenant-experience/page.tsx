'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Wrench, FileText, Star, Plus, Trash2, CheckCircle, Eye, Share2, MessageSquare, Home, DollarSign, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { listMaintenanceRequests, createMaintenanceRequest, getMaintenanceRequest, updateMaintenanceRequest, completeMaintenanceRequest, rateMaintenanceRequest, deleteMaintenanceRequest, listTenantDocuments, uploadTenantDocument, shareDocumentWithTenant, deleteTenantDocument, listTenantReviews, createTenantReview, publishReview, deleteReview, getMaintenanceRequestStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function TenantExperiencePage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'maintenance' | 'documents' | 'reviews'>('maintenance');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [completeOpen, setCompleteOpen] = useState<string | null>(null);
  const [rateOpen, setRateOpen] = useState<string | null>(null);
  const [form, setForm] = useState<any>({});
  const [completeForm, setCompleteForm] = useState<any>({});
  const [rateForm, setRateForm] = useState<any>({ rating: 5 });

  const qk = tab === 'maintenance' ? 'tenant-maint' : tab === 'documents' ? 'tenant-docs' : 'tenant-reviews';
  const { data, isLoading } = useQuery({
    queryKey: [qk, page],
    queryFn: () => tab === 'maintenance' ? listMaintenanceRequests({ page, limit: 20 })
      : tab === 'documents' ? listTenantDocuments({ page, limit: 20 })
      : listTenantReviews({ page, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: stats } = useQuery({ queryKey: ['tenant-maint-stats'], queryFn: getMaintenanceRequestStats, staleTime: 60_000 });
  const { data: detail } = useQuery({
    queryKey: ['tenant-detail', tab, detailId],
    queryFn: () => tab === 'maintenance' ? getMaintenanceRequest(detailId!)
      : tab === 'documents' ? null
      : null,
    enabled: !!detailId && tab === 'maintenance',
  });
  const items: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => tab === 'maintenance' ? createMaintenanceRequest(form)
      : tab === 'documents' ? uploadTenantDocument(form)
      : createTenantReview(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: [qk] }); if (tab === 'maintenance') qc.invalidateQueries({ queryKey: ['tenant-maint-stats'] }); setCreateOpen(false); toast.success('Created'); },
    onError: () => toast.error('Failed to create'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => tab === 'maintenance' ? deleteMaintenanceRequest(id)
      : tab === 'documents' ? deleteTenantDocument(id)
      : deleteReview(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: [qk] }); if (tab === 'maintenance') qc.invalidateQueries({ queryKey: ['tenant-maint-stats'] }); toast.success('Deleted'); },
  });
  const completeMut = useMutation({
    mutationFn: () => completeMaintenanceRequest(completeOpen!, completeForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenant-maint'] }); qc.invalidateQueries({ queryKey: ['tenant-maint-stats'] }); setCompleteOpen(null); toast.success('Completed'); },
  });
  const rateMut = useMutation({
    mutationFn: () => rateMaintenanceRequest(rateOpen!, rateForm),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenant-maint'] }); setRateOpen(null); toast.success('Rated'); },
  });
  const shareMut = useMutation({
    mutationFn: (id: string) => shareDocumentWithTenant(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenant-docs'] }); toast.success('Shared with tenant'); },
  });
  const publishMut = useMutation({
    mutationFn: (id: string) => publishReview(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenant-reviews'] }); toast.success('Review published'); },
  });

  const createTitle = tab === 'maintenance' ? 'New Maintenance Request' : tab === 'documents' ? 'Upload Document' : 'New Review';

  return (
    <DashboardShell title="Tenant Experience Platform" subtitle="Manage maintenance, documents, and reviews for your tenants">
      <div className="page-container section-gap">
        {stats && tab === 'maintenance' && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Open" value={stats.open ?? 0} icon={<Wrench className="w-4 h-4" />} />
          <StatCard label="In Progress" value={stats.in_progress ?? 0} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="Completed" value={stats.completed ?? 0} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Total" value={stats.total ?? 0} icon={<Home className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-slate-100 rounded-lg p-0.5">
            <button onClick={() => { setTab('maintenance'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'maintenance' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Maintenance</button>
            <button onClick={() => { setTab('documents'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'documents' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Documents</button>
            <button onClick={() => { setTab('reviews'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'reviews' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Reviews</button>
          </div>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>{tab === 'maintenance' ? 'New Request' : tab === 'documents' ? 'Upload' : 'New Review'}</Button>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={tab === 'maintenance' ? <Wrench className="w-6 h-6" /> : tab === 'documents' ? <FileText className="w-6 h-6" /> : <Star className="w-6 h-6" />}
            title={tab === 'maintenance' ? 'No maintenance requests' : tab === 'documents' ? 'No documents' : 'No reviews'}
            description={tab === 'maintenance' ? 'Create maintenance requests for tenant properties.' : tab === 'documents' ? 'Upload documents to share with tenants.' : 'Reviews from tenants will appear here.'} />
        ) : tab === 'maintenance' ? (
          <div className="space-y-3">{(items as any[]).map((m: any) => (
            <div key={m.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0"><Wrench className="w-5 h-5 text-amber-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{m.title}</span><Badge color={m.status === 'completed' ? 'green' : m.status === 'in_progress' ? 'blue' : m.priority === 'urgent' ? 'red' : 'amber'}>{m.status || m.priority}</Badge></div>
                  <div className="text-xs text-slate-400">{m.category} · {m.property_id?.slice(0,8)} · {m.tenant_id?.slice(0,8)}</div>
                  <div className="text-xs text-slate-400">{m.description?.slice(0, 80)}{m.description?.length > 80 ? '...' : ''}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(m.id)}>View</Button>
                {m.status !== 'completed' && <Button variant="secondary" size="sm" onClick={() => { setCompleteOpen(m.id); setCompleteForm({}); }}>Complete</Button>}
                {m.status === 'completed' && !m.tenant_rating && <Button variant="secondary" size="sm" onClick={() => { setRateOpen(m.id); setRateForm({ rating: 5 }); }}>Rate</Button>}
                <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(m.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ) : tab === 'documents' ? (
          <div className="space-y-3">{(items as any[]).map((d: any) => (
            <div key={d.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center flex-shrink-0"><FileText className="w-5 h-5 text-blue-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{d.name}</span><Badge color="blue">{d.type}</Badge></div>
                  <div className="text-xs text-slate-400">{d.tenant_id?.slice(0,8)} · {d.file_size ? `${(d.file_size / 1024).toFixed(0)}KB` : ''} · {d.shared_with_tenant ? 'Shared' : 'Not shared'}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!d.shared_with_tenant && <Button variant="secondary" size="sm" leftIcon={<Share2 className="w-3.5 h-3.5" />} onClick={() => shareMut.mutate(d.id)}>Share</Button>}
                <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(d.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ) : (
          <div className="space-y-3">{(items as any[]).map((r: any) => (
            <div key={r.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center flex-shrink-0"><Star className="w-5 h-5 text-purple-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span><Badge color={r.is_published ? 'green' : 'amber'}>{r.is_published ? 'Published' : 'Draft'}</Badge></div>
                  <div className="text-xs text-slate-400">{r.category || 'General'} · {r.property_id?.slice(0,8)}</div>
                  {r.review_text && <div className="text-xs text-slate-400 mt-1">&ldquo;{r.review_text.slice(0, 100)}&rdquo;</div>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!r.is_published && <Button variant="secondary" size="sm" onClick={() => publishMut.mutate(r.id)}>Publish</Button>}
                <button onClick={() => { if (confirm('Delete?')) deleteMut.mutate(r.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={createTitle} size="md">
        {tab === 'maintenance' ? (
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tenant ID" value={form.tenantId || ''} onChange={e => setForm({...form, tenantId: e.target.value})} required />
            <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} required />
            <div className="col-span-2"><Input label="Title" value={form.title || ''} onChange={e => setForm({...form, title: e.target.value})} required /></div>
            <div className="col-span-2"><Input label="Description" value={form.description || ''} onChange={e => setForm({...form, description: e.target.value})} required /></div>
            <Select label="Category" value={form.category || ''} onChange={e => setForm({...form, category: e.target.value})} options={[{value:'plumbing',label:'Plumbing'},{value:'electrical',label:'Electrical'},{value:'heating',label:'Heating'},{value:'structural',label:'Structural'},{value:'appliance',label:'Appliance'},{value:'other',label:'Other'}]} />
            <Select label="Priority" value={form.priority || 'standard'} onChange={e => setForm({...form, priority: e.target.value})} options={[{value:'low',label:'Low'},{value:'standard',label:'Standard'},{value:'high',label:'High'},{value:'urgent',label:'Urgent'}]} />
          </div>
        ) : tab === 'documents' ? (
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tenant ID" value={form.tenantId || ''} onChange={e => setForm({...form, tenantId: e.target.value})} required />
            <Input label="Document Name" value={form.name || ''} onChange={e => setForm({...form, name: e.target.value})} required />
            <Select label="Type" value={form.type || ''} onChange={e => setForm({...form, type: e.target.value})} options={[{value:'contract',label:'Contract'},{value:'inventory',label:'Inventory'},{value:'certificate',label:'Certificate'},{value:'invoice',label:'Invoice'},{value:'other',label:'Other'}]} />
            <Input label="URL" value={form.url || ''} onChange={e => setForm({...form, url: e.target.value})} placeholder="https://..." />
            <Input label="File Size (bytes)" type="number" value={form.fileSize || ''} onChange={e => setForm({...form, fileSize: e.target.value ? Number(e.target.value) : undefined})} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tenant ID" value={form.tenantId || ''} onChange={e => setForm({...form, tenantId: e.target.value})} required />
            <Input label="Property ID" value={form.propertyId || ''} onChange={e => setForm({...form, propertyId: e.target.value})} required />
            <Input label="Tenancy ID" value={form.tenancyId || ''} onChange={e => setForm({...form, tenancyId: e.target.value})} />
            <Select label="Rating" value={String(form.rating || 5)} onChange={e => setForm({...form, rating: Number(e.target.value)})} options={[{value:'5',label:'5 - Excellent'},{value:'4',label:'4 - Good'},{value:'3',label:'3 - Average'},{value:'2',label:'2 - Below Average'},{value:'1',label:'1 - Poor'}]} />
            <Select label="Category" value={form.category || ''} onChange={e => setForm({...form, category: e.target.value})} options={[{value:'',label:'General'},{value:'maintenance',label:'Maintenance'},{value:'communication',label:'Communication'},{value:'move_in',label:'Move In'},{value:'move_out',label:'Move Out'}]} />
            <div className="col-span-2"><Input label="Review Text" value={form.reviewText || ''} onChange={e => setForm({...form, reviewText: e.target.value})} placeholder="Write review..." /></div>
          </div>
        )}
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.tenantId}>Create</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Maintenance Request Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Title</span><span className="text-sm font-medium">{detail.title}</span></div>
          <div><span className="text-xs text-slate-500 block">Category</span><Badge color="amber">{detail.category}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Priority</span><Badge color={detail.priority === 'urgent' ? 'red' : detail.priority === 'high' ? 'amber' : 'slate'}>{detail.priority}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Status</span><Badge color={detail.status === 'completed' ? 'green' : 'blue'}>{detail.status}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Assigned To</span><span className="text-sm">{detail.assigned_to || 'Unassigned'}</span></div>
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Description</span><p className="text-sm whitespace-pre-wrap">{detail.description}</p></div>
          <div><span className="text-xs text-slate-500 block">Estimated Cost</span><span className="text-sm">{detail.estimated_cost ? `£${Number(detail.estimated_cost).toLocaleString()}` : 'N/A'}</span></div>
          <div><span className="text-xs text-slate-500 block">Actual Cost</span><span className="text-sm">{detail.actual_cost ? `£${Number(detail.actual_cost).toLocaleString()}` : 'N/A'}</span></div>
          {detail.resolution_notes && <div className="col-span-2"><span className="text-xs text-slate-500 block">Resolution Notes</span><p className="text-sm">{detail.resolution_notes}</p></div>}
          {detail.tenant_rating && <div><span className="text-xs text-slate-500 block">Tenant Rating</span><span className="text-sm">{'★'.repeat(detail.tenant_rating)}</span></div>}
          <div><span className="text-xs text-slate-500 block">Created</span><span className="text-sm">{detail.created_at ? new Date(detail.created_at).toLocaleDateString() : 'N/A'}</span></div>
          {detail.completed_at && <div><span className="text-xs text-slate-500 block">Completed</span><span className="text-sm">{new Date(detail.completed_at).toLocaleDateString()}</span></div>}
        </div>}
      </Modal>

      <Modal open={!!completeOpen} onClose={() => setCompleteOpen(null)} title="Complete Maintenance Request" size="sm">
        <div className="space-y-4">
          <Input label="Actual Cost (£)" type="number" value={completeForm.actualCost || ''} onChange={e => setCompleteForm({...completeForm, actualCost: e.target.value ? Number(e.target.value) : undefined})} />
          <Input label="Resolution Notes" value={completeForm.resolutionNotes || ''} onChange={e => setCompleteForm({...completeForm, resolutionNotes: e.target.value})} placeholder="Describe the resolution..." />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCompleteOpen(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => completeMut.mutate()} loading={completeMut.isPending}>Complete</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!rateOpen} onClose={() => setRateOpen(null)} title="Rate Maintenance Request" size="sm">
        <div className="space-y-4">
          <Select label="Rating" value={String(rateForm.rating || 5)} onChange={e => setRateForm({...rateForm, rating: Number(e.target.value)})} options={[{value:'5',label:'5 - Excellent'},{value:'4',label:'4 - Good'},{value:'3',label:'3 - Average'},{value:'2',label:'2 - Below Average'},{value:'1',label:'1 - Poor'}]} />
          <Input label="Feedback" value={rateForm.feedback || ''} onChange={e => setRateForm({...rateForm, feedback: e.target.value})} placeholder="Optional feedback..." />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setRateOpen(null)}>Cancel</Button>
            <Button variant="primary" onClick={() => rateMut.mutate()} loading={rateMut.isPending}>Submit Rating</Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}