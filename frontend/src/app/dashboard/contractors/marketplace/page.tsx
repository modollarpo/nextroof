'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Hammer, MapPin, Star, Clock,
  Wrench, Zap, Droplets, Flame, Home, BadgeCheck, Send,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, Modal, Spinner } from '@/components/ui/index';
import { getContractorTrades, findContractors, autoDispatchContractors, registerContractor, requestContractorQuotes, getProperties } from '@/lib/api/index';
import { toast } from 'react-hot-toast';

const TRADE_ICONS: Record<string, any> = {
  plumbing: Droplets, electrical: Zap, gas: Flame, roofing: Home,
  heating: Flame, plastering: Wrench, tiling: Wrench, carpentry: Hammer,
  painting: Wrench, flooring: Wrench, drainage: Droplets, pest: Wrench,
  locksmith: Wrench, glazing: Wrench,
};

export default function ContractorsMarketplacePage() {
  const [selectedTrade, setSelectedTrade] = useState('');
  const [postcode, setPostcode] = useState('');
  const [radius, setRadius] = useState(10);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [quoteContractor, setQuoteContractor] = useState<any | null>(null);
  const [quote, setQuote] = useState({ propertyId: '', description: '', priority: 'medium', budget: '' });
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: '', trade: '', postcode: '', serviceAreas: '', specialities: '',
    hourlyRate: '', responseTime: '24h', verified: false, featured: false,
  });

  const register = useMutation({
    mutationFn: (data: any) => registerContractor(data),
    onSuccess: () => {
      toast.success('Contractor registered');
      setShowRegister(false);
      setForm({ name: '', trade: '', postcode: '', serviceAreas: '', specialities: '', hourlyRate: '', responseTime: '24h', verified: false, featured: false });
      search.refetch();
    },
    onError: () => toast.error('Registration failed'),
  });

  const { data: trades, isLoading: tradesLoading } = useQuery({
    queryKey: ['contractor-trades'],
    queryFn: getContractorTrades,
  });

  const search = useQuery({
    queryKey: ['contractors-search', selectedTrade, postcode, verifiedOnly],
    queryFn: () => findContractors({ trade: selectedTrade, postcode, radius, verified: verifiedOnly }),
    enabled: !!selectedTrade,
  });

  const dispatch = useMutation({
    mutationFn: (data: any) => autoDispatchContractors(data),
    onSuccess: () => toast.success('Dispatch request sent'),
    onError: () => toast.error('Dispatch failed'),
  });

  const { data: properties, isLoading: propsLoading } = useQuery({
    queryKey: ['properties'],
    queryFn: () => getProperties({ limit: 100 }),
    staleTime: 60_000,
    enabled: !!quoteContractor,
  });

  const requestQuote = useMutation({
    mutationFn: (data: any) => requestContractorQuotes(data),
    onSuccess: () => {
      toast.success('Quote request sent to contractor');
      setQuoteContractor(null);
      setQuote({ propertyId: '', description: '', priority: 'medium', budget: '' });
      qc.invalidateQueries({ queryKey: ['contractor-quotes'] });
    },
    onError: () => toast.error('Failed to request quote'),
  });

  const quoteReady = quote.propertyId && quote.description.trim().length >= 10;

  const TRADES = [
    { slug: 'plumbing', label: 'Plumbing', color: 'text-blue-600' },
    { slug: 'electrical', label: 'Electrical', color: 'text-yellow-600' },
    { slug: 'gas', label: 'Gas & Heating', color: 'text-red-600' },
    { slug: 'roofing', label: 'Roofing', color: 'text-orange-600' },
    { slug: 'heating', label: 'Heating', color: 'text-red-600' },
    { slug: 'plastering', label: 'Plastering', color: 'text-purple-600' },
    { slug: 'tiling', label: 'Tiling', color: 'text-indigo-600' },
    { slug: 'carpentry', label: 'Carpentry', color: 'text-amber-600' },
    { slug: 'painting', label: 'Painting', color: 'text-pink-600' },
    { slug: 'flooring', label: 'Flooring', color: 'text-teal-600' },
    { slug: 'drainage', label: 'Drainage', color: 'text-cyan-600' },
    { slug: 'pest', label: 'Pest Control', color: 'text-lime-600' },
    { slug: 'locksmith', label: 'Locksmith', color: 'text-slate-600' },
    { slug: 'glazing', label: 'Glazing', color: 'text-blue-400' },
  ];

  return (
    <DashboardShell title="Contractor Marketplace" subtitle="Find verified tradespeople for maintenance and repairs">
      <div className="page-container section-gap">

        <div className="flex justify-end -mt-12 mb-2">
          <Button variant="primary" size="sm" onClick={() => setShowRegister(v => !v)}>
            {showRegister ? 'Close' : 'Register Contractor'}
          </Button>
        </div>

        {/* Registration form */}
        {showRegister && (
          <div className="card p-6">
            <h3 className="font-bold text-slate-900 mb-4">Register a Contractor</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Business name *</label>
                <input className="input" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. London Spark Electrical" />
              </div>
              <div>
                <label className="label">Trade *</label>
                <select className="input" value={form.trade}
                  onChange={e => setForm(f => ({ ...f, trade: e.target.value }))}>
                  <option value="">Select trade…</option>
                  {TRADES.map(t => <option key={t.slug} value={t.slug}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Postcode area</label>
                <input className="input" value={form.postcode}
                  onChange={e => setForm(f => ({ ...f, postcode: e.target.value.toUpperCase() }))} placeholder="e.g. SW1A" />
              </div>
              <div>
                <label className="label">Service areas (comma separated)</label>
                <input className="input" value={form.serviceAreas}
                  onChange={e => setForm(f => ({ ...f, serviceAreas: e.target.value }))} placeholder="SW1A, EC1, W1" />
              </div>
              <div>
                <label className="label">Specialities (comma separated)</label>
                <input className="input" value={form.specialities}
                  onChange={e => setForm(f => ({ ...f, specialities: e.target.value }))} placeholder="Rewires, EV Charger" />
              </div>
              <div>
                <label className="label">Hourly rate (£)</label>
                <input className="input" type="number" value={form.hourlyRate}
                  onChange={e => setForm(f => ({ ...f, hourlyRate: e.target.value }))} placeholder="65" />
              </div>
              <div>
                <label className="label">Response time</label>
                <input className="input" value={form.responseTime}
                  onChange={e => setForm(f => ({ ...f, responseTime: e.target.value }))} placeholder="1h" />
              </div>
            </div>
            <div className="flex items-center gap-6 mt-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.verified}
                  onChange={e => setForm(f => ({ ...f, verified: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500" />
                <span className="text-sm text-slate-700">Verified</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.featured}
                  onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500" />
                <span className="text-sm text-slate-700">Featured</span>
              </label>
            </div>
            <div className="mt-5">
              <Button variant="primary" disabled={!form.name || !form.trade || register.isPending}
                onClick={() => register.mutate({
                  name: form.name,
                  trade: form.trade,
                  postcode: form.postcode || undefined,
                  serviceAreas: form.serviceAreas ? form.serviceAreas.split(',').map(s => s.trim()).filter(Boolean) : undefined,
                  specialities: form.specialities ? form.specialities.split(',').map(s => s.trim()).filter(Boolean) : undefined,
                  hourlyRate: form.hourlyRate ? parseFloat(form.hourlyRate) : undefined,
                  responseTime: form.responseTime,
                  verified: form.verified,
                  featured: form.featured,
                })}>
                {register.isPending ? 'Registering…' : 'Register Contractor'}
              </Button>
            </div>
          </div>
        )}

        {/* Trade selector */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center">
              <Hammer className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Select Trade</h3>
              <p className="text-xs text-slate-500">14 UK-verified trade categories</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {TRADES.map(t => {
              const Icon = TRADE_ICONS[t.slug] || Hammer;
              return (
                <button key={t.slug} onClick={() => setSelectedTrade(t.slug)}
                  className={`p-3 rounded-xl text-center transition-all ${
                    selectedTrade === t.slug
                      ? 'bg-teal-50 border-2 border-teal-500 shadow-sm'
                      : 'bg-slate-50 border-2 border-transparent hover:border-slate-200'
                  }`}>
                  <Icon className={`w-5 h-5 mx-auto ${selectedTrade === t.slug ? 'text-teal-600' : t.color}`} />
                  <p className={`text-xs font-medium mt-1.5 ${selectedTrade === t.slug ? 'text-teal-700' : 'text-slate-700'}`}>
                    {t.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search filters */}
        {selectedTrade && (
          <div className="card p-5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              <div className="sm:col-span-2">
                <label className="label">Postcode Area</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input className="input pl-9" placeholder="e.g. SW1A" value={postcode}
                    onChange={e => setPostcode(e.target.value.toUpperCase())} />
                </div>
              </div>
              <div>
                <label className="label">Radius (miles)</label>
                <select className="input" value={radius} onChange={e => setRadius(parseInt(e.target.value))}>
                  {[5, 10, 25, 50, 100].map(n => <option key={n} value={n}>{n} mi</option>)}
                </select>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={verifiedOnly} onChange={e => setVerifiedOnly(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500" />
                  <span className="text-sm text-slate-700">Verified only</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Contractor results */}
        {search.data?.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">{search.data.length} contractors found</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {search.data.map((c: any) => (
                <div key={c.id} className="card p-5 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{c.name}</p>
                        {c.verified && <BadgeCheck className="w-4 h-4 text-teal-500 shrink-0" />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{c.companyName || c.trade}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span className="text-sm font-medium text-slate-900">{c.rating?.toFixed(1)}</span>
                      <span className="text-xs text-slate-500">({c.reviewCount})</span>
                    </div>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Wrench className="w-3.5 h-3.5" />
                      <span>{c.trade}</span>
                    </div>
                    {c.postcode && (
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{c.postcode}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{c.responseTime || 'Usually responds within 24h'}</span>
                    </div>
                  </div>

                  {/* Certifications */}
                  {c.certifications?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-4">
                      {c.certifications.slice(0, 3).map((cert: string, i: number) => (
                        <Badge key={i} color="blue">{cert}</Badge>
                      ))}
                    </div>
                  )}

                  {/* Rate + actions */}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div>
                      {c.hourlyRate && (
                        <p className="text-sm font-bold text-slate-900">£{c.hourlyRate}/hr</p>
                      )}
                    </div>
                    <Button variant="primary" size="sm" leftIcon={<Send className="w-3.5 h-3.5" />}
                      onClick={() => { setQuoteContractor(c); setQuote(q => ({ ...q, propertyId: '' })); }}>
                      Request Quote
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedTrade && search.data?.length === 0 && !search.isLoading && (
          <EmptyState icon={<Hammer className="w-6 h-6" />} title="No contractors found"
            description="Try a different trade or increase the search radius" />
        )}

        {!selectedTrade && (
          <EmptyState icon={<Hammer className="w-6 h-6" />} title="Select a trade to search"
            description="Browse verified contractors across 14 trade categories in the UK" />
        )}
      </div>

      {/* Quote request modal */}
      <Modal
        open={!!quoteContractor}
        onClose={() => setQuoteContractor(null)}
        title="Request a Quote"
        description={quoteContractor ? `Send a quote request to ${quoteContractor.name}` : ''}
      >
        <div className="space-y-4">
          <div>
            <label className="label">Property *</label>
            {propsLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500 py-2"><Spinner size="sm" /> Loading properties…</div>
            ) : (
              <select className="input" value={quote.propertyId}
                onChange={e => setQuote(q => ({ ...q, propertyId: e.target.value }))}>
                <option value="">Select a property…</option>
                {(properties?.results ?? []).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.addressLine1 || p.name || p.id}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="label">Work description *</label>
            <textarea className="input min-h-[96px]" placeholder="Describe the work needed (min 10 characters)"
              value={quote.description}
              onChange={e => setQuote(q => ({ ...q, description: e.target.value }))} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Priority</label>
              <select className="input" value={quote.priority}
                onChange={e => setQuote(q => ({ ...q, priority: e.target.value }))}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="label">Budget (£)</label>
              <input className="input" type="number" placeholder="Optional" value={quote.budget}
                onChange={e => setQuote(q => ({ ...q, budget: e.target.value }))} />
            </div>
          </div>

          <div className="pt-2">
            <Button variant="primary" className="w-full" disabled={!quoteReady || requestQuote.isPending}
              onClick={() => requestQuote.mutate({
                propertyId: quote.propertyId,
                trade: quoteContractor?.trade || selectedTrade,
                description: quote.description.trim(),
                priority: quote.priority,
                budget: quote.budget ? parseFloat(quote.budget) : undefined,
              })}>
              {requestQuote.isPending ? 'Sending…' : 'Send Quote Request'}
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
