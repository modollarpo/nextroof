'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, FileText, TrendingDown } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Spinner, Alert, EmptyState, Tabs } from '@/components/ui/index';
import { getTenancy, getRentSchedule, api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { useState } from 'react';

function RiskBadge({ score }: { score: number }) {
  if (score >= 70) return <span className="badge badge-red badge-dot">High Risk · {score}</span>;
  if (score >= 40) return <span className="badge badge-amber badge-dot">Medium Risk · {score}</span>;
  return <span className="badge badge-green badge-dot">Low Risk · {score}</span>;
}

export default function TenancyDetailPage() {
  const { id }       = useParams<{ id: string }>();
  const router       = useRouter();
  const qc           = useQueryClient();
  const [activeTab, setActiveTab] = useState('payments');
  const [confirmEnd, setConfirmEnd] = useState(false);

  const endTenancy = useMutation({
    mutationFn: () => api.post(`/tenancies/${id}/end`),
    onSuccess: () => { toast.success('Tenancy ended'); qc.invalidateQueries({ queryKey: ['tenancy', id] }); setConfirmEnd(false); },
    onError: (e: any) => toast.error(e?.response?.data?.message ?? 'Failed to end tenancy'),
  });

  const { data: tenancy, isLoading: tLoading } = useQuery({
    queryKey: ['tenancy', id],
    queryFn: () => getTenancy(id),
    staleTime: 30_000,
  });

  const { data: schedule, isLoading: sLoading } = useQuery({
    queryKey: ['rent-schedule', id],
    queryFn: () => getRentSchedule(id),
    enabled: !!tenancy,
    staleTime: 60_000,
  });

  const { data: risk } = useQuery({
    queryKey: ['arrears-risk', id],
    queryFn: () => api.get(`/arrears/tenancy/${id}/risk`) as Promise<any>,
    enabled: !!tenancy,
    staleTime: 300_000,
  });

  if (tLoading) return (
    <DashboardShell title="Tenancy">
      <div className="page-container space-y-4">
        <div className="skeleton h-24 rounded-2xl" />
        <div className="skeleton h-48 rounded-2xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    </DashboardShell>
  );

  if (!tenancy) return (
    <DashboardShell title="Tenancy">
      <Alert variant="error">Tenancy not found</Alert>
    </DashboardShell>
  );

  const t         = tenancy as any;
  const entries   = (schedule as any)?.entries ?? [];
  const riskScore = (risk as any)?.data?.score ?? 0;

  // Payment chart data — last 12 months
  const chartData = entries.slice(0, 12).reverse().map((e: any) => ({
    month: new Date(e.dueDate).toLocaleDateString('en-GB', { month: 'short' }),
    amount: e.status === 'paid' ? Number(e.amount) : 0,
    missed: e.status !== 'paid' ? Number(e.amount) : 0,
  }));

  const daysLeft = Math.ceil((new Date(t.endDate).getTime() - Date.now()) / 86400000);
  const statusColor = daysLeft < 30 ? 'badge-amber' : daysLeft < 0 ? 'badge-red' : 'badge-green';

  const TABS = [
    { id: 'payments',  label: 'Payments' },
    { id: 'documents', label: 'Documents' },
    { id: 'summary',   label: 'Summary' },
  ];

  return (
    <DashboardShell title={t.property?.addressLine1 ?? 'Tenancy'} subtitle="Tenancy Management">
      <div className="page-container space-y-5">
        {/* Header card */}
        <div className="card p-5">
          <div className="flex flex-col sm:flex-row gap-4 items-start justify-between">
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                {`${t.tenant?.firstName?.[0] ?? ''}${t.tenant?.lastName?.[0] ?? ''}`.toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">{t.tenant?.firstName} {t.tenant?.lastName}</h2>
                <p className="text-sm text-slate-500">{t.property?.addressLine1}, {t.property?.city}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className={`badge ${statusColor} capitalize`}>{t.status ?? 'active'}</span>
                  {daysLeft >= 0 && <span className="text-xs text-slate-500">{daysLeft} days remaining</span>}
                  <RiskBadge score={riskScore} />
                </div>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Link href={`/dashboard/tenancies/${t.id}/rent`} className="btn btn-secondary btn-sm gap-1.5">
                <TrendingDown className="w-4 h-4" /> Raise Rent
              </Link>
              <Link href="/dashboard/documents" className="btn btn-secondary btn-sm gap-1.5">
                <FileText className="w-4 h-4" /> Add Document
              </Link>
              {confirmEnd ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 font-semibold">End this tenancy?</span>
                  <button onClick={() => endTenancy.mutate()} disabled={endTenancy.isPending} className="btn btn-danger btn-sm">Confirm</button>
                  <button onClick={() => setConfirmEnd(false)} className="btn btn-secondary btn-sm">Cancel</button>
                </div>
              ) : (
                <button onClick={() => setConfirmEnd(true)} className="btn btn-danger btn-sm">End Tenancy</button>
              )}
            </div>
          </div>

          {/* Key stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
            {[
              { label: 'Monthly rent', value: `${t.currency ?? '£'}${Number(t.rentAmount ?? 0).toLocaleString()}` },
              { label: 'Start date',   value: t.startDate ? new Date(t.startDate).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '—' },
              { label: 'End date',     value: t.endDate   ? new Date(t.endDate).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }) : '—' },
              { label: 'Deposit',      value: t.depositAmount ? `${t.currency ?? '£'}${Number(t.depositAmount).toLocaleString()}` : '—' },
            ].map(({ label, value }) => (
              <div key={label} className="stat-card">
                <p className="stat-value text-base">{value}</p>
                <p className="stat-label">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs-scroll">
          {TABS.map(({ id: tid, label }) => (
            <button key={tid} onClick={() => setActiveTab(tid)}
              className={tid === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
              {label}
            </button>
          ))}
        </div>

        {/* Payments tab */}
        {activeTab === 'payments' && (
          <div className="space-y-5 animate-fade-in">
            {/* Chart */}
            {chartData.length > 0 && (
              <div className="card p-5">
                <h3 className="section-title mb-4">Payment History (last 12 months)</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} barGap={2}>
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis hide />
                      <Tooltip
                        formatter={(v: number) => [`£${v.toLocaleString()}`, '']}
                        contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      />
                      <Bar dataKey="amount" name="Paid"   fill="#0E7490" radius={[4,4,0,0]} />
                      <Bar dataKey="missed" name="Missed" fill="#fee2e2" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Rent schedule table */}
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Due Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Method</th>
                    <th>Transaction ID</th>
                  </tr>
                </thead>
                <tbody>
                  {sLoading ? (
                    <tr><td colSpan={5} className="text-center py-8"><Spinner /></td></tr>
                  ) : entries.length === 0 ? (
                    <tr><td colSpan={5} className="text-center py-8 text-slate-500">No payment entries</td></tr>
                  ) : (
                    entries.map((entry: any) => (
                      <tr key={entry.id}>
                        <td className="font-medium">
                          {new Date(entry.dueDate).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}
                        </td>
                        <td className="tabular-nums font-semibold">
                          {t.currency ?? '£'}{Number(entry.amount).toLocaleString()}
                          {entry.lateFee > 0 && (
                            <span className="text-xs text-red-500 ml-1">(+£{entry.lateFee} late fee)</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge ${
                            entry.status === 'paid'    ? 'badge-green' :
                            entry.status === 'overdue' ? 'badge-red'   :
                            entry.status === 'failed'  ? 'badge-red'   : 'badge-amber'
                          } capitalize`}>{entry.status}</span>
                        </td>
                        <td className="text-slate-500 capitalize">{entry.method ?? '—'}</td>
                        <td className="font-mono text-xs text-slate-500">
                          {entry.transactionId
                            ? <span title={entry.transactionId}>{entry.transactionId.slice(0, 8)}…</span>
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Documents tab */}
        {activeTab === 'documents' && (
          <div className="card p-5 animate-fade-in">
            <h3 className="section-title mb-4">Tenancy Documents</h3>
            {(t.documents ?? []).length === 0 ? (
              <EmptyState
                icon={<FileText className="w-12 h-12 text-slate-300" />}
                title="No documents"
                description="Upload tenancy agreement, inventory, and check-in reports."
                action={{ label: 'Upload Document', onClick: () => router.push('/dashboard/documents') }}
              />
            ) : (
              <div className="space-y-2">
                {t.documents.map((doc: any) => (
                  <div key={doc.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <FileText className="w-5 h-5 text-slate-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{doc.name}</p>
                      <p className="text-xs text-slate-500">{new Date(doc.uploadedAt).toLocaleDateString('en-GB')}</p>
                    </div>
                    {doc.url ? (
                      <a href={doc.url} download target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm gap-1">
                        <Download className="w-3.5 h-3.5" /> Download
                      </a>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Summary tab */}
        {activeTab === 'summary' && (
          <div className="card p-5 animate-fade-in space-y-4">
            <h3 className="section-title">Tenancy Summary</h3>
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              {[
                { label: 'Tenancy ID',        value: t.id },
                { label: 'Property',          value: `${t.property?.addressLine1}, ${t.property?.city}` },
                { label: 'Tenant',            value: `${t.tenant?.firstName} ${t.tenant?.lastName}` },
                { label: 'Tenant email',      value: t.tenant?.email },
                { label: 'Payment frequency', value: t.paymentFrequency ?? 'Monthly' },
                { label: 'Deposit scheme',    value: t.depositScheme ?? '—' },
                { label: 'Break clause',      value: t.breakClause ? `Yes — ${t.breakClauseMonths} months notice` : 'No' },
                { label: 'Notice period',     value: t.noticePeriodDays ? `${t.noticePeriodDays} days` : '—' },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-0.5">{label}</p>
                  <p className="text-slate-900 font-medium break-all">{value ?? '—'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
