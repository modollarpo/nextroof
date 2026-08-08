'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, TrendingUp, Calendar, CheckCircle2, Clock, AlertCircle, Loader2 } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, Tabs, EmptyState, Spinner, Modal, Input, Select, StatCard, type BadgeColor } from '@/components/ui/index';
import { getRentReviews, getRentReviewStats, createRentReview } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const STATUS_COLOR: Record<string, BadgeColor> = {
  scheduled: 'blue',
  in_progress: 'amber',
  proposed: 'purple',
  agreed: 'green',
  disputed: 'red',
  completed: 'green',
};

export default function RentReviewsPage() {
  const [tab, setTab] = useState<'reviews' | 'overview'>('reviews');
  const [filter, setFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ tenancyId: '', currentRent: '', reviewType: 'periodic' });
  const qc = useQueryClient();

  const { data: stats } = useQuery({
    queryKey: ['rent-review-stats'],
    queryFn: getRentReviewStats,
    staleTime: 60_000,
  });

  const { data: listData, isLoading } = useQuery({
    queryKey: ['rent-reviews', filter],
    queryFn: () => getRentReviews({ status: filter, limit: 50 }),
    staleTime: 30_000,
  });

  const create = useMutation({
    mutationFn: () => createRentReview({
      tenancyId: form.tenancyId,
      currentRent: form.currentRent ? parseFloat(form.currentRent) : undefined,
      reviewType: form.reviewType,
    }),
    onSuccess: () => {
      toast.success('Rent review initiated');
      setCreateOpen(false);
      setForm({ tenancyId: '', currentRent: '', reviewType: 'periodic' });
      qc.invalidateQueries({ queryKey: ['rent-reviews'] });
      qc.invalidateQueries({ queryKey: ['rent-review-stats'] });
    },
    onError: () => toast.error('Failed to initiate rent review'),
  });

  const reviews = listData?.reviews ?? [];

  return (
    <DashboardShell title="Rent Reviews" subtitle="Track Section 13 rent reviews and tenant negotiations">
      <div className="page-container section-gap">
        <div className="stat-grid">
          <StatCard label="Total Reviews" value={stats?.total ?? 0} icon={<Calendar className="w-4 h-4" />} />
          <StatCard label="Scheduled" value={stats?.scheduled ?? 0} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="In Progress" value={stats?.inProgress ?? 0} icon={<AlertCircle className="w-4 h-4" />} />
          <StatCard label="Completed" value={stats?.completed ?? 0} icon={<CheckCircle2 className="w-4 h-4" />} />
          <StatCard label="Avg. Increase" value={stats?.averageIncrease != null ? `${stats.averageIncrease}%` : '—'} icon={<TrendingUp className="w-4 h-4" />} />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Tabs
            tabs={[
              { key: 'reviews', label: 'Reviews', count: reviews.length },
              { key: 'overview', label: 'Overview' },
            ]}
            active={tab}
            onChange={(k) => setTab(k as any)}
          />
          <Button variant="primary" size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCreateOpen(true)}>
            New Review
          </Button>
        </div>

        {tab === 'reviews' && (
          <>
            <div className="flex gap-2 flex-wrap">
              {['all', 'scheduled', 'in_progress', 'proposed', 'agreed', 'disputed', 'completed'].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium capitalize transition-colors ${
                    filter === f ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}>
                  {f.replace('_', ' ')}
                </button>
              ))}
            </div>

            {isLoading ? (
              <div className="flex justify-center py-12"><Spinner size="lg" /></div>
            ) : reviews.length === 0 ? (
              <EmptyState icon={<TrendingUp className="w-6 h-6" />} title="No rent reviews" description="Initiate a rent review to track Section 13 increases and tenant responses" />
            ) : (
              <div className="space-y-3">
                {reviews.map((r: any) => (
                  <div key={r.id} className="card p-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm">{r.tenancyId}</p>
                          <Badge color={STATUS_COLOR[r.status] ?? 'slate'}>{r.status.replace('_', ' ')}</Badge>
                          <Badge color="slate">{r.reviewType?.replace('_', ' ')}</Badge>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Current rent: £{Number(r.currentRent ?? 0).toLocaleString()}
                          {r.proposedRent != null ? ` → Proposed: £${Number(r.proposedRent).toLocaleString()}` : ''}
                          {r.proposedIncreasePct != null ? ` (${r.proposedIncreasePct}%)` : ''}
                        </p>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                        {r.effectiveDate && <span>Effective: {new Date(r.effectiveDate).toLocaleDateString()}</span>}
                        <span>Created: {new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'overview' && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-2">Rent Review Overview</h3>
            <p className="text-sm text-slate-500">
              Rent reviews run on a periodic cycle or in response to market movement. Under the Renters&apos; Rights Act 2024,
              rent can only increase once per year via a Section 13 notice with two months&apos; notice.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6">
              <div><p className="stat-value">{stats?.upcoming ?? 0}</p><p className="stat-label">Upcoming (scheduled)</p></div>
              <div><p className="stat-value">{stats?.averageIncrease != null ? `${stats.averageIncrease}%` : '—'}</p><p className="stat-label">Average proposed increase</p></div>
              <div><p className="stat-value">{stats?.completed ?? 0}</p><p className="stat-label">Completed reviews</p></div>
            </div>
          </div>
        )}

        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Initiate Rent Review" size="md">
          <div className="space-y-4">
            <Input label="Tenancy ID" placeholder="UUID" value={form.tenancyId} onChange={e => setForm(f => ({ ...f, tenancyId: e.target.value }))} />
            <Input label="Current Rent (£/month)" type="number" value={form.currentRent} onChange={e => setForm(f => ({ ...f, currentRent: e.target.value }))} />
            <Select label="Review Type" value={form.reviewType} onChange={e => setForm(f => ({ ...f, reviewType: e.target.value }))} options={[
              { value: 'periodic', label: 'Periodic' },
              { value: 'market', label: 'Market' },
              { value: 'tenant_initiated', label: 'Tenant initiated' },
              { value: 'landlord_initiated', label: 'Landlord initiated' },
            ]} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button variant="primary" loading={create.isPending}
                disabled={!form.tenancyId.trim()}
                onClick={() => create.mutate()}>
                {create.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Initiate Review'}
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    </DashboardShell>
  );
}
