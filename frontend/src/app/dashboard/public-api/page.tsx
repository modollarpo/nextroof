'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Key, Plus, Trash2, Shield, CheckCircle, XCircle, Clock, Copy } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Button, Badge, EmptyState, Modal, Spinner, Pagination, Input, StatCard, Alert } from '@/components/ui/index';
import { generateApiKey, listApiKeys, getApiKey, revokeApiKey, deleteApiKey, getApiKeyStats } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const SCOPES = [
  { label: 'Read Properties', value: 'properties:read' },
  { label: 'Write Properties', value: 'properties:write' },
  { label: 'Read Tenancies', value: 'tenancies:read' },
  { label: 'Write Tenancies', value: 'tenancies:write' },
  { label: 'Read Payments', value: 'payments:read' },
  { label: 'Write Payments', value: 'payments:write' },
];

export default function PublicApiPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [form, setForm] = useState<any>({});

  const { data, isLoading } = useQuery({
    queryKey: ['api-keys', page],
    queryFn: () => listApiKeys({ page, limit: 20 }),
    staleTime: 15_000,
  });
  const { data: stats } = useQuery({ queryKey: ['api-key-stats'], queryFn: getApiKeyStats, staleTime: 60_000 });
  const { data: detail } = useQuery({ queryKey: ['api-key-detail', detailId], queryFn: () => getApiKey(detailId!), enabled: !!detailId });
  const items: any[] = data?.results ?? [];

  const generateMut = useMutation({
    mutationFn: () => generateApiKey(form),
    onSuccess: (res) => { qc.invalidateQueries({ queryKey: ['api-keys'] }); qc.invalidateQueries({ queryKey: ['api-key-stats'] }); setCreateOpen(false); setNewKey(res.key); toast.success('API key generated'); },
    onError: () => toast.error('Failed to generate key'),
  });
  const revokeMut = useMutation({
    mutationFn: (id: string) => revokeApiKey(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['api-keys'] }); qc.invalidateQueries({ queryKey: ['api-key-stats'] }); setConfirmRevoke(null); toast.success('Key revoked'); },
    onError: () => toast.error('Failed to revoke key'),
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteApiKey(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['api-keys'] }); qc.invalidateQueries({ queryKey: ['api-key-stats'] }); setConfirmDelete(null); toast.success('Key deleted'); },
    onError: () => toast.error('Failed to delete key'),
  });

  const copyKey = () => { if (newKey) { navigator.clipboard.writeText(newKey); toast.success('Copied'); } };

  const toggleScope = (value: string) => {
    const scopes = form.scopes || [];
    setForm({ ...form, scopes: scopes.includes(value) ? scopes.filter((s: string) => s !== value) : [...scopes, value] });
  };

  return (
    <DashboardShell title="Public API" subtitle="Manage API keys for third‑party integrations">
      <div className="page-container section-gap">
        {stats && <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <StatCard label="Total Keys" value={stats.total} icon={<Key className="w-4 h-4" />} />
          <StatCard label="Active" value={stats.active} icon={<CheckCircle className="w-4 h-4" />} />
          <StatCard label="Revoked" value={stats.revoked} icon={<XCircle className="w-4 h-4" />} />
          <StatCard label="Expiring Soon" value={stats.expiringSoon ?? 0} icon={<Clock className="w-4 h-4" />} />
        </div>}

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-semibold text-slate-900">API Keys</h2>
          <Button variant="primary" leftIcon={<Plus className="w-4 h-4" />} onClick={() => { setForm({}); setNewKey(null); setCreateOpen(true); }}>Generate Key</Button>
        </div>

        {isLoading ? <Spinner /> : items.length === 0 ? (
          <EmptyState icon={<Key className="w-6 h-6" />} title="No API keys" description="Generate API keys to let third‑party services access the NextRoof API." action={{ label: 'Generate Key', onClick: () => { setForm({}); setNewKey(null); setCreateOpen(true); } }} />
        ) : (
          <div className="space-y-3">
            {items.map((k: any) => (
              <div key={k.id} className="card flex items-center justify-between p-4">
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center flex-shrink-0"><Shield className="w-5 h-5 text-purple-500" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">{k.name}</span>
                      <Badge color={k.status === 'active' ? 'green' : 'red'}>{k.status}</Badge>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">{k.maskedKey || k.key}</div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                      {k.scopes && k.scopes.length > 0 && <span>{k.scopes.join(', ')}</span>}
                      <span>Created {new Date(k.createdAt).toLocaleDateString()}</span>
                      <span>Last used {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : 'Never'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => setDetailId(k.id)}>Details</Button>
                  {k.status === 'active' && <Button variant="ghost" size="sm" onClick={() => setConfirmRevoke(k.id)}>Revoke</Button>}
                  <button onClick={() => setConfirmDelete(k.id)} className="p-1.5 rounded text-slate-500 hover:text-red-500 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
        {data && data.total > 20 && <Pagination page={page} total={data.total} limit={20} onPageChange={setPage} />}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Generate API Key" size="lg">
        {newKey ? (
          <div className="space-y-4">
            <Alert variant="success" title="Key generated">Copy this key now — it will not be shown again.</Alert>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
              <code className="text-sm font-mono break-all flex-1">{newKey}</code>
              <Button variant="secondary" size="sm" leftIcon={<Copy className="w-3.5 h-3.5" />} onClick={copyKey}>Copy</Button>
            </div>
            <div className="flex justify-end">
              <Button variant="primary" onClick={() => setCreateOpen(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2"><Input label="Key Name" value={form.name || ''} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Staging Integration" required /></div>
              <div className="col-span-2">
                <label className="label">Scopes</label>
                <div className="grid grid-cols-2 gap-2 mt-1">
                  {SCOPES.map(s => (
                    <label key={s.value} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input type="checkbox" checked={(form.scopes || []).includes(s.value)} onChange={() => toggleScope(s.value)} className="rounded border-slate-300 text-teal focus:ring-teal" />
                      {s.label}
                    </label>
                  ))}
                </div>
              </div>
              <Input label="Expires At" type="date" value={form.expiresAt || ''} onChange={e => setForm({...form, expiresAt: e.target.value || undefined})} />
              <Input label="Rate Limit (req/min)" type="number" value={form.rateLimit ?? ''} onChange={e => setForm({...form, rateLimit: e.target.value ? Number(e.target.value) : undefined})} placeholder="e.g. 60" />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => generateMut.mutate()} loading={generateMut.isPending} disabled={!form.name}>Generate</Button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={!!detailId} onClose={() => setDetailId(null)} title="API Key Details" size="md">
        {detail && <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Name</span><span className="text-sm font-medium">{detail.name}</span></div>
          <div><span className="text-xs text-slate-500 block">Status</span><Badge color={detail.status === 'active' ? 'green' : 'red'}>{detail.status}</Badge></div>
          <div><span className="text-xs text-slate-500 block">Masked Key</span><code className="text-sm font-mono">{detail.maskedKey || detail.key}</code></div>
          <div className="col-span-2"><span className="text-xs text-slate-500 block">Scopes</span><span className="text-sm">{detail.scopes?.join(', ') || 'None'}</span></div>
          <div><span className="text-xs text-slate-500 block">Created</span><span className="text-sm">{new Date(detail.createdAt).toLocaleString()}</span></div>
          <div><span className="text-xs text-slate-500 block">Last Used</span><span className="text-sm">{detail.lastUsedAt ? new Date(detail.lastUsedAt).toLocaleString() : 'Never'}</span></div>
          <div><span className="text-xs text-slate-500 block">Expires At</span><span className="text-sm">{detail.expiresAt ? new Date(detail.expiresAt).toLocaleDateString() : 'Never'}</span></div>
          <div><span className="text-xs text-slate-500 block">Rate Limit</span><span className="text-sm">{detail.rateLimit ? `${detail.rateLimit} req/min` : 'Unlimited'}</span></div>
        </div>}
      </Modal>

      <Modal open={!!confirmRevoke} onClose={() => setConfirmRevoke(null)} title="Revoke API Key" size="sm">
        <p className="text-sm text-slate-600 mb-5">Are you sure you want to revoke this API key? Any services using it will immediately lose access.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmRevoke(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => revokeMut.mutate(confirmRevoke!)} loading={revokeMut.isPending}>Revoke</Button>
        </div>
      </Modal>

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete API Key" size="sm">
        <p className="text-sm text-slate-600 mb-5">Are you sure you want to permanently delete this API key? This action cannot be undone.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" onClick={() => deleteMut.mutate(confirmDelete!)} loading={deleteMut.isPending}>Delete</Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
