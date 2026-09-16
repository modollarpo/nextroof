'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Upload, RefreshCw, Trash2, FileSearch, Calendar, DollarSign, User, Building, Shield, ExternalLink } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Alert, StatCard } from '@/components/ui/index';
import { getParsedLeases, getParsedLease, parseLeaseDocument, deleteParsedLease, reparseLease, getLeaseParserStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_COLORS: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate'> = {
  completed: 'green',
  failed: 'red',
  pending: 'amber',
};

export default function LeasesPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [propertyId, setPropertyId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['parsed-leases', page, statusFilter],
    queryFn: () => getParsedLeases({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 30_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['lease-stats'],
    queryFn: getLeaseParserStats,
    staleTime: 60_000,
  });

  const { data: detail } = useQuery({
    queryKey: ['parsed-lease', detailId],
    queryFn: () => getParsedLease(detailId!),
    enabled: !!detailId,
  });

  const leases: any[] = data?.results ?? [];

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteParsedLease(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['parsed-leases'] }); qc.invalidateQueries({ queryKey: ['lease-stats'] }); toast.success('Lease deleted'); },
    onError: () => toast.error('Failed to delete lease'),
  });

  const reparseMut = useMutation({
    mutationFn: (id: string) => reparseLease(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['parsed-leases'] }); qc.invalidateQueries({ queryKey: ['parsed-lease', detailId] }); toast.success('Reparse completed'); },
    onError: () => toast.error('Reparse failed'),
  });

  async function handleUpload() {
    if (!file || !propertyId) return;
    setUploading(true);
    try {
      await parseLeaseDocument(propertyId, file);
      toast.success('Lease parsed successfully');
      setUploadOpen(false); setFile(null); setPropertyId('');
      qc.invalidateQueries({ queryKey: ['parsed-leases'] });
      qc.invalidateQueries({ queryKey: ['lease-stats'] });
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? 'Failed to parse lease');
    } finally {
      setUploading(false);
    }
  }

  return (
    <DashboardShell title="Lease Parser" subtitle="AI-powered lease document analysis with Azure OpenAI Vision">
      <div className="page-container section-gap">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard label="Total" value={stats.total} icon={<FileText className="w-4 h-4" />} />
            <StatCard label="Completed" value={stats.completed} icon={<FileSearch className="w-4 h-4" />} />
            <StatCard label="Failed" value={stats.failed} icon={<AlertCircleIcon className="w-4 h-4" />} />
            <StatCard label="Avg Confidence" value={stats.avg_confidence ? `${(stats.avg_confidence * 100).toFixed(0)}%` : '-'} icon={<Shield className="w-4 h-4" />} />
            <StatCard label="Properties" value={stats.unique_properties} icon={<Building className="w-4 h-4" />} />
          </div>
        )}

        <div className="flex items-center justify-between mb-6">
          <div className="flex gap-2">
            <select
              value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
              className="input text-sm w-40"
            >
              <option value="">All Status</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <Button variant="primary" leftIcon={<Upload className="w-4 h-4" />} onClick={() => setUploadOpen(true)}>
            Upload Lease
          </Button>
        </div>

        {isLoading ? <Spinner /> : leases.length === 0 ? (
          <EmptyState icon={<FileText className="w-6 h-6" />} title="No lease documents" description="Upload a lease agreement (PDF or image) to extract key terms using AI." action={{ label: 'Upload Lease', onClick: () => setUploadOpen(true) }} />
        ) : (
          <div className="space-y-3">
            {leases.map((lease: any) => (
              <div key={lease.id} className="card card-hover p-4" onClick={() => setDetailId(lease.id)}>
                <div className="flex items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm text-slate-900 truncate">{lease.file_name ?? 'Lease Document'}</span>
                      <Badge color={STATUS_COLORS[lease.status] ?? 'slate'}>{lease.status}</Badge>
                      {lease.confidence > 0 && <Badge color="blue">{(lease.confidence * 100).toFixed(0)}% confidence</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      {lease.address_line1 && <span>{lease.address_line1}{lease.city ? `, ${lease.city}` : ''}</span>}
                      {lease.rent_amount && <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />£{Number(lease.rent_amount).toLocaleString()} / {lease.rent_frequency ?? 'mo'}</span>}
                      {lease.landlord_name && <span className="flex items-center gap-1"><User className="w-3 h-3" />{lease.landlord_name}</span>}
                      {lease.start_date && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(lease.start_date).toLocaleDateString()}</span>}
                      <span className="text-slate-300">{new Date(lease.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    {lease.status === 'failed' && (
                      <button onClick={e => { e.stopPropagation(); reparseMut.mutate(lease.id); }} className="p-2 rounded-lg text-slate-500 hover:text-blue-500 hover:bg-blue-50 transition-colors" title="Reparse">
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={e => { e.stopPropagation(); if (confirm('Delete this lease record?')) deleteMut.mutate(lease.id); }} className="p-2 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {data && data.total > 20 && (
          <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />
        )}
      </div>

      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Lease Document" size="md">
        <div className="space-y-4">
          <Input label="Property ID" value={propertyId} onChange={e => setPropertyId(e.target.value)} placeholder="UUID of the property" required />
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Lease Document</label>
            <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:border-blue-300 transition-colors cursor-pointer" onClick={() => document.getElementById('lease-file')?.click()}>
              {file ? (
                <div className="flex items-center justify-center gap-2 text-sm text-slate-700">
                  <FileText className="w-5 h-5 text-blue-500" />
                  <span className="font-medium">{file.name}</span>
                  <span className="text-slate-500">({(file.size / 1024 / 1024).toFixed(1)} MB)</span>
                </div>
              ) : (
                <div className="text-sm text-slate-500">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                  <span className="font-medium text-blue-600">Click to upload</span> or drag and drop
                  <p className="text-xs mt-1 text-slate-500">PDF, PNG, JPEG, TIFF or WebP (max 20 MB)</p>
                </div>
              )}
            </div>
            <input id="lease-file" type="file" accept=".pdf,.png,.jpg,.jpeg,.tiff,.webp" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} />
          </div>
          {file && file.size > 20 * 1024 * 1024 && <Alert variant="warning">File exceeds 20 MB limit</Alert>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleUpload} disabled={!file || !propertyId || uploading} loading={uploading}>
              {uploading ? 'Parsing with AI...' : 'Upload & Parse'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="Lease Document Detail" size="lg">
        {detail ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <Badge color={STATUS_COLORS[detail.status] ?? 'slate'}>{detail.status}</Badge>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" leftIcon={<RefreshCw className="w-3 h-3" />} onClick={() => reparseMut.mutate(detail.id)}>Reparse</Button>
                <a href={detail.file_url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm flex items-center gap-1"><ExternalLink className="w-3 h-3" /> View</a>
              </div>
            </div>

            {detail.error_message && <Alert variant="error">{detail.error_message}</Alert>}

            {detail.status === 'completed' && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Rent</span>
                    <p className="text-sm font-semibold text-slate-900">{detail.rent_amount ? `£${Number(detail.rent_amount).toLocaleString()}` : '-'} {detail.rent_frequency ? `/ ${detail.rent_frequency}` : ''}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Deposit</span>
                    <p className="text-sm font-semibold text-slate-900">{detail.deposit_amount ? `£${Number(detail.deposit_amount).toLocaleString()}` : '-'}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Term</span>
                    <p className="text-sm font-semibold text-slate-900">{detail.term_months ? `${detail.term_months} months` : detail.start_date && detail.end_date ? `${new Date(detail.start_date).toLocaleDateString()} – ${new Date(detail.end_date).toLocaleDateString()}` : '-'}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Break Clause</span>
                    <p className="text-sm font-semibold text-slate-900">{detail.break_clause_date ? new Date(detail.break_clause_date).toLocaleDateString() : detail.break_clause_notice_months ? `${detail.break_clause_notice_months} months notice` : '-'}</p>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Landlord</span>
                    <p className="text-sm text-slate-900">{detail.landlord_name ?? '-'}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium">Tenants</span>
                    <p className="text-sm text-slate-900">{detail.tenant_names?.length ? detail.tenant_names.join(', ') : '-'}</p>
                  </div>
                </div>

                {detail.special_clauses?.length > 0 && (
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium mb-2 block">Special Clauses</span>
                    <ul className="space-y-1">
                      {detail.special_clauses.map((clause: string, i: number) => (
                        <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                          {clause}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {detail.key_clauses_summary && (
                  <div>
                    <span className="text-xs text-slate-500 uppercase tracking-wide font-medium mb-2 block">Summary</span>
                    <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3">{detail.key_clauses_summary}</p>
                  </div>
                )}

                <div className="text-xs text-slate-500 flex items-center gap-4 pt-2 border-t border-slate-100">
                  <span>Confidence: {(detail.confidence * 100).toFixed(0)}%</span>
                  <span>Parsed: {detail.parsed_at ? new Date(detail.parsed_at).toLocaleString() : '-'}</span>
                  <span>Uploaded: {new Date(detail.created_at).toLocaleDateString()}</span>
                </div>
              </>
            )}
          </div>
        ) : <Spinner />}
      </Modal>
    </DashboardShell>
  );
}

function AlertCircleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}
