'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ReceiptText, Plus, Users,
  CheckCircle, Clock, Trophy,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select } from '@/components/ui/index';
import { getCommissions, getCommissionStats, getCommissionLeaderboard, processCommissionPayout, getCommissionStructures, createCommissionStructure } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function CommissionPage() {
  const [tab, setTab] = useState<'commissions' | 'leaderboard' | 'structures'>('commissions');
  const [filter, setFilter] = useState('all');
  const [structOpen, setStructOpen] = useState(false);
  const [structName, setStructName] = useState('');
  const [structType, setStructType] = useState('percentage');
  const [structRate, setStructRate] = useState('');
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['commission-stats'],
    queryFn: getCommissionStats,
    staleTime: 60_000,
  });

  const { data: commissionsData, isLoading: commissionsLoading } = useQuery({
    queryKey: ['commissions', filter],
    queryFn: () => getCommissions({ status: filter, limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'commissions',
  });

  const { data: leaderboard, isLoading: leaderboardLoading } = useQuery({
    queryKey: ['commission-leaderboard'],
    queryFn: getCommissionLeaderboard,
    staleTime: 60_000,
    enabled: tab === 'leaderboard',
  });

  const { data: structures, isLoading: structuresLoading } = useQuery({
    queryKey: ['commission-structures'],
    queryFn: getCommissionStructures,
    staleTime: 30_000,
    enabled: tab === 'structures',
  });

  const payout = useMutation({
    mutationFn: (id: string) => processCommissionPayout(id),
    onSuccess: () => { toast.success('Payout processed'); qc.invalidateQueries({ queryKey: ['commissions'] }); },
    onError: () => toast.error('Payout failed'),
  });

  if (statsError) return <DashboardShell><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(statsError as any)?.message || 'Please try again'}</p></div></DashboardShell>;

  const commissions = commissionsData?.commissions ?? [];

  return (
    <DashboardShell title="Commission Tracking" subtitle="Tiered structures, splits, and payouts">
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
                    <ReceiptText className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">£{(stats?.totalEarned ?? 0).toLocaleString()}</p>
                    <p className="stat-label">Total Earned</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">£{(stats?.totalPaid ?? 0).toLocaleString()}</p>
                    <p className="stat-label">Total Paid</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">£{(stats?.pending ?? 0).toLocaleString()}</p>
                    <p className="stat-label">Pending</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <Users className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalDeals ?? 0}</p>
                    <p className="stat-label">Total Deals</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <Tabs
          tabs={[
            { key: 'commissions', label: 'Commissions', count: commissions.length },
            { key: 'leaderboard', label: 'Leaderboard' },
            { key: 'structures', label: 'Structures' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Commissions tab */}
        {tab === 'commissions' && (
          <div className="section-gap">
            <div className="flex flex-wrap gap-2">
              {['all', 'pending', 'approved', 'paid'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                    filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {f}
                </button>
              ))}
            </div>

            {commissionsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : commissions.length === 0 ? (
              <EmptyState icon={<ReceiptText className="w-6 h-6" />} title="No commissions" description="Commissions are tracked automatically when deals complete" />
            ) : (
              <div className="space-y-3">
                {commissions.map((c: any) => (
                  <div key={c.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{c.agentName}</p>
                          <Badge color={c.status === 'paid' ? 'green' : c.status === 'approved' ? 'blue' : 'amber'}>{c.status}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{c.propertyAddress} · {c.dealType}</p>
                        <p className="text-xs text-slate-500 mt-1">Rate: {c.rate} · Deal value: £{(c.dealValue ?? 0).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-900">£{(c.amount ?? 0).toLocaleString()}</p>
                          <p className="text-xs text-slate-500">{c.date}</p>
                        </div>
                        {c.status === 'approved' && (
                          <Button variant="primary" size="sm"
                            onClick={() => payout.mutate(c.id)}
                            loading={payout.isPending}>
                            Pay Out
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

        {/* Leaderboard tab */}
        {tab === 'leaderboard' && (
          <div className="section-gap">
            {leaderboardLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : (
              <div className="card p-6">
                <div className="flex items-center gap-3 mb-6">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <h3 className="font-bold text-slate-900">Agent Leaderboard</h3>
                </div>
                <div className="space-y-4">
                  {(leaderboard ?? []).map((agent: any, i: number) => (
                    <div key={agent.agentId} className="flex items-center gap-4">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                        i === 0 ? 'bg-amber-100 text-amber-700' :
                        i === 1 ? 'bg-slate-100 text-slate-600' :
                        i === 2 ? 'bg-orange-100 text-orange-700' :
                        'bg-slate-50 text-slate-500'
                      }`}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-900 text-sm">{agent.name}</p>
                        <p className="text-xs text-slate-500">{agent.deals} deals</p>
                      </div>
                      <p className="text-sm font-bold text-slate-900">£{(agent.totalCommission ?? 0).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Structures tab */}
        {tab === 'structures' && (
          <>
            <div className="section-gap">
              <div className="flex justify-end">
                <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setStructOpen(true)}>New Structure</Button>
              </div>
              {structuresLoading ? (
                <div className="flex justify-center py-12"><Spinner size="lg" /></div>
              ) : !structures?.length ? (
                <EmptyState icon={<ReceiptText className="w-6 h-6" />} title="Commission structures"
                  description="Define tiered commission structures for your agency"
                  action={{ label: 'Create Structure', onClick: () => setStructOpen(true) }} />
              ) : (
                <div className="space-y-3">
                  {(structures ?? []).map((s: any) => (
                    <div key={s.id} className="card p-4 hover:shadow-md transition-all">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-slate-900 text-sm">{s.name}</p>
                            <Badge color={s.type === 'flat' ? 'blue' : 'green'}>{s.type}</Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">Applies to: {s.applicability}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-slate-900">
                            {s.type === 'flat' ? `£${Number(s.flatRate ?? 0)}` : `${Number(s.flatRate ?? 0)}%`}
                          </p>
                          <p className="text-xs text-slate-500 capitalize">{s.isActive ? 'Active' : 'Inactive'}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Modal open={structOpen} onClose={() => setStructOpen(false)} title="New Commission Structure" size="md">
              <div className="space-y-4">
                <Input label="Name" placeholder="e.g. Standard Referral" value={structName} onChange={(e) => setStructName(e.target.value)} />
                <Select label="Type" value={structType} onChange={(e) => setStructType(e.target.value)} options={[
                  { value: 'percentage', label: 'Percentage' },
                  { value: 'fixed', label: 'Fixed Fee' },
                  { value: 'tiered', label: 'Tiered' },
                ]} />
                <Input label="Rate" type="number" min={0} step="0.1" placeholder="e.g. 2.5" value={structRate} onChange={(e) => setStructRate(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setStructOpen(false)}>Cancel</Button>
                  <Button variant="primary" onClick={() => {
                    createCommissionStructure({ name: structName, type: structType, rate: parseFloat(structRate) })
                      .then(() => { toast.success('Structure created'); setStructOpen(false); qc.invalidateQueries({ queryKey: ['commission-structures'] }); })
                      .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
                  }}>Create</Button>
                </div>
              </div>
            </Modal>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
