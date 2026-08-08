'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Shield, ShieldCheck, ShieldAlert, Clock, FileText, Plus, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, Spinner, Modal, Input, Select, StatCard, type BadgeColor } from '@/components/ui/index';
import { getRraNotices, getRraStats, createRraNotice } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_COLOR: Record<string, BadgeColor> = {
  draft: 'slate',
  served: 'blue',
  valid: 'green',
  invalid: 'red',
  challenged: 'amber',
  expired: 'slate',
  court_submitted: 'purple',
  court_order: 'green',
};

export default function RraCompliancePage() {
  const [filter, setFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    propertyId: '', tenancyId: '', tenantId: '', landlordId: '',
    noticeType: 'section_8', groundNumber: '', noticePeriodDays: '14',
  });
  const qc = useQueryClient();

  const { data: stats } = useQuery({
    queryKey: ['rra-stats'],
    queryFn: getRraStats,
    staleTime: 60_000,
  });

  const { data: listData, isLoading } = useQuery({
    queryKey: ['rra-notices', filter],
    queryFn: () => getRraNotices({ status: filter, limit: 50 }),
    staleTime: 30_000,
  });

  const create = useMutation({
    mutationFn: () => createRraNotice({
      propertyId: form.propertyId,
      tenancyId: form.tenancyId,
      tenantId: form.tenantId,
      landlordId: form.landlordId,
      noticeType: form.noticeType,
      groundNumber: form.groundNumber || undefined,
      noticePeriodDays: form.noticePeriodDays ? parseInt(form.noticePeriodDays, 10) : undefined,
      servedAt: new Date().toISOString(),
    }),
    onSuccess: () => {
      toast.success('Section 8 notice served');
      setCreateOpen(false);
      setForm({ propertyId: '', tenancyId: '', tenantId: '', landlordId: '', noticeType: 'section_8', groundNumber: '', noticePeriodDays: '14' });
      qc.invalidateQueries({ queryKey: ['rra-notices'] });
      qc.invalidateQueries({ queryKey: ['rra-stats'] });
    },
    onError: () => toast.error('Failed to serve notice'),
  });

  const notices = listData?.notices ?? [];

  return (
    <DashboardShell title="RRA Compliance" subtitle="Renters' Rights Act 2024 — property standards, Section 8 notices and compliance">
      <div className="page-container section-gap">
        <div className="stat-grid">
          <StatCard label="Properties Checked" value={stats?.total ?? 0} icon={<Shield className="w-4 h-4" />} />
          <StatCard label="Compliant" value={stats?.compliant ?? 0} icon={<ShieldCheck className="w-4 h-4" />} />
          <StatCard label="Non-Compliant" value={stats?.nonCompliant ?? 0} icon={<ShieldAlert className="w-4 h-4" />} />
          <StatCard label="Pending Review" value={stats?.pending ?? 0} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="Eviction Notices" value={stats?.evictionNotices ?? 0} icon={<FileText className="w-4 h-4" />} />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="font-bold text-slate-900 text-lg">Eviction Notices</h2>
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCreateOpen(true)}>
            Serve Section 8
          </Button>
        </div>

        <div className="flex gap-2 flex-wrap">
          {['all', 'draft', 'served', 'valid', 'challenged', 'expired', 'court_submitted'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}>
              {f.replace('_', ' ')}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12"><Spinner size="lg" /></div>
        ) : notices.length === 0 ? (
          <EmptyState icon={<FileText className="w-6 h-6" />} title="No eviction notices" description="Serve a Section 8 notice to start the eviction process" />
        ) : (
          <div className="space-y-3">
            {notices.map((n: any) => (
              <div key={n.id} className="card p-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-900 text-sm">{n.propertyId}</p>
                      <Badge color={STATUS_COLOR[n.status] ?? 'slate'}>{n.status.replace('_', ' ')}</Badge>
                      <Badge color="slate">{n.noticeType?.replace('_', ' ')}</Badge>
                      {n.groundNumber && <Badge color="slate">Ground {n.groundNumber}</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Tenancy: {n.tenancyId} · Period: {n.noticePeriodDays ?? '—'} days
                    </p>
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                    {n.servedAt && <span>Served: {new Date(n.servedAt).toLocaleDateString()}</span>}
                    {n.validUntil && <span>Valid until: {new Date(n.validUntil).toLocaleDateString()}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Serve Section 8 Notice" size="md">
          <div className="space-y-4">
            <Input label="Property ID" placeholder="UUID" value={form.propertyId} onChange={e => setForm(f => ({ ...f, propertyId: e.target.value }))} />
            <Input label="Tenancy ID" placeholder="UUID" value={form.tenancyId} onChange={e => setForm(f => ({ ...f, tenancyId: e.target.value }))} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Tenant ID" placeholder="UUID" value={form.tenantId} onChange={e => setForm(f => ({ ...f, tenantId: e.target.value }))} />
              <Input label="Landlord ID" placeholder="UUID" value={form.landlordId} onChange={e => setForm(f => ({ ...f, landlordId: e.target.value }))} />
            </div>
            <Select label="Notice Type" value={form.noticeType} onChange={e => setForm(f => ({ ...f, noticeType: e.target.value }))} options={[
              { value: 'section_8', label: 'Section 8' },
              { value: 'section_8_ground', label: 'Section 8 (ground)' },
              { value: 'section_13_rent_increase', label: 'Section 13 rent increase' },
              { value: 'tenant_notice', label: 'Tenant notice' },
            ]} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Ground Number" placeholder="e.g. 8" value={form.groundNumber} onChange={e => setForm(f => ({ ...f, groundNumber: e.target.value }))} />
              <Input label="Notice Period (days)" type="number" value={form.noticePeriodDays} onChange={e => setForm(f => ({ ...f, noticePeriodDays: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={create.isPending}
                disabled={!form.propertyId.trim() || !form.tenancyId.trim() || !form.tenantId.trim() || !form.landlordId.trim()}
                onClick={() => create.mutate()}>
                {create.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Serve Notice'}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
