'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GitBranch, Inbox, Clock, AlertTriangle, CheckCircle,
  ArrowRight, Plus, Search,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { getLeadFlowInbox, getLeadFlowStats, getLeadFlowRules, assignLeadFlowLead, createLeadFlowRule } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function LeadFlowPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'inbox' | 'rules' | 'stats'>('inbox');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['lead-flow-stats'],
    queryFn: getLeadFlowStats,
    staleTime: 60_000,
  });

  const { data: inbox, isLoading: inboxLoading } = useQuery({
    queryKey: ['lead-flow-inbox', filter],
    queryFn: () => getLeadFlowInbox({ status: filter, limit: 50 }),
    staleTime: 30_000,
  });

  const { data: rules } = useQuery({
    queryKey: ['lead-flow-rules'],
    queryFn: getLeadFlowRules,
    staleTime: 60_000,
    enabled: tab === 'rules',
  });

  const createRule = useMutation({
    mutationFn: (data: any) => createLeadFlowRule(data),
    onSuccess: () => {
      toast.success('Routing rule created');
      queryClient.invalidateQueries({ queryKey: ['lead-flow-rules'] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || 'Failed to create rule'),
  });

  const addRule = () => {
    const name = window.prompt('Rule name — e.g. "London leads to Alex":');
    if (!name?.trim()) return;
    const raw = Number(window.prompt('Priority (1–10, lower = runs first):', '5'));
    const priority = Number.isFinite(raw) ? Math.max(1, Math.min(10, Math.round(raw))) : 5;
    createRule.mutate({ name: name.trim(), priority, isActive: true });
  };

  const leads = inbox?.leads ?? [];

  return (
    <DashboardShell title="Lead Flow" subtitle="24/7 inbound lead routing and auto-response">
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
                    <Inbox className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalInbox ?? 0}</p>
                    <p className="stat-label">Total Inbox</p>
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
                    <p className="stat-value">{stats?.assigned ?? 0}</p>
                    <p className="stat-label">Assigned</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.escalated ?? 0}</p>
                    <p className="stat-label">Escalated</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <Tabs
          tabs={[
            { key: 'inbox', label: 'Lead Inbox', count: leads.length },
            { key: 'rules', label: 'Routing Rules' },
            { key: 'stats', label: 'Performance' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Inbox tab */}
        {tab === 'inbox' && (
          <div className="section-gap">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input className="input pl-9" placeholder="Search leads…" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div className="flex gap-2 flex-wrap">
                {['all', 'unassigned', 'assigned', 'escalated'].map(f => (
                  <button key={f} onClick={() => setFilter(f)}
                    className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                      filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}>
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {inboxLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : leads.length === 0 ? (
              <EmptyState icon={<Inbox className="w-6 h-6" />} title="No leads in inbox" description="New inbound leads will appear here automatically" />
            ) : (
              <div className="space-y-3">
                {leads.map((lead: any) => (
                  <div key={lead.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{lead.name ?? lead.source}</p>
                          <Badge color={lead.status === 'escalated' ? 'red' : lead.status === 'assigned' ? 'green' : 'amber'}>
                            {lead.status}
                          </Badge>
                          <Badge color="slate">{lead.source}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 truncate">{lead.message ?? lead.description}</p>
                        <p className="text-xs text-slate-400 mt-1">{lead.createdAt ? new Date(lead.createdAt).toLocaleString() : ''}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {lead.status === 'unassigned' && (
                          <Button variant="primary" size="sm" leftIcon={<ArrowRight className="w-3.5 h-3.5" />}
                            onClick={() => {
                              const agentId = window.prompt('Enter agent ID to assign this lead:');
                              if (agentId) {
                                assignLeadFlowLead(lead.id, agentId)
                                  .then(() => { toast.success('Lead assigned'); queryClient.invalidateQueries({ queryKey: ['lead-flow-inbox'] }); })
                                  .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
                              }
                            }}>
                            Assign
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

        {/* Rules tab */}
        {tab === 'rules' && (
          <div className="section-gap">
            <div className="flex justify-between items-center">
              <p className="text-sm text-slate-600">Define how inbound leads are automatically routed</p>
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={addRule}>Add Rule</Button>
            </div>
            {(rules ?? []).length === 0 ? (
              <EmptyState icon={<GitBranch className="w-6 h-6" />} title="No routing rules" description="Create rules to auto-assign leads based on source, location, or type" />
            ) : (
              <div className="space-y-3">
                {rules.map((rule: any) => (
                  <div key={rule.id} className="card p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-slate-900 text-sm">{rule.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
                    </div>
                    <Badge color={rule.isActive ? 'green' : 'slate'}>{rule.isActive ? 'Active' : 'Inactive'}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats tab */}
        {tab === 'stats' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Lead Flow Performance</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Avg Response Time</p>
                <div className="text-3xl font-bold text-slate-900">{stats?.avgResponseTime ?? '—'}</div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Auto-Response Rate</p>
                <div className="text-3xl font-bold text-slate-900">{stats?.autoResponseRate ?? 0}%</div>
                <ProgressBar value={stats?.autoResponseRate ?? 0} color="teal" className="mt-2" />
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Escalation Rate</p>
                <div className="text-3xl font-bold text-slate-900">{stats?.escalationRate ?? 0}%</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
