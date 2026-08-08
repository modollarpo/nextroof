'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { Sparkles, Trash2, RefreshCw, Image as ImageIcon, Clock, CheckCircle, AlertTriangle, Home, Eye } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, Select, StatCard, Alert } from '@/components/ui/index';
import { createVirtualStaging, getVirtualStagingJobs, deleteVirtualStagingJob, retryVirtualStagingJob, getVirtualStagingStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STYLE_LABELS: Record<string, string> = {
  modern: 'Modern', luxury: 'Luxury', minimalist: 'Minimalist', traditional: 'Traditional', scandinavian: 'Scandinavian',
};

const STATUS_COLORS: Record<string, 'green' | 'red' | 'amber' | 'blue' | 'slate'> = {
  completed: 'green', failed: 'red', pending: 'amber',
};

export default function VirtualStagingPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [propertyId, setPropertyId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [style, setStyle] = useState('modern');
  const [roomType, setRoomType] = useState('');
  const [mediaId, setMediaId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['virtual-staging', page, statusFilter],
    queryFn: () => getVirtualStagingJobs({ page, limit: 20, status: statusFilter || undefined }),
    staleTime: 30_000,
  });

  const { data: stats } = useQuery({
    queryKey: ['virtual-staging-stats'],
    queryFn: getVirtualStagingStats,
    staleTime: 60_000,
  });

  const { data: preview } = useQuery({
    queryKey: ['virtual-staging-job', previewId],
    queryFn: () => getVirtualStagingJobs({ limit: 1 }).then(d => d.results?.find((r: any) => r.id === previewId)),
    enabled: !!previewId,
  });

  const jobs: any[] = data?.results ?? [];

  const createMut = useMutation({
    mutationFn: (dto: any) => createVirtualStaging(dto),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['virtual-staging'] }); qc.invalidateQueries({ queryKey: ['virtual-staging-stats'] }); setCreateOpen(false); toast.success('Staging job created'); },
    onError: () => toast.error('Failed to create staging job'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteVirtualStagingJob(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['virtual-staging'] }); qc.invalidateQueries({ queryKey: ['virtual-staging-stats'] }); toast.success('Deleted'); },
  });

  const retryMut = useMutation({
    mutationFn: (id: string) => retryVirtualStagingJob(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['virtual-staging'] }); toast.success('Retrying...'); },
  });

  function resetForm() {
    setPropertyId(''); setImageUrl(''); setStyle('modern'); setRoomType(''); setMediaId('');
  }

  function handleCreate() {
    if (!propertyId || !imageUrl) return toast.error('Property ID and image URL are required');
    createMut.mutate({ propertyId, mediaId: mediaId || propertyId, imageUrl, style, roomType: roomType || undefined });
  }

  return (
    <DashboardShell title="Virtual Staging" subtitle="AI-powered property photo staging with DALL-E 3">
      <div className="page-container section-gap">
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
            <StatCard label="Total" value={stats.total} icon={<Sparkles className="w-4 h-4" />} />
            <StatCard label="Completed" value={stats.completed} icon={<CheckCircle className="w-4 h-4" />} />
            <StatCard label="Failed" value={stats.failed} icon={<AlertTriangle className="w-4 h-4" />} />
            <StatCard label="Pending" value={stats.pending} icon={<Clock className="w-4 h-4" />} />
            <StatCard label="Properties" value={stats.unique_properties} icon={<Home className="w-4 h-4" />} />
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
          <Button variant="primary" leftIcon={<Sparkles className="w-4 h-4" />} onClick={() => { resetForm(); setCreateOpen(true); }}>
            New Staging
          </Button>
        </div>

        {isLoading ? <Spinner /> : jobs.length === 0 ? (
          <EmptyState icon={<Sparkles className="w-6 h-6" />} title="No virtual staging" description="Upload a property photo and AI will generate a beautifully furnished version in your chosen style." action={{ label: 'New Staging', onClick: () => { resetForm(); setCreateOpen(true); } }} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {jobs.map((job: any) => (
              <div key={job.id} className="card overflow-hidden group">
                <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                  {job.staged_image_url ? (
                      <Image src={job.staged_image_url} alt="Staged" fill className="object-cover" sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" unoptimized />
                  ) : job.status === 'failed' ? (
                    <div className="flex items-center justify-center h-full text-slate-400"><AlertTriangle className="w-8 h-8" /></div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-400"><Spinner size="sm" /></div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    <Badge color={STATUS_COLORS[job.status] ?? 'slate'}>{job.status}</Badge>
                    <Badge color="purple">{STYLE_LABELS[job.style] ?? job.style}</Badge>
                  </div>
                  {job.staged_image_url && (
                    <button
                      onClick={() => setPreviewId(job.id)}
                      className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center"
                    >
                      <Eye className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  )}
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 truncate">{job.address_line1 || job.property_id?.substring(0, 8)}</span>
                    <div className="flex items-center gap-1">
                      {job.status === 'failed' && (
                        <button onClick={() => retryMut.mutate(job.id)} className="p-1.5 rounded text-slate-400 hover:text-blue-500 hover:bg-blue-50 transition-colors" title="Retry">
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button onClick={() => { if (confirm('Delete this staging?')) deleteMut.mutate(job.id); }} className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    {job.room_type} &middot; {new Date(job.created_at).toLocaleDateString()}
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Virtual Staging" size="md">
        <div className="space-y-4">
          <Input label="Property ID" value={propertyId} onChange={e => setPropertyId(e.target.value)} placeholder="UUID of the property" required />
          <Input label="Photo URL" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://... or blob storage URL" required />
          {imageUrl && (
            <div className="aspect-video bg-slate-100 rounded-lg overflow-hidden relative">
              <Image src={imageUrl} alt="Preview" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" unoptimized onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            </div>
          )}
          <Select label="Style" value={style} onChange={e => setStyle(e.target.value)} options={[
            { value: 'modern', label: 'Modern' },
            { value: 'luxury', label: 'Luxury' },
            { value: 'minimalist', label: 'Minimalist' },
            { value: 'traditional', label: 'Traditional' },
            { value: 'scandinavian', label: 'Scandinavian' },
          ]} />
          <Input label="Room Type" value={roomType} onChange={e => setRoomType(e.target.value)} placeholder="e.g. living room, bedroom, kitchen" />
          <Alert variant="info">AI will analyse the photo and generate a staged version. This takes 10-30 seconds.</Alert>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreate} disabled={!propertyId || !imageUrl || createMut.isPending} loading={createMut.isPending}>
              {createMut.isPending ? 'Generating...' : 'Generate Staging'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!previewId} onClose={() => setPreviewId(null)} title="Staged Photo" size="lg">
        {preview && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge color={STATUS_COLORS[preview.status] ?? 'slate'}>{preview.status}</Badge>
              <Badge color="purple">{STYLE_LABELS[preview.style] ?? preview.style}</Badge>
              <span className="text-xs text-slate-500">{preview.room_type}</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide font-medium mb-2 block">Original</span>
                <div className="aspect-[16/10] bg-slate-100 rounded-lg overflow-hidden relative">
                  <Image src={preview.original_image_url} alt="Original" fill className="object-cover" sizes="50vw" unoptimized />
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500 uppercase tracking-wide font-medium mb-2 block">AI Staged</span>
                <div className="aspect-[16/10] bg-slate-100 rounded-lg overflow-hidden relative">
                  {preview.staged_image_url ? (
                    <Image src={preview.staged_image_url} alt="Staged" fill className="object-cover" sizes="50vw" unoptimized />
                  ) : (
                    <div className="flex items-center justify-center h-full text-slate-400">
                      {preview.status === 'failed' ? 'Failed' : <Spinner size="sm" />}
                    </div>
                  )}
                </div>
              </div>
            </div>
            {preview.error_message && <Alert variant="error">{preview.error_message}</Alert>}
            {preview.staged_image_url && (
              <div className="flex justify-end gap-2">
                <a href={preview.staged_image_url} target="_blank" rel="noopener noreferrer">
                  <Button variant="secondary" leftIcon={<Eye className="w-4 h-4" />}>Open Full Size</Button>
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </DashboardShell>
  );
}
