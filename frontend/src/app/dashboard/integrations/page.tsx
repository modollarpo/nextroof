'use client';

import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plug, RefreshCw, Link2, Unlink, KeyRound, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import {
  Badge, Button, EmptyState, Spinner, Modal, Input, FormField, ConfirmDialog,
} from '@/components/ui/index';
import {
  getIntegrations,
  getMyIntegrations,
  getAllIntegrationHealth,
  connectIntegration,
  disconnectIntegration,
  startIntegrationOAuth,
  triggerIntegrationSync,
  type IntegrationItem,
} from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const CATEGORY_LABELS: Record<string, string> = {
  portal: 'Portals',
  compliance: 'Compliance',
  accounting: 'Accounting',
  communications: 'Communications',
  crm: 'CRM & Marketing',
  data: 'Data & Insights',
};

const CATEGORY_ORDER = ['portal', 'compliance', 'accounting', 'communications', 'crm', 'data'];

type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'disconnected';

interface IntegrationHealth {
  integrationId: string;
  integrationName: string;
  status: HealthStatus;
  lastChecked?: string;
  lastSuccessfulSync?: string;
  latencyMs?: number;
  error?: string;
}

const HEALTH_META: Record<HealthStatus, { label: string; dot: string; chip: string }> = {
  healthy:     { label: 'Healthy',  dot: 'bg-green-500',    chip: 'bg-green-100 text-green-800' },
  degraded:    { label: 'Degraded', dot: 'bg-amber-500',    chip: 'bg-amber-100 text-amber-800' },
  unhealthy:   { label: 'Unhealthy', dot: 'bg-red-500',     chip: 'bg-red-100 text-red-800' },
  disconnected: { label: 'Offline',  dot: 'bg-slate-400',   chip: 'bg-slate-100 text-slate-600' },
};

const AUTH_HINTS: Record<string, string> = {
  apikey: 'Paste the API key from your provider dashboard.',
  bearer: 'Paste your bearer token.',
  basic: 'Paste the username:password pair.',
  webhook: 'Paste your webhook secret.',
  public: 'No credentials needed.',
};

export default function IntegrationsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const agencyId = user?.agencyId ?? '';

  const [connectTarget, setConnectTarget] = useState<IntegrationItem | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [disconnectTarget, setDisconnectTarget] = useState<IntegrationItem | null>(null);

  const { data: catalog, isLoading } = useQuery({
    queryKey: ['integrations-catalog'],
    queryFn: () => getIntegrations(),
    staleTime: 5 * 60_000,
  });

  const { data: my } = useQuery({
    queryKey: ['my-integrations'],
    queryFn: getMyIntegrations,
  });

  const { data: health, refetch: refetchHealth } = useQuery({
    queryKey: ['integration-health', agencyId],
    queryFn: () => getAllIntegrationHealth(agencyId),
    enabled: Boolean(agencyId),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const connectedIds = useMemo(
    () => new Set((my ?? []).filter((r: any) => r.status === 'active').map((r: any) => r.integrationId)),
    [my],
  );

  const healthByIntegration = useMemo(() => {
    const map = new Map<string, IntegrationHealth>();
    for (const h of health ?? []) map.set(h.integrationId, h);
    return map;
  }, [health]);

  const connect = useMutation({
    mutationFn: (data: { id: string; config: Record<string, unknown> }) => connectIntegration(data.id, data.config),
    onSuccess: () => {
      toast.success('Integration connected');
      setConnectTarget(null);
      setApiKeyInput('');
      queryClient.invalidateQueries({ queryKey: ['my-integrations'] });
      queryClient.invalidateQueries({ queryKey: ['integration-health'] });
    },
    onError: () => toast.error('Connection failed — check your credentials and try again'),
  });

  const disconnect = useMutation({
    mutationFn: (id: string) => disconnectIntegration(id),
    onSuccess: () => {
      toast.success('Integration disconnected');
      setDisconnectTarget(null);
      queryClient.invalidateQueries({ queryKey: ['my-integrations'] });
      queryClient.invalidateQueries({ queryKey: ['integration-health'] });
    },
    onError: () => toast.error('Disconnect failed'),
  });

  const oauth = useMutation({
    mutationFn: (id: string) => startIntegrationOAuth(id),
    onSuccess: (data) => {
      if (data?.authUrl) {
        toast.success('Redirecting to authorize this connection…');
        window.location.href = data.authUrl;
      } else {
        toast.error('OAuth is not configured for this integration yet');
      }
    },
    onError: () => toast.error('Could not start authorization'),
  });

  const sync = useMutation({
    mutationFn: (id: string) => triggerIntegrationSync(id, agencyId),
    onSuccess: () => {
      toast.success('Sync started — updates will flow automatically');
      setTimeout(() => refetchHealth(), 1500);
    },
    onError: () => toast.error('Sync failed'),
  });

  const groups = useMemo(() => {
    const grouped = new Map<string, IntegrationItem[]>();
    for (const item of catalog ?? []) {
      const key = CATEGORY_LABELS[item.category] ? item.category : 'other';
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(item);
    }
    return [...grouped.entries()].sort((a, b) => CATEGORY_ORDER.indexOf(a[0]) - CATEGORY_ORDER.indexOf(b[0]));
  }, [catalog]);

  const openConnect = (item: IntegrationItem) => {
    if (item.authType === 'oauth2') {
      oauth.mutate(item.id);
      return;
    }
    setApiKeyInput('');
    setConnectTarget(item);
  };

  const submitConnect = () => {
    if (!connectTarget) return;
    if (connectTarget.authType !== 'public' && !apiKeyInput.trim()) {
      toast.error('Enter your credentials to continue');
      return;
    }
    connect.mutate({
      id: connectTarget.id,
      config: connectTarget.authType === 'public' ? {} : { apiKey: apiKeyInput.trim() },
    });
  };

  const HealthChip = ({ item }: { item: IntegrationItem }) => {
    const h = healthByIntegration.get(item.id);
    if (!h) return <Badge color="slate">Checking…</Badge>;
    const meta = HEALTH_META[h.status] ?? HEALTH_META.disconnected;
    return (
      <span className={`inline-flex items-center gap-1.5 badge ${meta.chip}`} title={h.error ?? h.lastChecked}>
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
        {meta.label}
      </span>
    );
  };

  return (
    <DashboardShell
      title="Integrations"
      subtitle="Connect the tools your agency already uses — listings, accounting, compliance and comms sync into NextRoof automatically."
    >
      <div className="page-container section-gap">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
          <div className="card p-4">
            <p className="text-xs text-slate-500">Available</p>
            <p className="text-2xl font-bold text-slate-900">{catalog?.length || 0}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Connected</p>
            <p className="text-2xl font-bold text-green-600">{connectedIds.size}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Sync</p>
            <p className="text-2xl font-bold text-teal-600">Automatic</p>
          </div>
        </div>

        {isLoading && (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        )}

        {!isLoading && groups.length === 0 && (
          <EmptyState
            icon={<Plug className="w-6 h-6" />}
            title="No integrations available"
            description="Check back soon — new connectors are added regularly."
          />
        )}

        {!isLoading &&
          groups.map(([key, items]) => (
            <div key={key} className="mb-8 last:mb-0">
              <div className="flex items-center gap-3 mb-4">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                  {CATEGORY_LABELS[key] ?? key}
                </h2>
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400">
                  {items.filter((i) => connectedIds.has(i.id)).length}/{items.length} connected
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item) => {
                  const isConnected = connectedIds.has(item.id);
                  return (
                    <div key={item.id} className="card p-5 flex flex-col">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center text-white font-bold text-sm">
                            {item.name[0]?.toUpperCase() ?? '?'}
                          </div>
                          <div>
                            <h3 className="font-bold text-slate-900 text-sm">{item.name}</h3>
                            <p className="text-[11px] text-slate-400">
                              {item.authType === 'oauth2' ? 'OAuth 2.0' : item.authType}
                            </p>
                          </div>
                        </div>
                        {isConnected ? (
                          <HealthChip item={item} />
                        ) : (
                          <Badge>Available</Badge>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 mb-4 leading-relaxed flex-1">
                        {item.description ?? item.tagline}
                      </p>

                      <div className="flex gap-2">
                        {isConnected ? (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="flex-1"
                              loading={sync.isPending}
                              onClick={() => sync.mutate(item.id)}
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Sync
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              className="flex-1"
                              onClick={() => setDisconnectTarget(item)}
                            >
                              <Unlink className="w-3.5 h-3.5" /> Disconnect
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            className="flex-1"
                            loading={connect.isPending || oauth.isPending}
                            onClick={() => openConnect(item)}
                          >
                            <Link2 className="w-3.5 h-3.5" /> Connect
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>

      <Modal
        open={Boolean(connectTarget)}
        onClose={() => { if (!connect.isPending) setConnectTarget(null); }}
        title={`Connect ${connectTarget?.name ?? ''}`}
        description={
          connectTarget?.authType === 'public'
            ? 'This integration needs no credentials — it pulls public data automatically.'
            : `Enter your ${connectTarget?.name} credentials to enable two-way sync.`
        }
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="md" onClick={() => setConnectTarget(null)} disabled={connect.isPending}>
              Cancel
            </Button>
            <Button variant="primary" size="md" onClick={submitConnect} loading={connect.isPending}>
              <Link2 className="w-3.5 h-3.5" /> Connect
            </Button>
          </div>
        }
      >
        <FormField label="API key" required={connectTarget?.authType !== 'public'} hint={AUTH_HINTS[connectTarget?.authType ?? 'apikey']}>
          <Input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="sk_live_…"
            onKeyDown={(e) => { if (e.key === 'Enter') submitConnect(); }}
            leftAddon={<KeyRound className="w-4 h-4" />}
            autoFocus
          />
        </FormField>
        <div className="mt-4 flex items-start gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-100 rounded-lg p-3">
          <ShieldCheck className="w-4 h-4 text-teal shrink-0 mt-0.5" />
          Credentials are stored encrypted and only used to authenticate with the provider. You can disconnect at any time.
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(disconnectTarget)}
        onClose={() => setDisconnectTarget(null)}
        onConfirm={() => { if (disconnectTarget) disconnect.mutate(disconnectTarget.id); }}
        title={`Disconnect ${disconnectTarget?.name ?? ''}?`}
        message="Sync will stop and its data will remain in NextRoof. You can reconnect any time."
        confirmLabel="Disconnect"
        loading={disconnect.isPending}
      />
    </DashboardShell>
  );
}
