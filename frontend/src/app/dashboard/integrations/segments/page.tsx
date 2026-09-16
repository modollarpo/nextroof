'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Puzzle, RefreshCw, X,
  ChevronRight, Zap, Shield, Users, Wrench,
  Camera, Target, TrendingUp, Receipt,
  Globe,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, Spinner } from '@/components/ui/index';
import { getSegments, getSegmentPartners, connectSegmentPartner, disconnectSegmentPartner, syncSegmentPartner, getAgencyConnections, getAgencySegmentStatuses } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

const SEGMENT_ICONS: Record<string, any> = {
  'tenant-referencing': Users,
  'property-management': Wrench,
  'maintenance': Wrench,
  'compliance': Shield,
  'aml-verification': Shield,
  'marketing': Camera,
  'valuations': TrendingUp,
  'lead-management': Target,
  'communication': Zap,
  'sales-progression': TrendingUp,
  'accounting': Receipt,
  'utilities': Globe,
  'portals': Globe,
};

const SEGMENT_COLORS: Record<string, string> = {
  'tenant-referencing': 'from-blue-500 to-indigo-500',
  'property-management': 'from-orange-500 to-amber-500',
  'maintenance': 'from-orange-500 to-red-500',
  'compliance': 'from-green-500 to-emerald-500',
  'aml-verification': 'from-green-500 to-teal-500',
  'marketing': 'from-purple-500 to-pink-500',
  'valuations': 'from-teal-500 to-cyan-500',
  'lead-management': 'from-teal-500 to-blue-500',
  'communication': 'from-yellow-500 to-orange-500',
  'sales-progression': 'from-indigo-500 to-purple-500',
  'accounting': 'from-slate-500 to-slate-600',
  'utilities': 'from-cyan-500 to-blue-500',
  'portals': 'from-blue-500 to-cyan-500',
};

export default function SegmentsPage() {
  const queryClient = useQueryClient();
  const [selectedSegment, setSelectedSegment] = useState<string | null>(null);
  const user = useAuthStore(s => s.user);
  const agencyId = user?.agencyId ?? '';

  const { data: segments, isLoading } = useQuery({
    queryKey: ['segments'],
    queryFn: getSegments,
  });

  const { data: connections } = useQuery({
    queryKey: ['agency-connections', agencyId],
    queryFn: () => getAgencyConnections(agencyId),
  });

  const { data: statuses } = useQuery({
    queryKey: ['agency-statuses', agencyId],
    queryFn: () => getAgencySegmentStatuses(agencyId),
  });

  const { data: partners } = useQuery({
    queryKey: ['segment-partners', selectedSegment],
    queryFn: () => getSegmentPartners(selectedSegment!),
    enabled: !!selectedSegment,
  });

  const connect = useMutation({
    mutationFn: (data: { segmentId: string; partnerId: string; credentials: any }) =>
      connectSegmentPartner(data.segmentId, {
        agencyId,
        partnerId: data.partnerId,
        segmentId: data.segmentId,
        credentials: data.credentials,
        enabled: true,
      }),
    onSuccess: () => {
      toast.success('Partner connected');
      queryClient.invalidateQueries({ queryKey: ['agency-connections'] });
      queryClient.invalidateQueries({ queryKey: ['agency-statuses'] });
    },
    onError: () => toast.error('Connection failed'),
  });

  const disconnect = useMutation({
    mutationFn: (data: { segmentId: string; partnerId: string }) =>
      disconnectSegmentPartner(data.segmentId, data.partnerId, agencyId),
    onSuccess: () => {
      toast.success('Partner disconnected');
      queryClient.invalidateQueries({ queryKey: ['agency-connections'] });
      queryClient.invalidateQueries({ queryKey: ['agency-statuses'] });
    },
  });

  const sync = useMutation({
    mutationFn: (data: { segmentId: string; partnerId: string }) =>
      syncSegmentPartner(data.segmentId, data.partnerId, agencyId),
    onSuccess: (data) => {
      toast.success(`Synced ${data.itemsProcessed} items`);
    },
    onError: () => toast.error('Sync failed'),
  });

  const connectedPartners = new Set((connections || []).map((c: any) => c.partnerId));
  const statusMap = new Map<string, any>((statuses || []).map((s: any) => [s.partnerId, s]));

  return (
    <DashboardShell title="Integrations Hub" subtitle="Connect Alto-compatible partners across 7 operational segments">
      <div className="page-container section-gap">

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="card p-4">
            <p className="text-xs text-slate-500">Segments</p>
            <p className="text-2xl font-bold text-slate-900">{segments?.length || 0}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Connected</p>
            <p className="text-2xl font-bold text-green-600">{connectedPartners.size}</p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Available Partners</p>
            <p className="text-2xl font-bold text-blue-600">
              {segments?.reduce((acc: number, s: any) => acc + (s.partners?.length || 0), 0) || 0}
            </p>
          </div>
          <div className="card p-4">
            <p className="text-xs text-slate-500">Syncs Today</p>
            <p className="text-2xl font-bold text-purple-600">
              {statuses?.reduce((acc: number, s: any) => acc + (s.syncCount || 0), 0) || 0}
            </p>
          </div>
        </div>

        {/* Segment cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {(segments || []).map((segment: any) => {
            const Icon = SEGMENT_ICONS[segment.id] || Puzzle;
            const gradient = SEGMENT_COLORS[segment.id] || 'from-slate-500 to-slate-600';
            const segmentPartners = segment.partners || [];
            const connectedCount = segmentPartners.filter((p: any) => connectedPartners.has(p.id)).length;

            return (
              <button key={segment.id} onClick={() => setSelectedSegment(segment.id)}
                className={`card p-5 text-left transition-all hover:shadow-md ${
                  selectedSegment === segment.id ? 'ring-2 ring-teal-500 shadow-md' : ''
                }`}>
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-slate-500">{connectedCount}/{segmentPartners.length}</span>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </div>
                </div>
                <h3 className="font-bold text-slate-900 text-sm">{segment.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">{segment.description}</p>
                {connectedCount > 0 && (
                  <div className="flex gap-1 mt-3">
                    {segmentPartners.filter((p: any) => connectedPartners.has(p.id)).slice(0, 3).map((p: any) => (
                      <Badge key={p.id} color="green" className="text-[10px]">{p.name}</Badge>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Partner detail panel */}
        {selectedSegment && (
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-slate-900">Available Partners</h3>
                <p className="text-xs text-slate-500">
                  {partners?.length || 0} partners in this segment
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedSegment(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="space-y-3">
              {(partners || []).map((partner: any) => {
                const isConnected = connectedPartners.has(partner.partnerId);
                const status = statusMap.get(partner.partnerId);

                return (
                  <div key={partner.partnerId}
                    className="flex items-center justify-between py-4 px-4 rounded-xl border border-slate-100 hover:border-slate-200 transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{partner.name || partner.partnerId}</p>
                        {isConnected && <Badge color="green">Connected</Badge>}
                        {status?.state === 'error' && <Badge color="red">Error</Badge>}
                      </div>
                      {partner.segmentId && (
                        <p className="text-xs text-slate-500 mt-0.5">{partner.segmentId}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-4">
                      {isConnected ? (
                        <>
                          <Button variant="ghost" size="sm" onClick={() => sync.mutate({ segmentId: selectedSegment, partnerId: partner.partnerId })}
                            loading={sync.isPending}>
                            <RefreshCw className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="danger" size="sm"
                            onClick={() => disconnect.mutate({ segmentId: selectedSegment, partnerId: partner.partnerId })}>
                            Disconnect
                          </Button>
                        </>
                      ) : (
                        <Button variant="primary" size="sm"
                          onClick={() => {
                            const apiKey = window.prompt('Enter your API key for ' + partner.name);
                            if (apiKey) connect.mutate({ segmentId: selectedSegment, partnerId: partner.partnerId, credentials: { apiKey } });
                          }}
                          loading={connect.isPending}>
                          Connect
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!selectedSegment && !isLoading && (
          <EmptyState icon={<Puzzle className="w-6 h-6" />} title="Select a segment"
            description="Choose an integration segment above to view and connect available partners" />
        )}

        {isLoading && (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
