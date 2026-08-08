'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Target, TrendingUp, Phone, Mail,
  Search, CheckCircle,
  Sparkles,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { getProspectingLeads, getProspectingStats, runProspectingAnalysis, scoreProspectingLead, generateOutreach } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function LeadProspectingPage() {
  const [tab, setTab] = useState<'leads' | 'analytics'>('leads');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [postcode, setPostcode] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['prospecting-stats'],
    queryFn: getProspectingStats,
    staleTime: 60_000,
  });

  const { data: leadsData, isLoading: leadsLoading } = useQuery({
    queryKey: ['prospecting-leads', filter, search],
    queryFn: () => getProspectingLeads({ status: filter, search, limit: 50 }),
    staleTime: 30_000,
  });

  const analyze = useMutation({
    mutationFn: () => runProspectingAnalysis({ postcode, radius: 5 }),
    onMutate: () => setAnalyzing(true),
    onSuccess: () => { toast.success('Analysis complete'); setAnalyzing(false); },
    onError: () => { toast.error('Analysis failed'); setAnalyzing(false); },
  });

  const leads = leadsData?.leads ?? [];
  const filteredLeads = search ? leads.filter((l: any) =>
    l.ownerName?.toLowerCase().includes(search.toLowerCase()) ||
    l.address?.toLowerCase().includes(search.toLowerCase())
  ) : leads;

  const FILTER_OPTIONS = [
    { value: 'all', label: 'All' },
    { value: 'hot', label: 'Hot' },
    { value: 'warm', label: 'Warm' },
    { value: 'cold', label: 'Cold' },
    { value: 'contacted', label: 'Contacted' },
  ];

  const SCORE_COLORS: Record<string, string> = {
    high: 'text-green-600 bg-green-50',
    medium: 'text-amber-600 bg-amber-50',
    low: 'text-red-600 bg-red-50',
  };

  return (
    <DashboardShell title="Lead Prospecting" subtitle="AI-powered seller identification and outreach">
      <div className="page-container section-gap">

        {/* Stats row */}
        <div className="stat-grid">
          {statsLoading ? (
            [...Array(4)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)
          ) : (
            <>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                    <Target className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalLeads ?? 0}</p>
                    <p className="stat-label">Total Leads</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.hotLeads ?? 0}</p>
                    <p className="stat-label">Hot Leads</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <Phone className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.contacted ?? 0}</p>
                    <p className="stat-label">Contacted</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.converted ?? 0}</p>
                    <p className="stat-label">Converted</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* AI Analysis card */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-500 to-teal-500 flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">AI Market Analysis</h3>
              <p className="text-xs text-slate-500">Find potential sellers using AI-powered market signals</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <input
                className="input"
                placeholder="Enter postcode (e.g. SW1A 1AA)"
                value={postcode}
                onChange={e => setPostcode(e.target.value)}
              />
            </div>
            <Button
              variant="primary"
              onClick={() => analyze.mutate()}
              loading={analyzing}
              disabled={!postcode}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              Run Analysis
            </Button>
          </div>
        </div>

        <Tabs
          tabs={[
            { key: 'leads', label: 'Leads', count: filteredLeads.length },
            { key: 'analytics', label: 'Analytics' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Leads tab */}
        {tab === 'leads' && (
          <div className="section-gap">
            {/* Search + filter */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pl-9"
                  placeholder="Search by owner or address…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                {FILTER_OPTIONS.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setFilter(f.value)}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      filter === f.value ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Leads list */}
            {leadsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : filteredLeads.length === 0 ? (
              <EmptyState
                icon={<Target className="w-6 h-6" />}
                title="No leads found"
                description="Run an AI analysis to discover potential sellers in your area"
              />
            ) : (
              <div className="space-y-3">
                {filteredLeads.map((lead: any) => (
                  <div key={lead.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{lead.ownerName}</p>
                          <Badge color={lead.score >= 70 ? 'green' : lead.score >= 40 ? 'amber' : 'red'}>
                            {lead.score >= 70 ? 'Hot' : lead.score >= 40 ? 'Warm' : 'Cold'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 truncate">{lead.address}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                          {lead.lastSaleDate && <span>Sold: {lead.lastSaleDate}</span>}
                          {lead.estimatedValue && <span>Est: £{lead.estimatedValue.toLocaleString()}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className={`px-3 py-1.5 rounded-lg text-sm font-bold ${SCORE_COLORS[lead.score >= 70 ? 'high' : lead.score >= 40 ? 'medium' : 'low']}`}>
                          {lead.score}/100
                        </div>
                        <Button variant="ghost" size="sm" leftIcon={<Mail className="w-3.5 h-3.5" />}
                          onClick={() => {
                            generateOutreach(lead.id)
                              .then(() => { toast.success('Outreach generated'); })
                              .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
                          }}>
                          Outreach
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Analytics tab */}
        {tab === 'analytics' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Prospecting Performance</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Lead Quality Distribution</p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-green-600">Hot</span>
                    <span className="font-medium">{stats?.hotLeads ?? 0}</span>
                  </div>
                  <ProgressBar value={stats?.hotLeads ?? 0} max={stats?.totalLeads ?? 1} color="green" />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-amber-600">Warm</span>
                    <span className="font-medium">{stats?.warmLeads ?? 0}</span>
                  </div>
                  <ProgressBar value={stats?.warmLeads ?? 0} max={stats?.totalLeads ?? 1} color="amber" />
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-red-600">Cold</span>
                    <span className="font-medium">{stats?.coldLeads ?? 0}</span>
                  </div>
                  <ProgressBar value={stats?.coldLeads ?? 0} max={stats?.totalLeads ?? 1} color="red" />
                </div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Conversion Rate</p>
                <div className="text-3xl font-bold text-slate-900">
                  {stats?.totalLeads ? Math.round((stats?.converted / stats?.totalLeads) * 100) : 0}%
                </div>
                <p className="text-xs text-slate-400 mt-1">{stats?.converted ?? 0} of {stats?.totalLeads ?? 0} leads</p>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Avg Response Time</p>
                <div className="text-3xl font-bold text-slate-900">{stats?.avgResponseTime ?? '—'}</div>
                <p className="text-xs text-slate-400 mt-1">From first contact</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
