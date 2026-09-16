'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Shield, Plus, Trash2, User, Eye, CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { createRightToRentCheck, listRightToRentChecks, getRightToRentCheck, deleteRightToRentCheck, getRightToRentCheckStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_COLORS: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate'> = {
  pass: 'green', fail: 'red', pending: 'amber', error: 'red',
};

export default function RightToRentPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [tenantId, setTenantId] = useState('');
  const [checkMethod, setCheckMethod] = useState<'document' | 'share_code'>('share_code');
  const [shareCode, setShareCode] = useState('');
  const [documentUrl, setDocumentUrl] = useState('');
  const [documentType, setDocumentType] = useState('passport');
  const [selfieUrl, setSelfieUrl] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['right-to-rent', page, statusFilter],
    queryFn: () => listRightToRentChecks({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 15_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['right-to-rent-stats'],
    queryFn: getRightToRentCheckStats,
    staleTime: 60_000,
  });

  const { data: detail } = useQuery({
    queryKey: ['right-to-rent-detail', detailId],
    queryFn: () => getRightToRentCheck(detailId!),
    enabled: !!detailId,
  });

  const checks: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: () => createRightToRentCheck({
      tenantId,
      shareCode: checkMethod === 'share_code' ? shareCode : undefined,
      documentUrl: checkMethod === 'document' ? documentUrl : undefined,
      documentType: checkMethod === 'document' ? documentType : undefined,
      selfieUrl: checkMethod === 'document' && selfieUrl ? selfieUrl : undefined,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['right-to-rent'] }); qc.invalidateQueries({ queryKey: ['right-to-rent-stats'] }); setCreateOpen(false); toast.success('Check submitted'); },
    onError: () => toast.error('Failed to submit check'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteRightToRentCheck(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['right-to-rent'] }); qc.invalidateQueries({ queryKey: ['right-to-rent-stats'] }); toast.success('Deleted'); },
  });

  return (
    <DashboardShell title="Right to Rent Checks" subtitle="UK Right to Rent compliance checks with AI-powered document verification">
      <div className="page-container section-gap">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard label="Total" value={stats.total} icon={<Shield className="w-4 h-4" />} />
            <StatCard label="Passed" value={stats.passed} icon={<CheckCircle className="w-4 h-4" />} />
            <StatCard label="Failed" value={stats.failed} icon={<XCircle className="w-4 h-4" />} />
            <StatCard label="Pending" value={stats.pending} icon={<Clock className="w-4 h-4" />} />
            <StatCard label="Errors" value={stats.errors} icon={<AlertTriangle className="w-4 h-4" />} />
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="input text-sm w-36">
            <option value="">All Status</option>
            <option value="pass">Pass</option>
            <option value="fail">Fail</option>
            <option value="pending">Pending</option>
            <option value="error">Error</option>
          </select>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>New Check</Button>
        </div>

        {isLoading ? <Spinner /> : checks.length === 0 ? (
          <EmptyState icon={<Shield className="w-6 h-6" />} title="No Right to Rent checks" description="Submit a share code or document to verify a tenant's right to rent." action={{ label: 'New Check', onClick: () => setCreateOpen(true) }} />
        ) : (
          <div className="space-y-3">
            {checks.map((c: any) => (
              <div key={c.id} className="card flex items-center justify-between p-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center flex-shrink-0">
                    <Shield className="w-5 h-5 text-purple-500" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-800">{c.tenant_name}</span>
                      <Badge color={STATUS_COLORS[c.status] ?? 'slate'}>{c.status}</Badge>
                      <span className="text-xs text-slate-500">{c.check_type === 'share_code' ? 'Share Code' : c.document_type}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {c.tenant_email} · {c.checked_at ? `Checked ${new Date(c.checked_at).toLocaleDateString()}` : 'Pending review'}
                      {c.result && ` · ${c.result}`}
                    </div>
                    {c.expiry_date && <div className="text-xs text-amber-500">Expires: {new Date(c.expiry_date).toLocaleDateString()}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDetailId(c.id)}>Details</Button>
                  <button onClick={() => { if (confirm('Delete this check?')) deleteMut.mutate(c.id); }} className="p-1.5 rounded text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}

        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Right to Rent Check" size="md">
        <div className="space-y-4">
          <Input label="Tenant ID" value={tenantId} onChange={e => setTenantId(e.target.value)} placeholder="UUID of the tenant" required />
          <Select label="Check Method" value={checkMethod} onChange={e => setCheckMethod(e.target.value as any)} options={[
            { value: 'share_code', label: 'Share Code' },
            { value: 'document', label: 'Document (Passport/Driving Licence)' },
          ]} />
          {checkMethod === 'share_code' ? (
            <Input label="Share Code" value={shareCode} onChange={e => setShareCode(e.target.value)} placeholder="e.g. X9AB12C34D" />
          ) : (
            <>
              <Select label="Document Type" value={documentType} onChange={e => setDocumentType(e.target.value)} options={[
                { value: 'passport', label: 'Passport' },
                { value: 'driving_licence', label: 'Driving Licence' },
                { value: 'national_id', label: 'National ID Card' },
              ]} />
              <Input label="Document URL" value={documentUrl} onChange={e => setDocumentUrl(e.target.value)} placeholder="https://... or blob URL" />
              <Input label="Selfie URL (Optional for Face Match)" value={selfieUrl} onChange={e => setSelfieUrl(e.target.value)} placeholder="https://... or blob URL" />
            </>
          )}
          <Alert variant="info">AI will analyse the submitted information and return a pass/fail result.</Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => createMut.mutate()} loading={createMut.isPending} disabled={!tenantId || (checkMethod === 'share_code' && !shareCode) || (checkMethod === 'document' && !documentUrl)}>
              {createMut.isPending ? 'Checking...' : 'Submit Check'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Check Details" size="md">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><span className="text-xs text-slate-500 block">Tenant</span><span className="text-sm font-medium">{detail.tenant_name}</span></div>
              <div><span className="text-xs text-slate-500 block">Status</span><Badge color={STATUS_COLORS[detail.status] ?? 'slate'}>{detail.status}</Badge></div>
              <div><span className="text-xs text-slate-500 block">Method</span><span className="text-sm">{detail.check_type === 'share_code' ? `Share Code: ${detail.share_code}` : `${detail.document_type}`}</span></div>
              <div><span className="text-xs text-slate-500 block">Result</span><span className="text-sm">{detail.result || 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Checked At</span><span className="text-sm">{detail.checked_at ? new Date(detail.checked_at).toLocaleString() : 'N/A'}</span></div>
              <div><span className="text-xs text-slate-500 block">Expires</span><span className="text-sm">{detail.expiry_date ? new Date(detail.expiry_date).toLocaleDateString() : 'N/A'}</span></div>
            </div>
            {detail.notes && (
              <div>
                <span className="text-xs text-slate-500 block mb-1">Notes</span>
                <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">{detail.notes}</p>
              </div>
            )}
            {detail.document_analysis && (
              <div>
                <span className="text-xs text-slate-500 block mb-1">AI Analysis</span>
                <pre className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg overflow-auto max-h-48">{JSON.stringify(detail.document_analysis, null, 2)}</pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
