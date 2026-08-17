'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search, Home, Calculator,
  Clock, MapPin, Heart,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, EmptyState, Input, Button, StatCard, Spinner } from '@/components/ui/index';
import { searchProperties, calculateMortgageAffordability, getMortgageProducts, getViewings, getOffers } from '@/lib/api/index';
import { formatCurrency, getUserCurrency, CURRENCY_SYMBOLS, DEFAULT_CURRENCY } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';
import Link from 'next/link';

export default function BuyerPage() {
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);
  const [tab, setTab] = useState<'search'|'mortgage'|'activity'>('search');
  const [q, setQ] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minBeds, setMinBeds] = useState('');
  const [mortForm, setMortForm] = useState({ income: '65000', deposit: '50000', propValue: '300000', term: '25' });
  const [mortResult, setMortResult] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [mortLoading, setMortLoading] = useState(false);

  const { data: searchData, isLoading: searchLoading, error: searchError } = useQuery({
    queryKey: ['buyer-search', q, minBeds, maxPrice],
    queryFn: () => searchProperties({ keywords: q, listingType: 'buy', minBeds: minBeds ? parseInt(minBeds) : undefined, maxPrice: maxPrice ? parseInt(maxPrice) : undefined, limit: 20, regionCode: user?.regionCode, currency: userCurrency }),
    enabled: q.length >= 2,
    staleTime: 60_000,
  });

  const { data: viewings } = useQuery({
    queryKey: ['buyer-viewings'],
    queryFn: () => getViewings({ status: 'scheduled', limit: 5 }),
    staleTime: 60_000,
    enabled: tab === 'activity',
  });

  const { data: offers } = useQuery({
    queryKey: ['buyer-offers'],
    queryFn: () => getOffers({}),
    staleTime: 60_000,
    enabled: tab === 'activity',
  });

  const results: any[] = searchData?.results ?? [];

  if (searchError) return <DashboardShell title="Buyer" subtitle="Search properties, check affordability, track activity"><div className="page-container"><div className="p-20 text-center"><p className="text-red-500 font-medium">Failed to load data</p><p className="text-sm text-slate-400 mt-1">{(searchError as any)?.message || 'Please try again'}</p></div></div></DashboardShell>;

  const calcAffordability = async () => {
    setMortLoading(true);
    try {
      const [afford, prods] = await Promise.all([
        calculateMortgageAffordability({
          annualIncome: parseFloat(mortForm.income),
          depositAmount: parseFloat(mortForm.deposit),
          propertyValue: parseFloat(mortForm.propValue),
          termYears: parseInt(mortForm.term),
        }),
        getMortgageProducts(
          parseFloat(mortForm.propValue),
          parseFloat(mortForm.deposit),
          parseInt(mortForm.term),
        ),
      ]);
      setMortResult(afford);
      setProducts(Array.isArray(prods) ? prods.slice(0, 5) : []);
    } catch {} finally { setMortLoading(false); }
  };

  if (user?.role !== 'buyer') return <DashboardShell><div className="p-20 text-center text-slate-400">Access denied</div></DashboardShell>;

  return (
    <DashboardShell title="Buyer" subtitle="Search properties, check affordability, track activity">
      <div className="page-container space-y-6">
        <div className="tabs">
          {(['search', 'mortgage', 'activity'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={t === tab ? 'tab-scroll-active' : 'tab-scroll'}>
              {t === 'search' ? 'Property Search' : t === 'mortgage' ? 'Mortgage' : 'My Activity'}
            </button>
          ))}
        </div>

        {tab === 'search' && (
          <div>
            <div className="flex gap-3 mb-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input className="input pl-9" placeholder="Search by city, postcode, address..." value={q} onChange={e => setQ(e.target.value)} />
              </div>
              <input className="input w-32" placeholder="Max price" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} />
              <input className="input w-24" placeholder="Beds" value={minBeds} onChange={e => setMinBeds(e.target.value)} />
            </div>

            {searchLoading ? <Spinner /> : results.length === 0 ? (
              q.length < 2
                ? <EmptyState icon={<Search className="w-8 h-8" />} title="Search properties" description="Enter a location to find properties for sale in your area." />
                : <EmptyState icon={<Home className="w-8 h-8" />} title="No results" description="Try adjusting your search filters." />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.map((p: any) => (
                  <Link key={p.id} href={`/dashboard/properties/${p.id}`}>
                    <div className="card p-4 cursor-pointer hover:shadow-md transition-all">
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-lg font-bold text-slate-900">
                          {formatCurrency(p.price || p.askingPrice || 0, p.currency || DEFAULT_CURRENCY)}
                        </span>
                        <Badge color="green">For Sale</Badge>
                      </div>
                      <p className="text-sm font-medium text-slate-700 truncate">{p.addressLine1}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                        <MapPin className="w-3 h-3" /> {p.city} · {p.bedrooms ?? 0} bed · {p.propertyType}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'mortgage' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Calculator className="w-4 h-4" /> Affordability Check
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <Input label={`Annual income (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`} type="number" value={mortForm.income} onChange={e => setMortForm(f => ({...f, income: e.target.value}))} />
                <Input label={`Deposit (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`} type="number" value={mortForm.deposit} onChange={e => setMortForm(f => ({...f, deposit: e.target.value}))} />
                <Input label={`Property value (${CURRENCY_SYMBOLS[userCurrency] ?? '\u00A3'})`} type="number" value={mortForm.propValue} onChange={e => setMortForm(f => ({...f, propValue: e.target.value}))} />
                <Input label="Term (years)" type="number" value={mortForm.term} onChange={e => setMortForm(f => ({...f, term: e.target.value}))} />
              </div>
              <Button variant="primary" className="mt-4 w-full" onClick={calcAffordability} loading={mortLoading}>
                Check Affordability
              </Button>
            </div>

            <div className="space-y-4">
              {mortResult && (
                <div className="card p-5">
                  <div className={`px-3 py-2 rounded-lg mb-4 text-center font-bold text-sm ${mortResult.isAffordable ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                    {mortResult.verdict}
                  </div>
                  {[
                     { label: 'Max loan (4.5x income)', value: formatCurrency(mortResult.maxLoan4_5x ?? 0, userCurrency) },
                     { label: 'Loan needed', value: formatCurrency(mortResult.loanNeeded ?? 0, userCurrency) },
                     { label: 'Monthly stress payment', value: formatCurrency(mortResult.monthlyStressPayment ?? 0, userCurrency) },
                    { label: 'LTV', value: `${mortResult.ltv ?? 0}%` },
                  ].map(r => (
                    <div key={r.label} className="flex justify-between py-2 border-b border-slate-100 last:border-0">
                      <span className="text-sm text-slate-500">{r.label}</span>
                      <span className="text-sm font-semibold text-slate-900">{r.value}</span>
                    </div>
                  ))}
                </div>
              )}

              {products.length > 0 && (
                <div className="card p-5">
                  <h3 className="font-semibold text-slate-900 mb-3">Best Mortgage Products</h3>
                  {products.map((p: any) => (
                    <div key={p.lenderId} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{p.lenderName}</p>
                        <p className="text-xs text-slate-500">{p.productName} · {p.rate}% APR</p>
                      </div>
                       <span className="text-sm font-bold text-teal-600">{formatCurrency(p.monthlyPayment ?? 0, userCurrency)}/mo</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'activity' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Upcoming Viewings
              </h3>
              {!viewings?.length ? (
                <p className="text-sm text-slate-400 py-4 text-center">No upcoming viewings</p>
              ) : (
                <div className="space-y-2">
                  {viewings.map((v: any) => (
                    <div key={v.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{v.property?.addressLine1 ?? 'Property'}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(v.scheduledAt).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <Badge color={v.status === 'confirmed' ? 'green' : 'blue'}>{v.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-5">
              <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                <Heart className="w-4 h-4" /> My Offers
              </h3>
              {!offers?.results?.length ? (
                <p className="text-sm text-slate-400 py-4 text-center">No offers made yet</p>
              ) : (
                <div className="space-y-2">
                  {offers.results.map((o: any) => (
                    <div key={o.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{o.property?.addressLine1 ?? 'Property'}</p>
                         <p className="text-xs text-slate-500">{o.amount ? formatCurrency(Number(o.amount), userCurrency) : '—'}</p>
                      </div>
                      <Badge color={o.status === 'accepted' ? 'green' : o.status === 'rejected' ? 'red' : 'amber'}>
                        {o.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
