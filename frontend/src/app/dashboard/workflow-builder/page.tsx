'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { GitBranch, Play, Plus, Trash2, Copy, XCircle, RefreshCw, Clock, CheckCircle, Settings } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert, Textarea } from '@/components/ui/index';
import { createWorkflowTemplate, listWorkflowTemplates, getWorkflowTemplate, duplicateWorkflowTemplate, deleteWorkflowTemplate, getWorkflowTemplateStats, triggerWorkflow, listWorkflowInstances, getWorkflowInstance, cancelWorkflowInstance, retryWorkflowInstance, getWorkflowInstanceLogs } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const CATEGORIES = [
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'rent_review', label: 'Rent Review' },
  { value: 'end_of_tenancy', label: 'End of Tenancy' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'compliance', label: 'Compliance' },
  { value: 'late_rent', label: 'Late Rent' },
];
const TRIGGER_TYPES = [
  { value: 'manual', label: 'Manual' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'event', label: 'Event' },
  { value: 'webhook', label: 'Webhook' },
];
const STATUS_COLOR: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'purple' | 'orange'> = {
  active: 'green', draft: 'slate', completed: 'blue', failed: 'red', cancelled: 'amber', running: 'purple', pending: 'orange',
};

export default function WorkflowBuilderPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'templates' | 'instances'>('templates');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [instanceDetailId, setInstanceDetailId] = useState<string | null>(null);
  const [triggerId, setTriggerId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: [tab === 'templates' ? 'wf-templates' : 'wf-instances', page],
    queryFn: () => tab === 'templates' ? listWorkflowTemplates({ page, limit: 20 }) : listWorkflowInstances({ page, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: stats } = useQuery({ queryKey: ['wf-stats'], queryFn: getWorkflowTemplateStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['wf-detail', detailId], queryFn: () => getWorkflowTemplate(detailId!), enabled: !!detailId });
  const { data: instanceDetail } = useQuery({ queryKey: ['wf-instance', instanceDetailId], queryFn: () => getWorkflowInstance(instanceDetailId!), enabled: !!instanceDetailId });
  const { data: instanceLogs } = useQuery({ queryKey: ['wf-logs', instanceDetailId], queryFn: () => getWorkflowInstanceLogs(instanceDetailId!), enabled: !!instanceDetailId });
  const items: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createWorkflowTemplate(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-templates'] }); qc.invalidateQueries({ queryKey: ['wf-stats'] }); setCreateOpen(false); setForm({}); toast.success('Template created'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create template'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteWorkflowTemplate(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-templates'] }); qc.invalidateQueries({ queryKey: ['wf-stats'] }); toast.success('Deleted'); },
  });
  const duplicateMut = useMutation({
    mutationFn: (id: string) => duplicateWorkflowTemplate(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-templates'] }); qc.invalidateQueries({ queryKey: ['wf-stats'] }); toast.success('Duplicated'); },
  });
  const triggerMut = useMutation({
    mutationFn: (id: string) => triggerWorkflow({ templateId: id }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-instances'] }); toast.success('Workflow triggered'); },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to trigger'),
  });
  const cancelMut = useMutation({
    mutationFn: (id: string) => cancelWorkflowInstance(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-instances'] }); toast.success('Instance cancelled'); },
  });
  const retryMut = useMutation({
    mutationFn: (id: string) => retryWorkflowInstance(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['wf-instances'] }); toast.success('Instance retried'); },
  });

  return (
    <DashboardShell title="Visual Workflow Builder" subtitle="Design, trigger, and monitor automated property management workflows">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Templates" value={stats.total_templates ?? stats.total ?? 0} icon={<GitBranch className="w-4 h-4" />} />
          <StatCard label="Active Templates" value={stats.active_templates ?? stats.active ?? 0} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Total Runs" value={stats.total_instances ?? 0} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="Running" value={stats.running_instances ?? 0} icon={<Settings className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <div className="flex bg-surface-subtle rounded-lg p-0.5">
            <button onClick={() => { setTab('templates'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'templates' ? 'bg-white shadow-sm text-txt' : 'text-txt-muted'}`}>Templates</button>
            <button onClick={() => { setTab('instances'); setPage(1); }} className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${tab === 'instances' ? 'bg-white shadow-sm text-txt' : 'text-txt-muted'}`}>Instances / Runs</button>
          </div>
          <div className="flex gap-2">
            {tab === 'templates' && <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setCreateOpen(true); }}>New Template</Button>}
          </div>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<GitBranch className="w-6 h-6" />} title={tab === 'templates' ? 'No workflow templates' : 'No workflow runs'} description={tab === 'templates' ? 'Create your first workflow template to automate property management tasks.' : 'Trigger a workflow to see its execution history here.'} />
        ) : tab === 'templates' ? (
          <div className="space-y-3">{(items as any[]).map((t: any) => (
            <div key={t.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center flex-shrink-0"><GitBranch className="w-5 h-5 text-indigo-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{t.name}</span><Badge color={STATUS_COLOR[t.is_active ? 'active' : 'draft'] ?? 'slate'}>{t.is_active ? 'Active' : 'Draft'}</Badge></div>
                  <div className="text-xs text-txt-faint">{t.description?.slice(0, 80)}</div>
                  <div className="text-xs text-txt-faint">{t.category} · {t.trigger_type} trigger · {(t.steps?.length ?? 0)} steps</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailId(t.id)}>View</Button>
                <Button variant="secondary" size="sm" onClick={() => triggerMut.mutate(t.id)} loading={triggerMut.isPending && triggerId === t.id} leftIcon={<Settings className="w-3 h-3" />}>Run</Button>
                <button onClick={() => { duplicateMut.mutate(t.id); }} className="p-1.5 rounded text-txt-faint hover:text-blue-500 hover:bg-blue-50"><Copy className="w-3.5 h-3.5" /></button>
                <button onClick={() => { if (confirm('Delete this template?')) deleteMut.mutate(t.id); }} className="p-1.5 rounded text-txt-faint hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}</div>
        ) : (
          <div className="space-y-3">{(items as any[]).map((inst: any) => (
            <div key={inst.id} className="card flex items-center justify-between p-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-full bg-cyan-50 flex items-center justify-center flex-shrink-0"><Play className="w-5 h-5 text-cyan-500" /></div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="text-sm font-medium">{inst.template_name || inst.template_id?.slice(0, 8)}</span><Badge color={STATUS_COLOR[inst.status] ?? 'slate'}>{inst.status}</Badge></div>
                  <div className="text-xs text-txt-faint">Current step: {inst.current_step || '—'}</div>
                  <div className="text-xs text-txt-faint">Started {inst.started_at ? new Date(inst.started_at).toLocaleString() : '—'} · Completed {inst.completed_at ? new Date(inst.completed_at).toLocaleString() : '—'}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setInstanceDetailId(inst.id)}>Logs</Button>
                {(inst.status === 'pending' || inst.status === 'running') && <button onClick={() => cancelMut.mutate(inst.id)} className="p-1.5 rounded text-txt-faint hover:text-red-500 hover:bg-red-50"><XCircle className="w-3.5 h-3.5" /></button>}
                {inst.status === 'failed' && <button onClick={() => retryMut.mutate(inst.id)} className="p-1.5 rounded text-txt-faint hover:text-green-500 hover:bg-green-50"><RefreshCw className="w-3.5 h-3.5" /></button>}
              </div>
            </div>
          ))}</div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Workflow Template" size="lg">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Input label="Name" value={form.name || ''} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. New Tenant Onboarding" required /></div>
          <div className="col-span-2"><Input label="Description" value={form.description || ''} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe what this workflow does..." /></div>
          <Select label="Category" value={form.category || ''} onChange={e => setForm({...form, category: e.target.value})} options={[{value:'',label:'Select...'},...CATEGORIES]} />
          <Select label="Trigger Type" value={form.triggerType || 'manual'} onChange={e => setForm({...form, triggerType: e.target.value})} options={TRIGGER_TYPES} />
          <div className="col-span-2">
            <Textarea label="Steps (JSON array)" value={form.steps ? (typeof form.steps === 'string' ? form.steps : JSON.stringify(form.steps, null, 2)) : '[]'} onChange={e => setForm({...form, steps: e.target.value})} rows={8} placeholder='[{"name":"Send Email","type":"email","config":{}}]' hint="Each step object in the JSON array" />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!form.name || !form.category}>Create</Button>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Template Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-txt-muted block">Name</span><span className="text-sm font-medium">{detail.name}</span></div>
          <div className="col-span-2"><span className="text-xs text-txt-muted block">Description</span><span className="text-sm">{detail.description || '—'}</span></div>
          <div><span className="text-xs text-txt-muted block">Category</span><Badge color="blue">{detail.category}</Badge></div>
          <div><span className="text-xs text-txt-muted block">Trigger</span><span className="text-sm">{detail.trigger_type}</span></div>
          <div><span className="text-xs text-txt-muted block">Status</span><Badge color={detail.is_active ? 'green' : 'slate'}>{detail.is_active ? 'Active' : 'Draft'}</Badge></div>
          <div><span className="text-xs text-txt-muted block">Steps</span><span className="text-sm">{(detail.steps?.length ?? 0)} steps defined</span></div>
          {detail.steps?.length > 0 && <div className="col-span-2"><span className="text-xs text-txt-muted block">Steps Detail</span><pre className="text-xs bg-surface-muted p-3 rounded-lg max-h-48 overflow-auto mt-1">{JSON.stringify(detail.steps, null, 2)}</pre></div>}
        </div>}
      </Modal>

      <Modal open={!!instanceDetailId} onClose={() => setInstanceDetailId(null)} title="Instance Logs" size="xl">
        {instanceDetail && <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><span className="text-xs text-txt-muted block">Template</span><span className="text-sm font-medium">{instanceDetail.template_name || instanceDetail.template_id}</span></div>
            <div><span className="text-xs text-txt-muted block">Status</span><Badge color={STATUS_COLOR[instanceDetail.status] ?? 'slate'}>{instanceDetail.status}</Badge></div>
            <div><span className="text-xs text-txt-muted block">Started</span><span className="text-sm">{instanceDetail.started_at ? new Date(instanceDetail.started_at).toLocaleString() : '—'}</span></div>
            <div><span className="text-xs text-txt-muted block">Completed</span><span className="text-sm">{instanceDetail.completed_at ? new Date(instanceDetail.completed_at).toLocaleString() : '—'}</span></div>
            <div><span className="text-xs text-txt-muted block">Current Step</span><span className="text-sm">{instanceDetail.current_step || '—'}</span></div>
          </div>
          <div>
            <span className="text-xs text-txt-muted block mb-2">Execution Logs</span>
            {instanceLogs?.length > 0 ? (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {(instanceLogs as any[]).map((log: any, i: number) => (
                  <div key={i} className="text-xs bg-surface-muted p-3 rounded-lg border border-surface-muted">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-txt-secondary">{log.step_name || log.step || `Step ${i + 1}`}</span>
                      <Badge color={STATUS_COLOR[log.status] ?? 'slate'}>{log.status}</Badge>
                      {log.timestamp && <span className="text-txt-faint ml-auto">{new Date(log.timestamp).toLocaleString()}</span>}
                    </div>
                    {log.message && <p className="text-txt-muted mt-1">{log.message}</p>}
                    {log.error && <p className="text-red-600 mt-1">{log.error}</p>}
                    {log.details && <pre className="text-txt-muted mt-1 overflow-x-auto">{typeof log.details === 'string' ? log.details : JSON.stringify(log.details, null, 2)}</pre>}
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-txt-faint">No logs available.</p>}
          </div>
        </div>}
      </Modal>
    </DashboardShell>
  );
}
