'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileCheck, ArrowRight, CheckCircle, Clock, AlertTriangle,
  Loader2, Calendar, Building2, Users, Filter, Search, RotateCcw,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Select, Input } from '@/components/ui/index';
import { getConversionTasks, getConversionStats, convertTenancy, bulkConvertTenancies } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function TenancyConversionPage() {
  const [tab, setTab] = useState<'tasks' | 'stats'>('tasks');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [convertModal, setConvertModal] = useState<string | null>(null);
  const [effectiveDate, setEffectiveDate] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('2');
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['conversion-stats'],
    queryFn: getConversionStats,
    staleTime: 60_000,
  });

  const { data: tasksData, isLoading: tasksLoading } = useQuery({
    queryKey: ['conversion-tasks', filter],
    queryFn: () => getConversionTasks({ status: filter, search, limit: 50 }),
    staleTime: 30_000,
  });

  const convert = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => convertTenancy(id, data),
    onSuccess: () => {
      toast.success('Tenancy converted successfully');
      setConvertModal(null);
      qc.invalidateQueries({ queryKey: ['conversion-tasks'] });
      qc.invalidateQueries({ queryKey: ['conversion-stats'] });
    },
    onError: () => toast.error('Conversion failed'),
  });

  const tasks = tasksData?.tasks ?? [];

  return (
    <DashboardShell title="Tenancy Conversion" subtitle="Convert fixed-term ASTs to periodic tenancies">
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
                    <Building2 className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalEligible ?? 0}</p>
                    <p className="stat-label">Eligible</p>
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
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.converted ?? 0}</p>
                    <p className="stat-label">Converted</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.rraNonCompliant ?? 0}</p>
                    <p className="stat-label">RRA Non-Compliant</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* RRA compliance notice */}
        {stats?.rraNonCompliant > 0 && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-red-800">RRA Compliance Alert</p>
                <p className="text-xs text-red-600 mt-0.5">
                  {stats.rraNonCompliant} tenancies require conversion for Renters Reform Bill compliance.
                  Convert before the legislation takes effect.
                </p>
              </div>
            </div>
          </div>
        )}

        <Tabs
          tabs={[
            { key: 'tasks', label: 'Conversion Tasks', count: tasks.length },
            { key: 'stats', label: 'Statistics' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Tasks tab */}
        {tab === 'tasks' && (
          <div className="section-gap">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input className="input pl-9" placeholder="Search tenancies…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="flex gap-2 flex-wrap">
                {['all', 'eligible', 'pending', 'converted'].map(f => (
                  <button key={f} onClick={() => setFilter(f)}
                    className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                      filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {tasksLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : tasks.length === 0 ? (
              <EmptyState icon={<FileCheck className="w-6 h-6" />} title="No conversion tasks" description="Tenancies approaching their fixed-term end will appear here" />
            ) : (
              <div className="space-y-3">
                {tasks.map((task: any) => (
                  <div key={task.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{task.tenantName}</p>
                          <Badge color={task.status === 'converted' ? 'green' : task.status === 'pending' ? 'amber' : 'blue'}>
                            {task.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{task.propertyAddress}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-400 flex-wrap">
                          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Ends: {task.fixedTermEnd}</span>
                          <span className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {task.propertyType}</span>
                        </div>
                      </div>
                      {task.status !== 'converted' && (
                        <Button variant="primary" size="sm" leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
                          onClick={() => { setEffectiveDate(''); setNoticePeriod('2'); setConvertModal(task.id); }}>
                          Convert
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats tab */}
        {tab === 'stats' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Conversion Overview</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Conversion Rate</p>
                <div className="text-3xl font-bold text-slate-900">
                  {stats?.totalEligible ? Math.round((stats.converted / stats.totalEligible) * 100) : 0}%
                </div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">RRA Compliance</p>
                <div className="text-3xl font-bold text-teal-600">
                  {stats?.totalEligible ? Math.round(((stats.totalEligible - stats.rraNonCompliant) / stats.totalEligible) * 100) : 100}%
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Convert modal */}
        <Modal open={!!convertModal} onClose={() => setConvertModal(null)} title="Convert Tenancy" size="md">
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Convert this fixed-term AST to a periodic tenancy under RRA requirements.</p>
            <Input label="Effective Date" type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)} />
            <Select label="Notice Period" value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value)}
              options={[
              { value: '1', label: '1 month' },
              { value: '2', label: '2 months' },
              { value: '3', label: '3 months' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConvertModal(null)}>Cancel</Button>
              <Button variant="primary" loading={convert.isPending}
                onClick={() => convert.mutate({ id: convertModal!, data: { effectiveDate: effectiveDate ? new Date(effectiveDate).toISOString() : new Date().toISOString(), noticePeriodDays: Number(noticePeriod) } })}>
                Confirm Conversion
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
