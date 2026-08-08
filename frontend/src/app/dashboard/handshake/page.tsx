'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Handshake, CheckCircle, Clock, XCircle, Link, Shield, Users, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

// Digital handshake = a lightweight blockchain-anchored mutual agreement
// Used for: accepted offers, viewings confirmed with both parties, maintenance quotes accepted,
//           contractor job acceptance, rent increase agreements

const STATUS_CFG: Record<string, { label: string; color: string; icon: any }> = {
  pending:   { label: 'Awaiting',   color: 'badge-amber',  icon: Clock },
  active:    { label: 'Active',     color: 'badge-green',  icon: CheckCircle },
  completed: { label: 'Completed',  color: 'badge-teal',   icon: CheckCircle },
  declined:  { label: 'Declined',   color: 'badge-red',    icon: XCircle },
};

const TYPE_LABEL: Record<string, string> = {
  offer_acceptance:     'Offer Accepted',
  contractor_agreement: 'Contractor Agreement',
  rent_increase:        'Rent Review Agreement',
  viewing_confirmation: 'Viewing Confirmed',
  maintenance_quote:    'Maintenance Quote Accepted',
  deposit_agreement:    'Deposit Agreement',
};

export default function HandshakePage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'all'|'pending'|'active'|'completed'>('all');

  const { data, isLoading } = useQuery({
    queryKey: ['handshakes', filter],
    queryFn: () => api.get(`/contracts/handshakes?status=${filter === 'all' ? '' : filter}&limit=40`).then(r => r.data).catch(() => ({ results: [] })),
    staleTime: 30_000,
  });
  const handshakes: any[] = data?.results ?? [];

  const respond = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'decline' }) =>
      api.patch(`/contracts/handshakes/${id}/${action}`),
    onSuccess: (_, { action }) => {
      toast.success(action === 'accept' ? 'Agreement confirmed on blockchain' : 'Agreement declined');
      qc.invalidateQueries({ queryKey: ['handshakes'] });
    },
    onError: () => toast.error('Failed to update agreement'),
  });

  return (
    <DashboardShell title="Digital Handshakes" subtitle="Blockchain-anchored mutual agreements between parties">
      <div className="page-container space-y-6">
        {/* Info banner */}
        <div className="bg-navy text-white rounded-2xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Shield className="w-5 h-5 text-teal-300"/>
          </div>
          <div>
            <p className="font-semibold text-white mb-1">What is a Digital Handshake?</p>
            <p className="text-sm text-slate-300 leading-relaxed">
              A lightweight blockchain-anchored record of a mutual agreement between two parties. 
              Once both parties accept, the agreement is immutable — timestamped, cryptographically signed, 
              and publicly verifiable. Used for accepted offers, contractor agreements, rent reviews, and more.
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {(['all','pending','active','completed'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-semibold capitalize transition-colors ${filter === f ? 'bg-navy text-white' : 'text-slate-500 hover:bg-slate-100'}`}>
              {f}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_,i) => <div key={i} className="skeleton h-24 rounded-2xl"/>)}</div>
        ) : handshakes.length === 0 ? (
          <EmptyState
            icon={<Handshake className="w-8 h-8"/>}
            title="No agreements"
            description="Digital handshakes are created automatically when offers are accepted, contractor quotes are approved, and key agreements are made."
          />
        ) : (
          <div className="space-y-3">
            {handshakes.map((h: any) => {
              const cfg = STATUS_CFG[h.status] ?? STATUS_CFG.pending;
              const StatusIcon = cfg.icon;
              return (
                <div key={h.id} className="card p-5">
                  <div className="flex items-start gap-4 flex-wrap">
                    <div className="w-12 h-12 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center flex-shrink-0">
                      <StatusIcon className={`w-6 h-6 ${h.status === 'active' || h.status === 'completed' ? 'text-teal-600' : h.status === 'declined' ? 'text-red-500' : 'text-amber-500'}`}/>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="font-bold text-slate-900">{TYPE_LABEL[h.type] ?? h.type}</p>
                        <span className={`badge ${cfg.color}`}>{cfg.label}</span>
                      </div>
                      <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                        <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5"/>
                          {h.initiatorName ?? 'Party A'} ↔ {h.responderName ?? 'Party B'}
                        </span>
                        <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5"/>
                          {new Date(h.createdAt).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}
                        </span>
                        {h.blockchainHash && (
                          <span className="flex items-center gap-1.5 font-mono text-xs text-slate-400">
                            <Link className="w-3.5 h-3.5"/>{h.blockchainHash.slice(0,16)}…
                          </span>
                        )}
                      </div>
                      {h.summary && <p className="text-sm text-slate-600 mt-2 leading-relaxed">{h.summary}</p>}
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      {h.status === 'pending' && (
                        <>
                          <button onClick={() => respond.mutate({ id: h.id, action: 'accept' })}
                            disabled={respond.isPending}
                            className="btn-teal btn-sm gap-1.5">
                            {respond.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin"/> : <CheckCircle className="w-3.5 h-3.5"/>}
                            Accept
                          </button>
                          <button onClick={() => respond.mutate({ id: h.id, action: 'decline' })}
                            disabled={respond.isPending}
                            className="btn-secondary btn-sm gap-1.5">
                            <XCircle className="w-3.5 h-3.5"/>Decline
                          </button>
                        </>
                      )}

                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
