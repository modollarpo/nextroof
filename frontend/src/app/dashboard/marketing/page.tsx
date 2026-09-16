'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Megaphone, Plus, Eye, MousePointerClick, TrendingUp,
  Share2,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { getMarketingCampaigns, getMarketingStats, getMarketingAnalytics, createMarketingCampaign } from '@/lib/api/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

export default function MarketingPage() {
  const [tab, setTab] = useState<'campaigns' | 'syndication' | 'analytics'>('campaigns');
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [campaignName, setCampaignName] = useState('');
  const [campaignType, setCampaignType] = useState('email');
  const [campaignBudget, setCampaignBudget] = useState('');
  const qc = useQueryClient();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['marketing-stats'],
    queryFn: getMarketingStats,
    staleTime: 60_000,
  });

  const { data: campaignsData, isLoading: campaignsLoading } = useQuery({
    queryKey: ['marketing-campaigns'],
    queryFn: () => getMarketingCampaigns({ limit: 50 }),
    staleTime: 30_000,
    enabled: tab === 'campaigns',
  });

  const { data: analytics } = useQuery({
    queryKey: ['marketing-analytics'],
    queryFn: () => getMarketingAnalytics(),
    staleTime: 60_000,
    enabled: tab === 'analytics',
  });

  const campaigns = campaignsData?.campaigns ?? [];

  const PORTALS = [
    { name: 'Rightmove', icon: '🏠', color: 'text-blue-600' },
    { name: 'Zoopla', icon: '🏡', color: 'text-purple-600' },
    { name: 'OnTheMarket', icon: '🏘️', color: 'text-green-600' },
    { name: 'PrimeLocation', icon: '🏢', color: 'text-amber-600' },
    { name: 'Gumtree', icon: '📋', color: 'text-teal-600' },
    { name: 'OpenRent', icon: '🔑', color: 'text-blue-500' },
  ];

  const CAMPAIGN_BADGES: Record<string, any> = {
    active: 'green', draft: 'slate', paused: 'amber', completed: 'blue',
  };

  return (
    <DashboardShell title="Property Marketing" subtitle="Portal syndication, social posts, and campaigns">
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
                    <Megaphone className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalCampaigns ?? 0}</p>
                    <p className="stat-label">Campaigns</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                    <Eye className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalViews ?? 0}</p>
                    <p className="stat-label">Total Views</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                    <MousePointerClick className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.totalClicks ?? 0}</p>
                    <p className="stat-label">Clicks</p>
                  </div>
                </div>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="stat-value">{stats?.avgCTR ?? '0%'}</p>
                    <p className="stat-label">Avg CTR</p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <Tabs
          tabs={[
            { key: 'campaigns', label: 'Campaigns', count: campaigns.length },
            { key: 'syndication', label: 'Portal Syndication' },
            { key: 'analytics', label: 'Analytics' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as any)}
        />

        {/* Campaigns tab */}
        {tab === 'campaigns' && (
          <div className="section-gap">
            <div className="flex justify-end">
              <Button variant="primary" size="sm" leftIcon={<Plus className="w-4 h-4" />} onClick={() => setCampaignOpen(true)}>New Campaign</Button>
            </div>
            {campaignsLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : campaigns.length === 0 ? (
              <EmptyState icon={<Megaphone className="w-6 h-6" />} title="No campaigns" description="Create marketing campaigns to promote your listings" />
            ) : (
              <div className="space-y-3">
                {campaigns.map((c: any) => (
                  <div key={c.id} className="card p-4 hover:shadow-md transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{c.name}</p>
                          <Badge color={CAMPAIGN_BADGES[c.status] ?? 'slate'}>{c.status}</Badge>
                          <Badge color="slate">{c.type}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                          <span>Views: {c.views ?? 0}</span>
                          <span>Clicks: {c.clicks ?? 0}</span>
                          <span>CTR: {c.ctr ?? '0%'}</span>
                        </div>
                      </div>
                      <div className="w-full sm:w-32 shrink-0">
                        <ProgressBar value={c.progress ?? 0} color="teal" showLabel />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Modal open={campaignOpen} onClose={() => setCampaignOpen(false)} title="New Campaign" size="md">
              <div className="space-y-4">
                <Input label="Campaign Name" placeholder="e.g. Summer Sale" value={campaignName} onChange={e => setCampaignName(e.target.value)} />
                <Select label="Type" value={campaignType} onChange={e => setCampaignType(e.target.value)} options={[
                  { value: 'email', label: 'Email' },
                  { value: 'social', label: 'Social Media' },
                  { value: 'portal', label: 'Portal' },
                  { value: 'print', label: 'Print' },
                ]} />
                <Input label="Budget (£)" type="number" placeholder="500" value={campaignBudget} onChange={e => setCampaignBudget(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setCampaignOpen(false)}>Cancel</Button>
                  <Button variant="primary" onClick={() => {
                    createMarketingCampaign({ name: campaignName, type: campaignType, budget: parseFloat(campaignBudget) || 0 })
                      .then(() => { toast.success('Campaign created'); setCampaignOpen(false); qc.invalidateQueries({ queryKey: ['marketing-campaigns'] }); })
                      .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
                  }}>Create</Button>
                </div>
              </div>
            </Modal>
          </div>
        )}

        {/* Syndication tab */}
        {tab === 'syndication' && (
          <div className="section-gap">
            <p className="text-sm text-slate-600">Syndicate your listings across major property portals</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {PORTALS.map(portal => (
                <div key={portal.name} className="card p-5 hover:shadow-md transition-all">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="text-2xl">{portal.icon}</span>
                    <div>
                      <p className={`font-bold text-sm ${portal.color}`}>{portal.name}</p>
                      <p className="text-xs text-slate-500">Property portal</p>
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" className="w-full" leftIcon={<Share2 className="w-3.5 h-3.5" />}
                    onClick={() => {
                      const key = prompt(`Enter ${portal.name} API key:`);
                      if (key) {
                        api.post('/marketing/syndication/connect', { portal: portal.name, apiKey: key })
                          .then(() => toast.success(`${portal.name} connected`))
                          .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || `Failed to connect ${portal.name}`); });
                      }
                    }}>
                    Connect
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Analytics tab */}
        {tab === 'analytics' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Marketing Performance</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-sm text-slate-500 mb-2">Total Impressions</p>
                <div className="text-3xl font-bold text-slate-900">{analytics?.impressions ?? 0}</div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">Unique Viewers</p>
                <div className="text-3xl font-bold text-slate-900">{analytics?.uniqueViewers ?? 0}</div>
              </div>
              <div>
                <p className="text-sm text-slate-500 mb-2">ROI</p>
                <div className="text-3xl font-bold text-teal-600">{analytics?.roi ?? '0%'}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
