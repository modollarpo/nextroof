'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Zap, TrendingUp, Eye, MousePointer, Plus, X, Loader2, Search } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { listBoostedListings, getBoostedListingPrices, createBoost, cancelBoost } from '@/lib/api/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const BOOST_TYPE_INFO: Record<string, { label: string; description: string; color: string }> = {
  featured:  { label: 'Featured',  description: 'Highlighted in search with badge',             color: 'badge-blue'   },
  premium:   { label: 'Premium',   description: 'Top of search + email to saved searchers',     color: 'badge-purple' },
  spotlight: { label: 'Spotlight', description: 'Homepage placement + social cross-post',       color: 'badge-amber'  },
};

export default function BoostedPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [propertySearch, setPropertySearch] = useState('');
  const [selectedProperty, setSelectedProperty] = useState<any>(null);
  const [boostType,  setBoostType]  = useState<'featured'|'premium'|'spotlight'>('featured');
  const [duration,   setDuration]   = useState<'daily'|'weekly'|'monthly'>('weekly');
  const [regionCode, setRegionCode] = useState('GB');

  const { data: boosts, isLoading, error } = useQuery({
    queryKey: ['active-boosts'],
    queryFn:  listBoostedListings,
    staleTime: 30_000,
  });

  const activeBoosts: any[] = Array.isArray(boosts) ? boosts : [];

  const { data: prices } = useQuery({
    queryKey: ['boost-prices', regionCode],
    queryFn:  () => getBoostedListingPrices(regionCode),
    staleTime: 3600_000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['property-search-boost', propertySearch],
    queryFn:  () => api.get(`/properties/search?q=${propertySearch}&limit=5`).then(r => r.data.results ?? []),
    enabled:  propertySearch.length >= 2,
    staleTime: 60_000,
  });

  const boost = useMutation({
    mutationFn: () => createBoost({ propertyId: selectedProperty.id, boostType, duration, regionCode }),
    onSuccess: () => {
      toast.success('Listing boosted!');
      qc.invalidateQueries({ queryKey: ['active-boosts'] });
      setShowModal(false);
      setSelectedProperty(null);
      setPropertySearch('');
    },
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Boost failed'),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => cancelBoost(id),
    onSuccess: () => { toast.success('Boost cancelled'); qc.invalidateQueries({ queryKey: ['active-boosts'] }); },
  });

  if (error) return <DashboardShell title="Boosted Listings" subtitle="Promote your properties for maximum visibility"><div className="page-container max-w-5xl"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-500 mt-1">{(error as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const sym = prices?.currency === 'NGN' ? '₦' : prices?.currency === 'GHS' ? '₵' : prices?.currency === 'ZAR' ? 'R' : prices?.currency === 'AED' ? 'AED ' : '£';
  const selectedPrice = prices?.durations?.find((d: any) => d.key === duration)?.price ?? 0;

  const totalImpressions = activeBoosts.reduce((s, b) => s + (b.impressions ?? 0), 0);
  const totalClicks      = activeBoosts.reduce((s, b) => s + (b.clicks ?? 0), 0);
  const avgCtr           = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : '0.0';

  return (
    <DashboardShell title="Boosted Listings" subtitle="Promote your properties for maximum visibility">
      <div className="page-container max-w-5xl space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Active Boosts',   value: activeBoosts.length,  icon: Zap,          color: 'text-teal-600',   bg: 'bg-teal-50'   },
            { label: 'Total Impressions', value: totalImpressions.toLocaleString(), icon: Eye,  color: 'text-blue-600',  bg: 'bg-blue-50'   },
            { label: 'Total Clicks',    value: totalClicks.toLocaleString(),        icon: MousePointer, color: 'text-purple-600', bg: 'bg-purple-50' },
            { label: 'Avg CTR',         value: `${avgCtr}%`,         icon: TrendingUp,   color: 'text-green-600',  bg: 'bg-green-50'  },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="card p-4 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
                  <Icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-slate-500">{s.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action row */}
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Active Boosts</h2>
          <button onClick={() => setShowModal(true)} className="btn-teal btn-sm gap-2">
            <Plus className="w-4 h-4" /> Boost a Listing
          </button>
        </div>

        {/* Boost cards */}
        {isLoading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <div key={i} className="skeleton h-24 rounded-2xl" />)}</div>
        ) : activeBoosts.length === 0 ? (
          <EmptyState icon={<Zap className="w-8 h-8" />} title="No active boosts"
            description="Boost your listings to appear at the top of search results and reach more buyers and tenants."
            action={{ label: 'Boost a Listing', onClick: () => setShowModal(true) }} />
        ) : (
          <div className="space-y-3">
            {activeBoosts.map(b => {
              const typeInfo = BOOST_TYPE_INFO[b.boostType] ?? BOOST_TYPE_INFO.featured;
              const ctr = b.impressions > 0 ? ((b.clicks / b.impressions) * 100).toFixed(1) : '0.0';
              const daysLeft = Math.ceil((new Date(b.endDate).getTime() - Date.now()) / 86400000);
              return (
                <div key={b.id} className="card p-4">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-semibold text-slate-900 truncate">{b.addressLine1 ?? 'Property'}</p>
                        <span className={`badge ${typeInfo.color}`}>{typeInfo.label}</span>
                        <span className="badge badge-green">Active</span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">{b.city} · {daysLeft} day{daysLeft !== 1 ? 's' : ''} remaining</p>
                      <div className="flex items-center gap-5 flex-wrap">
                        <span className="flex items-center gap-1.5 text-xs text-slate-600">
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                          <strong>{b.impressions?.toLocaleString() ?? 0}</strong> impressions
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-slate-600">
                          <MousePointer className="w-3.5 h-3.5 text-slate-500" />
                          <strong>{b.clicks?.toLocaleString() ?? 0}</strong> clicks
                        </span>
                        <span className="text-xs text-slate-500">CTR: <strong className="text-teal-600">{ctr}%</strong></span>
                      </div>
                    </div>
                    <button onClick={() => cancel.mutate(b.id)} disabled={cancel.isPending}
                      className="btn-ghost btn-sm text-red-500 hover:bg-red-50">Cancel</button>
                  </div>
                  {/* Progress bar for time remaining */}
                  {b.startDate && b.endDate && (
                    <div className="mt-3">
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-teal-400 rounded-full transition-all"
                          style={{ width: `${Math.max(5, Math.min(100, (1 - daysLeft / Math.ceil((new Date(b.endDate).getTime() - new Date(b.startDate).getTime()) / 86400000)) * 100))}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Pricing table */}
        {prices && (
          <div className="card p-5">
            <h3 className="font-bold text-slate-900 mb-4">Boost Pricing — {prices.regionCode}</h3>
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Type</th><th>What you get</th><th>Daily</th><th>Weekly</th><th>Monthly</th></tr></thead>
                <tbody>
                  {prices.boostTypes?.map((bt: any) => (
                    <tr key={bt.type}>
                      <td><span className={`badge ${BOOST_TYPE_INFO[bt.type]?.color ?? 'badge-slate'}`}>{bt.label}</span></td>
                      <td className="text-slate-600 text-sm">{bt.description}</td>
                      <td className="font-semibold">{sym}{prices.daily}</td>
                      <td className="font-semibold">{sym}{prices.weekly}</td>
                      <td className="font-semibold text-teal-700">{sym}{prices.monthly}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Create boost modal */}
        {showModal && (
          <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) { setShowModal(false); setSelectedProperty(null); }}}>
            <div className="modal">
              <div className="modal-drag-handle" />
              <div className="px-5 pb-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg text-slate-900">Boost a Listing</h3>
                  <button onClick={() => setShowModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X className="w-4 h-4" /></button>
                </div>

                {/* Property search */}
                <div>
                  <label className="label">Search your properties</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input className="input w-full pl-9" placeholder="Address or postcode…"
                      value={propertySearch} onChange={e => setPropertySearch(e.target.value)} />
                  </div>
                  {searchResults?.length > 0 && !selectedProperty && (
                    <div className="mt-1 border border-slate-200 rounded-xl overflow-hidden">
                      {searchResults.map((p: any) => (
                        <button key={p.id} onClick={() => { setSelectedProperty(p); setPropertySearch(p.addressLine1); }}
                          className="w-full px-3 py-2.5 text-left hover:bg-slate-50 border-b border-slate-100 last:border-0">
                          <p className="text-sm font-medium text-slate-800">{p.addressLine1}</p>
                          <p className="text-xs text-slate-500">{p.city} · {p.propertyType}</p>
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedProperty && (
                    <div className="mt-2 p-3 bg-teal-50 rounded-xl border border-teal-100 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-teal-800">{selectedProperty.addressLine1}</p>
                        <p className="text-xs text-teal-600">{selectedProperty.city}</p>
                      </div>
                      <button onClick={() => { setSelectedProperty(null); setPropertySearch(''); }} className="p-1 text-teal-400 hover:text-teal-600">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Boost type */}
                <div>
                  <label className="label">Boost type</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['featured','premium','spotlight'] as const).map(t => (
                      <button key={t} onClick={() => setBoostType(t)}
                        className={`p-3 rounded-xl border-2 text-center transition-all ${boostType === t ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-slate-300'}`}>
                        <p className="text-sm font-semibold text-slate-800 capitalize">{t}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{BOOST_TYPE_INFO[t].description.split('+')[0].trim()}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Duration */}
                <div>
                  <label className="label">Duration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['daily','weekly','monthly'] as const).map(d => {
                      const p = prices?.durations?.find((x: any) => x.key === d);
                      return (
                        <button key={d} onClick={() => setDuration(d)}
                          className={`p-3 rounded-xl border-2 text-center transition-all ${duration === d ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <p className="text-sm font-semibold text-slate-800 capitalize">{d}</p>
                          {p && <p className="text-xs font-bold text-teal-700 mt-0.5">{sym}{p.price}</p>}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 flex items-center justify-between">
                  <span className="text-sm text-slate-600">Total charge</span>
                  <span className="text-lg font-bold text-slate-900">{sym}{selectedPrice}</span>
                </div>

                <button onClick={() => boost.mutate()} disabled={!selectedProperty || boost.isPending} className="btn-teal w-full gap-2">
                  {boost.isPending ? <><Loader2 className="w-4 h-4 animate-spin" />Boosting…</> : <><Zap className="w-4 h-4" />Boost Listing</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
