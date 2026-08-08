'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText, Clock, CheckCircle, AlertTriangle, Calendar,
  TrendingUp, Send, Eye,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner } from '@/components/ui/index';
import { getMtdReturns, getMtdStats, getMtdDeadlines, submitMtdReturn } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function MtdPage() {
  const [tab, setTab] = useState<'returns' | 'deadlines' | 'estimates'>('returns');
  const [filter, setFilter] = useState('all');
  const qc = useQueryClient();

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

  const submitReturn = useMutation({
    mutationFn: (data: any) => submitMtdReturn(data),
    onSuccess: () => { toast.success('Return submitted to HMRC'); qc.invalidateQueries({ queryKey: ['mtd-returns'] }); },
    onError: () => toast.error('Submission failed'),
  });

  return (
    <DashboardShell title="MTD Compliance" subtitle="Making Tax Digital — VAT returns and income tax">
      <div className="page-container section-gap">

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
                    <p className="stat-value">{stats?.overdue ?? 0}</p>
                    <p className="stat-label">Overdue</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* HMRC warning */}
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">HMRC MTD Deadline</p>
              <p className="text-xs text-amber-600 mt-0.5">
                All landlords with gross income above £50,000 must comply with MTD for Income Tax from April 2026.
                Those earning £30,000–£50,000 must comply from April 2027.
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
              {['all', 'draft', 'submitted', 'overdue'].map(f => (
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
                          <Badge color={r.status === 'submitted' ? 'green' : r.status === 'overdue' ? 'red' : 'amber'}>{r.status}</Badge>
                          <Badge color="slate">{r.type}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Due: {r.dueDate} · {r.totalSales ? `Sales: £${r.totalSales.toLocaleString()}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {r.status === 'draft' && (
                          <Button variant="primary" size="sm" leftIcon={<Send className="w-3.5 h-3.5" />}
                            onClick={() => submitReturn.mutate({ returnId: r.id })}>
                            Submit
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" leftIcon={<Eye className="w-3.5 h-3.5" />}>View</Button>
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
                      <p className="text-xs text-slate-400">{d.daysLeft} days left</p>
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
            <p className="text-xs text-slate-400 mt-4">Based on rental income data. Always verify with a qualified accountant.</p>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
