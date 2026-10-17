'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText, Clock, CheckCircle, AlertTriangle, Calendar,
  TrendingUp, Send, Eye, Link as LinkIcon, Unlink, ExternalLink, Shield, Building, TrendingDown,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal } from '@/components/ui/index';
import {
  getMtdReturns, getMtdStats, getMtdDeadlines, submitMtdReturn, getMtdReturn,
  getHmrcAuthUrl, getHmrcConnectionStatus, disconnectHmrc,
} from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const fmtDate = (v: any) => (v ? String(v).slice(0, 10) : '—');
const fmtMoney = (v: any) => (v == null ? '—' : `£${Number(v).toLocaleString()}`);

function DetailRow({ label, value, mono = false }: { label: string; value: any; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className={`text-sm font-medium text-slate-900 text-right ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

function HmrcStatusBanner({ status, onConnect, onDisconnect }: {
  status: any;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  if (status?.connected) {
    return (
      <div className="p-4 bg-green-50 border border-green-200 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-green-800">HMRC Connected</p>
              <p className="text-xs text-green-600">
                Environment: {status.environment} · Token expires: {fmtDate(status.expiresAt)}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" leftIcon={<Unlink className="w-3.5 h-3.5" />} onClick={onDisconnect}>
            Disconnect
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-800">HMRC Not Connected</p>
            <p className="text-xs text-amber-600">
              Connect to HMRC to submit VAT returns and view obligations directly from the API.
            </p>
          </div>
        </div>
        <Button variant="primary" size="sm" leftIcon={<LinkIcon className="w-3.5 h-3.5" />} onClick={onConnect}>
          Connect to HMRC
        </Button>
      </div>
    </div>
  );
}

export default function MtdPage() {
  const [tab, setTab] = useState<'returns' | 'deadlines' | 'estimates'>('returns');
  const [filter, setFilter] = useState('all');
  const [detailId, setDetailId] = useState<string | null>(null);
  const qc = useQueryClient();

  // Check for HMRC callback result in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('hmrcConnected') === 'true') {
      toast.success('Successfully connected to HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
      window.history.replaceState({}, '', '/dashboard/mtd');
    }
    if (params.get('hmrc_error')) {
      toast.error(`HMRC connection failed: ${params.get('hmrc_error')}`);
      window.history.replaceState({}, '', '/dashboard/mtd');
    }
  }, [qc]);

  const { data: hmrcStatus, isLoading: hmrcLoading } = useQuery({
    queryKey: ['hmrc-status'],
    queryFn: getHmrcConnectionStatus,
    staleTime: 60_000,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ['mtd-return', detailId],
    queryFn: () => getMtdReturn(detailId as string),
    enabled: !!detailId,
    staleTime: 60_000,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['mtd-stats'],
    queryFn: getMtdStats,
    staleTime: 60_000,
  });

  const { data: returns, isLoading: returnsLoading } = useQuery({
    queryKey: ['mtd-returns', filter],
    queryFn: () => getMtdReturns({ status: filter, limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'returns',
  });

  const { data: deadlines } = useQuery({
    queryKey: ['mtd-deadlines'],
    queryFn: getMtdDeadlines,
    staleTime: 60_000,
    enabled: tab === 'deadlines',
  });

  const connectHmrc = useMutation({
    mutationFn: getHmrcAuthUrl,
    onSuccess: (data) => {
      if (data?.url) window.location.href = data.url;
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || err?.message || '';
      if (msg.includes('not configured') || msg.includes('not set')) {
        toast.error('HMRC integration is not configured. Please contact your administrator to set up HMRC credentials.', { duration: 6000 });
      } else {
        toast.error('Failed to generate HMRC authorisation URL. Please try again.', { duration: 4000 });
      }
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: disconnectHmrc,
    onSuccess: () => {
      toast.success('Disconnected from HMRC');
      qc.invalidateQueries({ queryKey: ['hmrc-status'] });
    },
    onError: () => toast.error('Failed to disconnect from HMRC'),
  });

  const submitReturn = useMutation({
    mutationFn: (returnId: string) => submitMtdReturn(returnId),
    onSuccess: (data) => {
      if (data?.hmrcStatus === 'accepted') {
        toast.success('VAT return accepted by HMRC');
      } else if (data?.hmrcStatus === 'rejected') {
        toast.error('VAT return rejected by HMRC');
      } else {
        toast.success('VAT return submitted');
      }
      qc.invalidateQueries({ queryKey: ['mtd-returns'] });
      qc.invalidateQueries({ queryKey: ['mtd-stats'] });
    },
    onError: () => toast.error('Submission failed — check your HMRC connection'),
  });

  return (
    <DashboardShell title="MTD Compliance" subtitle="Making Tax Digital — VAT returns and income tax">
      <div className="page-container section-gap">

        {/* HMRC Connection Status */}
        {hmrcLoading ? (
          <div className="card p-4"><div className="skeleton h-16 rounded-xl" /></div>
        ) : (
          <HmrcStatusBanner
            status={hmrcStatus}
            onConnect={() => connectHmrc.mutate()}
            onDisconnect={() => disconnectMutation.mutate()}
          />
        )}

        {/* Sub-navigation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link href="/dashboard/mtd/vat" className="card p-5 hover:border-teal-300 hover:shadow-md transition-all group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center group-hover:bg-teal-100 transition-colors">
                <FileText className="w-5 h-5 text-teal-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">VAT Return</p>
                <p className="text-xs text-slate-500">9-box wizard & submit</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-500 ml-auto group-hover:text-teal-500 transition-colors" />
            </div>
          </Link>
          <Link href="/dashboard/mtd/self-assessment" className="card p-5 hover:border-teal-300 hover:shadow-md transition-all group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center group-hover:bg-purple-100 transition-colors">
                <Building className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">Self-Assessment</p>
                <p className="text-xs text-slate-500">Businesses, income, calculations</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-500 ml-auto group-hover:text-teal-500 transition-colors" />
            </div>
          </Link>
          <Link href="/dashboard/mtd/property" className="card p-5 hover:border-teal-300 hover:shadow-md transition-all group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center group-hover:bg-blue-100 transition-colors">
                <TrendingUp className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">Property Income</p>
                <p className="text-xs text-slate-500">UK & foreign property</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-500 ml-auto group-hover:text-teal-500 transition-colors" />
            </div>
          </Link>
          <Link href="/dashboard/mtd/losses" className="card p-5 hover:border-teal-300 hover:shadow-md transition-all group">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center group-hover:bg-red-100 transition-colors">
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-800">Tax Losses</p>
                <p className="text-xs text-slate-500">Losses, carry-forward, relief</p>
              </div>
              <ExternalLink className="w-4 h-4 text-slate-500 ml-auto group-hover:text-teal-500 transition-colors" />
            </div>
          </Link>
        </div>

        {/* Stats */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalReturns ?? 0}</p>
                    <p className="stat-label">Total Returns</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.submitted ?? 0}</p>
                    <p className="stat-label">Submitted</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.pending ?? 0}</p>
                    <p className="stat-label">Pending</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.rejected ?? stats?.overdue ?? 0}</p>
                    <p className="stat-label">{stats?.rejected != null ? 'Rejected' : 'Overdue'}</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* MTD Deadline notice */}
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-blue-800">HMRC MTD Compliance</p>
              <p className="text-xs text-blue-600 mt-0.5">
                All landlords with gross income above £50,000 must comply with MTD for Income Tax from April 2026.
                Those earning £30,000–£50,000 from April 2027. VAT-registered businesses must file digitally via MTD for VAT.
              </p>
            </div>
          </div>
        </div>

        <Tabs
          tabs={[
            { key: 'returns', label: 'Returns', count: returns?.returns?.length },
            { key: 'deadlines', label: 'Deadlines' },
            { key: 'estimates', label: 'Income Estimates' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Returns tab */}
        {tab === 'returns' && (
          <div className="section-gap">
            <div className="flex flex-wrap gap-2">
              {['all', 'draft', 'submitted', 'rejected'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                    filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {f}
                </button>
              ))}
            </div>

            {returnsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (returns?.returns ?? []).length === 0 ? (
              <EmptyState icon={<FileText className="w-6 h-6" />} title="No returns" description="VAT and income tax returns will appear here" />
            ) : (
              <div className="space-y-3">
                {(returns?.returns ?? []).map((r: any) => (
                  <div key={r.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{r.period}</p>
                          <Badge color={r.status === 'submitted' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status}</Badge>
                          {r.hmrcStatus && (
                            <Badge color={r.hmrcStatus === 'accepted' ? 'green' : r.hmrcStatus === 'rejected' ? 'red' : 'slate'}>
                              HMRC: {r.hmrcStatus}
                            </Badge>
                          )}
                          <Badge color="slate">{r.type}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Due: {r.dueDate} · {r.totalSales ? `Sales: £${r.totalSales.toLocaleString()}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button variant="secondary" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}
                          onClick={() => setDetailId(r.id)}>
                          View
                        </Button>
                        {r.status === 'draft' && hmrcStatus?.connected && (
                          <Button variant="primary" size="sm" leftIcon={<Send className="w-3.5 h-3.5" />}
                            onClick={() => submitReturn.mutate(r.id)}
                            loading={submitReturn.isPending}>
                            Submit to HMRC
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Deadlines tab */}
        {tab === 'deadlines' && (
          <div className="section-gap">
            {(deadlines?.deadlines ?? []).length === 0 ? (
              <EmptyState icon={<Calendar className="w-6 h-6" />} title="No upcoming deadlines" />
            ) : (
              <div className="space-y-3">
                {(deadlines?.deadlines ?? []).map((d: any, i: number) => (
                  <div key={i} className="card p-4 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      d.urgent ? 'bg-red-50' : 'bg-blue-50'
                    }`}>
                      <Calendar className={`w-5 h-5 ${d.urgent ? 'text-red-600' : 'text-blue-600'}`} />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-slate-900 text-sm">{d.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{d.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`text-sm font-bold ${d.urgent ? 'text-red-600' : 'text-slate-900'}`}>{d.date}</p>
                      <p className="text-xs text-slate-500">{d.daysLeft} days left</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Estimates tab */}
        {tab === 'estimates' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Income Tax Estimates</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Estimated Annual Income</p>
                <div className="text-3xl font-bold text-slate-900">£{(stats?.estimatedIncome ?? 0).toLocaleString()}</div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Estimated Tax Liability</p>
                <div className="text-3xl font-bold text-red-600">£{(stats?.estimatedTax ?? 0).toLocaleString()}</div>
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-4">Based on rental income data. Always verify with a qualified accountant.</p>
          </div>
        )}
      </div>

      {/* Return detail modal */}
      <Modal
        open={!!detailId}
        onClose={() => setDetailId(null)}
        title={detail ? `${detail.period} — ${detail.type}` : 'Return details'}
        description={detail ? `Status: ${detail.status}${detail.hmrcStatus ? ` (HMRC: ${detail.hmrcStatus})` : ''}` : 'Loading…'}
      >
        {detailLoading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : detail ? (
          <div>
            <div className="mb-4 flex items-center gap-2 flex-wrap">
              <Badge color={detail.status === 'submitted' ? 'green' : detail.status === 'rejected' ? 'red' : 'amber'}>{detail.status}</Badge>
              {detail.hmrcStatus && (
                <Badge color={detail.hmrcStatus === 'accepted' ? 'green' : detail.hmrcStatus === 'rejected' ? 'red' : 'slate'}>
                  HMRC: {detail.hmrcStatus}
                </Badge>
              )}
              <p className="text-xs text-slate-500 mt-2">Period: {fmtDate(detail.periodStart)} → {fmtDate(detail.periodEnd)}</p>
            </div>
            <div>
              <DetailRow label="Total Sales" value={fmtMoney(detail.totalSales)} />
              <DetailRow label="Total Exempt" value={fmtMoney(detail.totalExempt)} />
              <DetailRow label="VAT Due" value={fmtMoney(detail.totalVatDue)} />
              <DetailRow label="VAT Reclaimed" value={fmtMoney(detail.totalVatReclaimed)} />
              <DetailRow label="Net VAT Due" value={fmtMoney(detail.netVatDue)} mono />
              <DetailRow label="Due Date" value={fmtDate(detail.dueDate)} />
              {/* Period key is an internal HMRC reference — intentionally not shown to end users */}
              <DetailRow label="VRN" value={detail.vrn ?? '—'} mono />
              <DetailRow label="HMRC Submission ID" value={detail.hmrcSubmissionId ?? '—'} mono />
              <DetailRow label="HMRC Status" value={detail.hmrcStatus ?? '—'} />
              <DetailRow label="Correlation ID" value={detail.correlationId ?? '—'} mono />
              <DetailRow label="Submitted" value={fmtDate(detail.submittedAt)} />
              <DetailRow label="HMRC Processed" value={fmtDate(detail.hmrcProcessedAt)} />
            </div>
          </div>
        ) : (
          <EmptyState icon={<FileText className="w-6 h-6" />} title="Not found" description="This return could not be loaded" />
        )}
      </Modal>
    </DashboardShell>
  );
}
