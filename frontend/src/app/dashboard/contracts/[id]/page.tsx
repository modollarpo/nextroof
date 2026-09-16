'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText, Download, CheckCircle, Clock, XCircle,
  Link2, Copy, ExternalLink, AlertTriangle, Sparkles,
  Users, AlignLeft, RefreshCw,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Alert, Spinner, EmptyState, Tabs } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_CONFIG: Record<string, { color: string; label: string; icon: any }> = {
  draft:              { color: 'badge-slate',  label: 'Draft',               icon: FileText     },
  pending_signatures: { color: 'badge-amber',  label: 'Awaiting Signatures', icon: Clock        },
  executed:           { color: 'badge-green',  label: 'Executed',            icon: CheckCircle  },
  void:               { color: 'badge-red',    label: 'Void',                icon: XCircle      },
  expired:            { color: 'badge-slate',  label: 'Expired',             icon: AlertTriangle },
};

const CHAIN_EXPLORERS: Record<string, string> = {
  polygon: 'https://polygonscan.com/tx/',
  amoy:    'https://amoy.polygonscan.com/tx/',
  ethereum:'https://etherscan.io/tx/',
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-colors"
      title="Copy to clipboard"
    >
      {copied ? <CheckCircle className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function PartyRow({ party }: { party: any }) {
  const statusIcon = party.signedAt ? CheckCircle : Clock;
  const statusCol  = party.signedAt ? 'text-green-600' : 'text-amber-500';
  const StatusIcon = statusIcon;
  const displayName = party.name || `${party.firstName ?? ''} ${party.lastName ?? ''}`.trim() || 'Unknown';
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) || '?';
  return (
    <div className="flex items-center gap-3 py-3 border-b border-slate-100 last:border-0">
      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900 truncate">{displayName}</p>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-500 capitalize">{party.role}</span>
          {party.email && <span className="text-xs text-slate-500 truncate">{party.email}</span>}
        </div>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <StatusIcon className={`w-4 h-4 ${statusCol}`} />
        <span className={`text-xs font-medium ${statusCol}`}>
          {party.signedAt ? `Signed ${new Date(party.signedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'Pending'}
        </span>
      </div>
    </div>
  );
}

function BlockchainCard({ contract }: { contract: any }) {
  if (!contract.blockchainTx) return null;

  const explorer = CHAIN_EXPLORERS.polygon;

  return (
    <div className="rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-2"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)/0.05), rgb(var(--nr-teal)/0.05))' }}>
        <Link2 className="w-4 h-4 text-teal-600" />
        <span className="text-sm font-semibold text-slate-900">Blockchain Record</span>
        <span className="ml-auto badge badge-green badge-dot text-xs">Anchored</span>
      </div>
      <div className="p-4 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-500 flex-shrink-0">Transaction</span>
          <div className="flex items-center gap-1 min-w-0">
            <span className="font-mono text-xs text-slate-700 truncate">{contract.blockchainTx}</span>
            <CopyButton text={contract.blockchainTx} />
          </div>
        </div>
        {contract.ipfsHash && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 flex-shrink-0">IPFS Hash</span>
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-mono text-xs text-slate-700 truncate">{contract.ipfsHash}</span>
              <CopyButton text={contract.ipfsHash} />
            </div>
          </div>
        )}
        <a href={`${explorer}${contract.blockchainTx}`} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1.5 text-teal-600 hover:text-teal-700 text-xs font-semibold mt-1">
          <ExternalLink className="w-3.5 h-3.5" /> View on explorer
        </a>
      </div>
    </div>
  );
}

export default function ContractDetailPage() {
  const { id }    = useParams<{ id: string }>();
  const qc        = useQueryClient();
  const [activeTab, setActiveTab] = useState('overview');

  const { data: contract, isLoading } = useQuery({
    queryKey: ['contract', id],
    queryFn: async () => {
      const r = await (api as any).get(`/contracts/${id}`);
      return r.data;
    },
    staleTime: 30_000,
    refetchInterval: (d: any) => d?.status === 'pending_signatures' ? 15_000 : false,
  });

  const resendMut = useMutation({
    mutationFn: (partyId: string) => (api as any).post(`/contracts/${id}/resend-signature`, { partyId }),
    onSuccess: () => toast.success('Signature reminder sent'),
    onError:   () => toast.error('Failed to send reminder'),
  });

  const voidMut = useMutation({
    mutationFn: () => (api as any).patch(`/contracts/${id}/void`),
    onSuccess: () => { toast.success('Contract voided'); qc.invalidateQueries({ queryKey: ['contract', id] }); },
    onError:   () => toast.error('Failed to void contract'),
  });

  if (isLoading) return (
    <DashboardShell title="Contract">
      <div className="page-container space-y-4">
        {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}
      </div>
    </DashboardShell>
  );

  if (!contract) return (
    <DashboardShell title="Contract">
      <Alert variant="error">Contract not found</Alert>
    </DashboardShell>
  );

  const c       = contract as any;
  const status  = STATUS_CONFIG[c.status] ?? STATUS_CONFIG.draft;
  const StatusIcon = status.icon;
  const parties    = c.parties ?? [];
  const signed     = parties.filter((p: any) => p.signedAt).length;
  const signPct    = parties.length > 0 ? Math.round((signed / parties.length) * 100) : 0;

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'parties',  label: `Parties (${parties.length})` },
    { id: 'terms',    label: 'Terms' },
    { id: 'history',  label: 'History' },
  ];

  return (
    <DashboardShell title={`Contract · ${c.type?.toUpperCase() ?? 'CONTRACT'}`} subtitle="Contracts">
      <div className="page-container space-y-5">

        {/* ── Header ──────────────────────────────────────── */}
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start justify-between">
            <div className="flex gap-3 items-start">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)/0.1), rgb(var(--nr-teal)/0.1))' }}>
                <FileText className="w-6 h-6 text-teal-700" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 capitalize">{c.type?.replace(/_/g, ' ')} Agreement</h2>
                <p className="text-sm text-slate-500 mt-0.5">{c.propertyAddress ?? 'No address'}</p>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className={`badge ${status.color} gap-1`}>
                    <StatusIcon className="w-3 h-3" /> {status.label}
                  </span>
                  <span className="badge badge-blue">{c.region}</span>
                  {c.metadata?.mintOnChain && <span className="badge badge-teal gap-1"><Link2 className="w-2.5 h-2.5" /> On-chain</span>}
                </div>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              {c.documentUrl && (
                <a href={c.documentUrl} download target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm gap-1.5">
                  <Download className="w-4 h-4" /> PDF
                </a>
              )}
              {c.status === 'pending_signatures' && (
                <button onClick={() => voidMut.mutate()} disabled={voidMut.isPending} className="btn btn-danger btn-sm">
                  Void
                </button>
              )}
            </div>
          </div>

          {/* Signature progress */}
          {c.status === 'pending_signatures' && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-600">Signature progress</span>
                <span className="text-xs text-slate-500">{signed}/{parties.length} signed</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${signPct}%` }} />
              </div>
            </div>
          )}

          {/* Key dates */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-100">
            {[
              { label: 'Start date',  value: c.startDate  ? new Date(c.startDate).toLocaleDateString('en-GB',  { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
              { label: 'End date',    value: c.endDate    ? new Date(c.endDate).toLocaleDateString('en-GB',    { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
              { label: 'Created',     value: c.createdAt  ? new Date(c.createdAt).toLocaleDateString('en-GB',  { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
              { label: 'Executed',    value: c.executedAt ? new Date(c.executedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="stat-card py-3">
                <p className="stat-value text-base">{value}</p>
                <p className="stat-label">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────── */}
        <div className="tabs-scroll">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={t.id === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Overview tab ─────────────────────────────────── */}
        {activeTab === 'overview' && (
          <div className="space-y-4 animate-fade-in">
            <BlockchainCard contract={c} />

            {/* Kiki insight */}
            {c.status === 'pending_signatures' && (
              <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <Sparkles className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-amber-700 mb-0.5">Kiki AI</p>
                  <p className="text-xs text-amber-700 leading-relaxed">
                    {parties.filter((p: any) => !p.signedAt && !p.declinedAt).length > 0
                      ? `${parties.filter((p: any) => !p.signedAt && !p.declinedAt).length} parties still need to sign. Consider sending a reminder if more than 48 hours have passed.`
                      : 'All parties have responded. Processing…'}
                  </p>
                </div>
              </div>
            )}

            {/* Quick summary */}
            <div className="card p-5">
              <h3 className="section-title mb-4">Summary</h3>
              <div className="grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                {[
                  ['Contract type',      c.type?.replace(/_/g, ' ')],
                  ['Reference',          c.referenceNumber],
                  ['Jurisdiction',       c.region],
                  ['Rent / Payment',     c.metadata?.variables?.rentAmount ? `${c.currency ?? '£'} ${Number(c.metadata.variables.rentAmount).toLocaleString()} / ${c.metadata.variables.paymentFrequency ?? 'monthly'}` : '—'],
                  ['Deposit',            c.metadata?.variables?.depositAmount ? `${c.currency ?? '£'} ${Number(c.metadata.variables.depositAmount).toLocaleString()}` : '—'],
                  ['Deposit scheme',     c.metadata?.variables?.depositScheme || '—'],
                  ['Notice period',      c.metadata?.variables?.noticePeriodDays ? `${c.metadata.variables.noticePeriodDays} days` : '—'],
                  ['Break clause',       c.metadata?.variables?.breakClauseMonths ? `${c.metadata.variables.breakClauseMonths} months` : 'None'],
                  ['Contract ID',        c.id],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between border-b border-slate-50 pb-2 last:border-0">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-medium text-slate-900 text-right capitalize">{value ?? '—'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Parties tab ──────────────────────────────────── */}
        {activeTab === 'parties' && (
          <div className="card p-5 animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title">Signing Parties</h3>
              {c.status === 'pending_signatures' && (
                <button onClick={() => resendMut.mutate('all')} disabled={resendMut.isPending}
                  className="btn btn-secondary btn-sm gap-1.5">
                  {resendMut.isPending ? <Spinner size="sm" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Remind All
                </button>
              )}
            </div>
            {parties.length === 0
              ? <EmptyState icon={<Users className="w-7 h-7" />} title="No parties" description="No signing parties on this contract" />
              : parties.map((p: any) => <PartyRow key={p.id ?? p.email} party={p} />)
            }
          </div>
        )}

        {/* ── Terms tab ────────────────────────────────────── */}
        {activeTab === 'terms' && (
          <div className="card p-5 animate-fade-in space-y-5">
            <h3 className="section-title">Contract Terms</h3>
            {c.metadata?.variables?.specialClauses && (
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Special Clauses</p>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                  {c.metadata.variables.specialClauses}
                </div>
              </div>
            )}
            {!c.metadata?.variables?.specialClauses && (
              <EmptyState icon={<AlignLeft className="w-7 h-7" />} title="Standard terms" description="No special clauses were added — standard template applies" />
            )}
          </div>
        )}

        {/* ── History tab ──────────────────────────────────── */}
        {activeTab === 'history' && (
          <div className="animate-fade-in">
            <div className="card p-5 space-y-0 divide-y divide-slate-100">
              <div className="flex gap-3 py-3.5">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-800">Contract created</p>
                  {c.createdAt && <span className="text-xs text-slate-500">{new Date(c.createdAt).toLocaleString('en-GB')}</span>}
                </div>
              </div>
              {c.executedAt && (
                <div className="flex gap-3 py-3.5">
                  <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                    <CheckCircle className="w-3.5 h-3.5 text-green-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-800">Contract executed</p>
                    <span className="text-xs text-slate-500">{new Date(c.executedAt).toLocaleString('en-GB')}</span>
                  </div>
                </div>
              )}
              {c.blockchainTx && (
                <div className="flex gap-3 py-3.5">
                  <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                    <Link2 className="w-3.5 h-3.5 text-teal-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-800">Anchored on blockchain</p>
                    <span className="text-xs text-slate-500 font-mono">{c.blockchainTx.slice(0, 16)}…</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
