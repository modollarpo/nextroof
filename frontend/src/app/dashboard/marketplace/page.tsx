'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Star, MapPin, Wrench, CheckCircle, Phone, MessageSquare } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState } from '@/components/ui/index';
import { api } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const TRADES = ['All', 'Plumbing', 'Electrical', 'Heating & Gas', 'Structural', 'Painting', 'Flooring', 'Roofing', 'Pest Control', 'Cleaning'];

export default function MarketplacePage() {
  const [trade, setTrade] = useState('All');
  const [q, setQ] = useState('');
  const [radius, setRadius] = useState(10);

  const { data, isLoading } = useQuery({
    queryKey: ['marketplace', trade, q, radius],
    queryFn: () => api.get(`/marketplace/contractors?trade=${trade}&search=${q}&radius=${radius}`).then(r => r.data),
    staleTime: 120_000,
  });
  const contractors: any[] = data?.results ?? [];

  return (
    <DashboardShell title="Contractor Marketplace" subtitle="Find verified tradespeople for your properties">
      <div className="page-container space-y-6">
        {/* Search bar */}
        <div className="flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search contractors by name or service..." className="input w-full pl-9" />
          </div>
          <select value={radius} onChange={e => setRadius(Number(e.target.value))} className="select">
            <option value={5}>Within 5 miles</option>
            <option value={10}>Within 10 miles</option>
            <option value={25}>Within 25 miles</option>
            <option value={50}>Within 50 miles</option>
          </select>
        </div>

        {/* Trade filter */}
        <div className="flex gap-2 flex-wrap">
          {TRADES.map(t => (
            <button key={t} onClick={() => setTrade(t)} className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${trade === t ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'}`}>
              {t}
            </button>
          ))}
        </div>

        {/* Contractor grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="skeleton h-52 rounded-2xl" />)}
          </div>
        ) : contractors.length === 0 ? (
          <EmptyState icon={<Wrench className="w-8 h-8" />} title="No contractors found" description="Try adjusting your trade filter or increasing your search radius." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {contractors.map((c: any) => (
              <div key={c.id} className="card p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                    {c.companyName?.[0] ?? c.name?.[0] ?? 'C'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-900 truncate">{c.companyName ?? c.name}</h3>
                    <div className="flex items-center gap-1 mt-0.5">
                      {c.rating != null ? (
                        <>
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`w-3 h-3 ${i < Math.floor(c.rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
                          ))}
                          <span className="text-xs text-slate-500 ml-1">{Number(c.rating).toFixed(1)} ({c.reviewCount ?? 0})</span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400 font-medium">New contractor</span>
                      )}
                    </div>
                  </div>
                  {c.verified && <CheckCircle className="w-5 h-5 text-teal-500 flex-shrink-0" />}
                </div>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {(c.trades ?? [trade !== 'All' ? trade : 'General Maintenance']).slice(0, 3).map((tr: string) => (
                    <Badge key={tr} color="slate">{tr}</Badge>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{c.distance ? `${c.distance} miles away` : 'Distance unknown'}</span>
                  {c.available && <><span>·</span><span className="text-green-600 font-medium">Available now</span></>}
                </div>

                <div className="flex gap-2">
                  <button className="btn-teal btn-sm flex-1 gap-1.5" onClick={() => { api.post('/marketplace/quote-requests', { contractorId: c.id }).then(() => toast.success('Quote requested')).catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); }); }}><MessageSquare className="w-3.5 h-3.5" />Request Quote</button>
                  <button className="btn-secondary btn-sm gap-1.5" onClick={() => { if (c.phone) window.open(`tel:${c.phone}`); else toast.error('No phone number available'); }}><Phone className="w-3.5 h-3.5" />Call</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
