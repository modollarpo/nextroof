'use client';

import { useState, useCallback, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Grid3X3, Map, SlidersHorizontal, X, Search } from 'lucide-react';
import { searchProperties } from '@/lib/api/index';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertySearchBar } from '@/components/search/SearchBar';
import { FilterPanel } from '@/components/search/FilterPanel';
import { Pagination, EmptyState, Spinner } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

const SORT_OPTIONS = [
  { value: 'relevance',  label: 'Most relevant' },
  { value: 'price_asc',  label: 'Price: Low to high' },
  { value: 'price_desc', label: 'Price: High to low' },
  { value: 'newest',     label: 'Newest first' },
];

function SkeletonCard() {
  return (
    <div className="card overflow-hidden animate-pulse">
      <div className="skeleton aspect-video rounded-none" />
      <div className="p-4 space-y-2.5">
        <div className="skeleton h-5 w-3/4 rounded" />
        <div className="skeleton h-4 w-1/2 rounded" />
        <div className="skeleton h-4 w-1/3 rounded" />
      </div>
    </div>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1.5 bg-[rgb(var(--nr-navy)/0.07)] text-[rgb(var(--nr-navy))] text-xs font-semibold rounded-full">
      {label}
      <button onClick={onRemove} aria-label={`Remove ${label}`}
        className="w-4 h-4 rounded-full hover:bg-[rgb(var(--nr-navy)/0.15)] flex items-center justify-center">
        <X className="w-2.5 h-2.5" />
      </button>
    </span>
  );
}

interface SF {
  location?: string;
  listingType?: string;
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  propertyTypes?: string[];
  features?: string[];
  region?: string;
  sortBy: string;
  page: number;
}

function countFilters(f: SF) {
  let n = 0;
  if (f.listingType) n++;
  if (f.minPrice)    n++;
  if (f.maxPrice)    n++;
  if (f.minBeds)     n++;
  if (f.region)      n++;
  n += (f.propertyTypes?.length ?? 0) + (f.features?.length ?? 0);
  return n;
}

function SearchPageInner() {
  const sp = useSearchParams();
  const router = useRouter();
  const loc = sp.get('location') ?? '';

  useSeo({
    title: loc ? `Properties for Sale and Rent in ${loc}` : 'Search Properties',
    description: loc
      ? `Browse ${loc} properties for sale and rent on NextRoof. Find houses, flats and apartments across the UK, Nigeria, Ghana, Kenya, South Africa and UAE.`
      : 'Search thousands of properties for sale and rent across the UK, Nigeria, Ghana, Kenya, South Africa and UAE on NextRoof.',
    path: `/search${loc ? `?location=${encodeURIComponent(loc)}` : ''}`,
    focusKeyphrase: loc ? `properties in ${loc}` : 'search properties',
    keywords: ['search properties', 'property listings', 'houses for sale', 'properties to rent', loc].filter(Boolean) as string[],
  });

  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locInput, setLocInput] = useState(loc);

  const [filters, setFilters] = useState<SF>({
    location:       sp.get('location') ?? '',
    listingType:    sp.get('listingType') ?? '',
    minPrice:       sp.get('minPrice') ? Number(sp.get('minPrice')) : undefined,
    maxPrice:       sp.get('maxPrice') ? Number(sp.get('maxPrice')) : undefined,
    minBeds:        sp.get('minBeds')  ? Number(sp.get('minBeds'))  : undefined,
    propertyTypes:  sp.getAll('propertyType'),
    features:       sp.getAll('feature'),
    region:         sp.get('region') ?? '',
    sortBy: sp.get('sortBy') ?? 'relevance',
    page:   Number(sp.get('page') ?? 1),
  });

  const upd = useCallback((u: Partial<SF>) => setFilters(p => ({ ...p, ...u, page: 1 })), []);
  const reset = () => setFilters(f => ({ location: f.location, sortBy: 'relevance', page: 1 }));

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.location)    params.set('location', filters.location);
    if (filters.listingType) params.set('listingType', filters.listingType);
    if (filters.minPrice != null) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice != null) params.set('maxPrice', String(filters.maxPrice));
    if (filters.minBeds != null)  params.set('minBeds', String(filters.minBeds));
    if (filters.region)      params.set('region', filters.region);
    if (filters.sortBy !== 'relevance') params.set('sortBy', filters.sortBy);
    if (filters.page > 1)    params.set('page', String(filters.page));
    filters.propertyTypes?.forEach(t => params.append('propertyType', t));
    filters.features?.forEach(f => params.append('feature', f));
    router.replace(`/search?${params}`, { scroll: false });
  }, [filters, router]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['search', filters],
    queryFn: () => searchProperties({
      postcode: filters.location,
      listingType: filters.listingType || undefined,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      minBeds: filters.minBeds,
      propertyTypes: filters.propertyTypes,
      features: filters.features,
      sortBy: filters.sortBy,
      page: filters.page,
      limit: 12,
    }),
    staleTime: 30_000,
    placeholderData: (prev: any) => prev,
  });

  const results = (data as any)?.results ?? [];
  const total   = (data as any)?.total ?? 0;
  const active  = countFilters(filters);

  return (
    <div className="min-h-screen bg-[rgb(var(--surface-subtle))]">
      {/* Sticky header */}
      <div className="sticky top-16 sm:top-20 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3">
          <div className="flex-1">
            <PropertySearchBar
              value={locInput}
              onChange={setLocInput}
              onSuggestionSelect={s => { setLocInput(s.label); upd({ location: s.label }); }}
              size="md"
              placeholder="Area, city or postcode…"
            />
          </div>
          <select value={filters.sortBy} onChange={e => upd({ sortBy: e.target.value })}
            className="hidden sm:block select text-sm min-w-[160px]">
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="flex border border-slate-200 rounded-xl overflow-hidden">
            {(['grid','map'] as const).map(m => (
              <button key={m} onClick={() => setViewMode(m)} aria-pressed={viewMode === m}
                className={`p-2.5 transition-colors ${viewMode === m ? 'bg-[rgb(var(--nr-navy))] text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
                {m === 'grid' ? <Grid3X3 className="w-4 h-4" /> : <Map className="w-4 h-4" />}
              </button>
            ))}
          </div>
          <button onClick={() => setDrawerOpen(true)} className="lg:hidden btn btn-secondary btn-sm gap-1.5">
            <SlidersHorizontal className="w-4 h-4" />
            {active > 0 && <span className="w-4 h-4 rounded-full bg-[rgb(var(--nr-teal))] text-white text-[10px] font-bold flex items-center justify-center">{active}</span>}
          </button>
        </div>

        {active > 0 && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex flex-wrap gap-1.5">
            {filters.listingType && <Chip label={filters.listingType === 'sale' ? 'For Sale' : 'For Rent'} onRemove={() => upd({ listingType: '' })} />}
            {filters.minBeds     && <Chip label={`${filters.minBeds}+ beds`}       onRemove={() => upd({ minBeds: undefined })} />}
            {filters.maxPrice    && <Chip label={`Max £${filters.maxPrice.toLocaleString()}`} onRemove={() => upd({ maxPrice: undefined })} />}
            {filters.region      && <Chip label={filters.region}                   onRemove={() => upd({ region: '' })} />}
            {filters.propertyTypes?.map(t => <Chip key={t} label={t} onRemove={() => upd({ propertyTypes: filters.propertyTypes!.filter(x => x !== t) })} />)}
            {filters.features?.map(f => <Chip key={f} label={f} onRemove={() => upd({ features: filters.features!.filter(x => x !== f) })} />)}
            <button onClick={reset} className="text-xs text-slate-400 hover:text-red-500 transition-colors">Clear all</button>
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex gap-6">
        <aside className="hidden lg:block w-64 flex-shrink-0">
          <div className="sticky top-[160px]">
            <FilterPanel filters={filters} onChange={upd} onReset={reset} activeCount={active} />
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-slate-600">
              {isLoading
                ? <span className="flex items-center gap-2"><Spinner size="sm" /> Searching…</span>
                : <><span className="font-semibold text-slate-900">{total.toLocaleString()}</span> properties{isFetching && !isLoading && <span className="text-slate-400 ml-1">(updating…)</span>}</>
              }
            </p>
            <select value={filters.sortBy} onChange={e => upd({ sortBy: e.target.value })}
              className="sm:hidden text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-600">
              {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          {viewMode === 'map' ? (
            <div className="w-full h-[600px] rounded-2xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center">
              <Map className="w-12 h-12 text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-500">Map view</p>
              <p className="text-xs text-slate-400 mt-1">Set NEXT_PUBLIC_MAPS_API_KEY to enable</p>
              {results.length > 0 && <p className="text-xs text-[rgb(var(--nr-teal))] mt-2">{results.length} results available</p>}
            </div>
          ) : (
            <>
              <div className={`grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 ${isFetching && !isLoading ? 'opacity-70' : ''}`}>
                {isLoading
                  ? Array.from({ length: 12 }).map((_, i) => <SkeletonCard key={i} />)
                  : results.length === 0
                  ? <div className="col-span-full"><EmptyState icon={<Search className="w-7 h-7" />} title="No properties found" description="Try broadening your search or removing filters" action={{ label: 'Clear filters', onClick: reset }} /></div>
                  : results.map((p: any) => <PropertyCard key={p.id} property={p} />)
                }
              </div>
              {total > 12 && !isLoading && (
                <Pagination page={filters.page} total={total} limit={12}
                  onPageChange={page => { upd({ page }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile filter drawer */}
      {drawerOpen && (
        <>
          <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setDrawerOpen(false)} />
          <div className="fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-3xl shadow-2xl max-h-[90dvh] overflow-y-auto lg:hidden">
            <div className="modal-drag-handle" />
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
              <h3 className="text-sm font-semibold">Filters</h3>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4">
              <FilterPanel filters={filters} onChange={u => { upd(u); setDrawerOpen(false); }} onReset={() => { reset(); setDrawerOpen(false); }} activeCount={active} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>}>
      <SearchPageInner />
    </Suspense>
  );
}
