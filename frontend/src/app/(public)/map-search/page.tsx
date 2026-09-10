'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { searchProperties } from '@/lib/api';

const MapPolygonSearch = dynamic(() => import('@/components/map/MapPolygonSearch'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm text-slate-400">Loading map…</div>,
});
import type { Property, PropertyFilters } from '@/types/property';
import { formatCurrency } from '@/lib/currency';

const DEFAULT_FILTERS: PropertyFilters = {
  limit: 200,
  page: 1,
};

export default function MapSearchPage() {
  const [filters, setFilters] = useState<PropertyFilters>(DEFAULT_FILTERS);
  const [polygon, setPolygon] = useState<[number, number][] | null>(null);
  const [results, setResults] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const reqId = useRef(0);

  const runSearch = useCallback(async (f: PropertyFilters, poly: [number, number][] | null) => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const res = await searchProperties({ ...f, polygon: poly ?? undefined, limit: 200 });
      if (id !== reqId.current) return;
      setResults(res.results || []);
      setTotal(res.total || 0);
    } catch (err) {
      if (id !== reqId.current) return;
      setResults([]);
      setTotal(0);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => runSearch(filters, polygon), 250);
    return () => clearTimeout(t);
  }, [filters, polygon, runSearch]);

  const update = (patch: Partial<PropertyFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const num = (v: string) => (v === '' ? undefined : Number(v));

  return (
    <div className="flex h-[calc(100vh-4rem)] sm:h-[calc(100vh-5rem)] flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b bg-white px-4 py-3">
        <Link href="/" className="text-lg font-bold text-teal-700">NextRoof</Link>
        <span className="text-slate-400">/</span>
        <h1 className="text-sm font-semibold text-slate-700">Map search</h1>
        <span className="ml-auto text-sm text-slate-500">
          {loading ? 'Searching…' : `${total} propert${total === 1 ? 'y' : 'ies'}`}
        </span>
        <Link href="/search" className="text-sm font-medium text-teal-600 hover:underline">
          List view →
        </Link>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Filters + results */}
        <aside className="flex w-full max-w-sm flex-col border-r bg-slate-50">
          <div className="grid grid-cols-2 gap-3 p-4">
            <label className="col-span-2 text-xs font-medium text-slate-600">
              Postcode / area
              <input
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                placeholder="e.g. SW1A"
                value={filters.postcode ?? ''}
                onChange={(e) => update({ postcode: e.target.value || undefined })}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Type
              <select
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                value={filters.listingType ?? ''}
                onChange={(e) => update({ listingType: e.target.value || undefined })}
              >
                <option value="">All types</option>
                <option value="sale">For sale</option>
                <option value="rent">To rent</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Sort
              <select
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                value={filters.sortBy ?? 'relevance'}
                onChange={(e) => update({ sortBy: e.target.value })}
              >
                <option value="relevance">Relevance</option>
                <option value="price_asc">Price ↑</option>
                <option value="price_desc">Price ↓</option>
                <option value="newest">Newest</option>
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Min beds
              <select
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                value={filters.minBeds ?? ''}
                onChange={(e) => update({ minBeds: num(e.target.value) })}
              >
                {['', '1', '2', '3', '4', '5'].map((b) => (
                  <option key={b} value={b}>{b === '' ? 'Any' : b}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Max beds
              <select
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                value={filters.maxBeds ?? ''}
                onChange={(e) => update({ maxBeds: num(e.target.value) })}
              >
                {['', '2', '3', '4', '5', '10'].map((b) => (
                  <option key={b} value={b}>{b === '' ? 'Any' : b}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600">
              Min price
              <input
                type="number"
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                placeholder="0"
                value={filters.minPrice ?? ''}
                onChange={(e) => update({ minPrice: num(e.target.value) })}
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Max price
              <input
                type="number"
                className="mt-1 w-full rounded-md border px-2 py-2 text-sm"
                placeholder="Any"
                value={filters.maxPrice ?? ''}
                onChange={(e) => update({ maxPrice: num(e.target.value) })}
              />
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {results.length === 0 && !loading && (
              <p className="py-8 text-center text-sm text-slate-400">
                No properties. Try a wider area or draw a search region on the map.
              </p>
            )}
            <ul className="space-y-2">
              {results.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/properties/${p.id}`}
                    onMouseEnter={() => setActiveId(p.id)}
                    className="block rounded-lg border bg-white p-3 hover:border-teal-400 hover:shadow"
                  >
                    <div className="flex items-center justify-between">
                      <span className="truncate font-medium text-slate-800">
                        {p.title || p.addressLine1}
                      </span>
                      <span className="ml-2 shrink-0 text-sm font-semibold text-teal-700">
                        {formatCurrency(p.price, p.currency)}
                        {p.listingType === 'rent' && <span className="text-xs font-normal">/mo</span>}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {[p.bedrooms ? `${p.bedrooms} bed` : null, p.city, p.postcode]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Map */}
        <main className="min-w-0 flex-1">
          <MapPolygonSearch
            results={results}
            polygon={polygon}
            onPolygonChange={setPolygon}
            activeId={activeId}
          />
        </main>
      </div>
    </div>
  );
}
