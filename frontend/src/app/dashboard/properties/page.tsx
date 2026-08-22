'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Grid3X3, List, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { DashboardPropertyRow } from '@/components/property/DashboardPropertyRow';
import { DashboardPropertyGridCard } from '@/components/property/DashboardPropertyGridCard';
import { Pagination, EmptyState, PageHeader, QueryBoundary, Spinner } from '@/components/ui/index';
import { getProperties } from '@/lib/api/index';

export default function PropertiesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>('list');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('q');
      if (q) { setSearch(q); setPage(1); }
    }
  }, []);

  const query = useQuery({
    queryKey: ['agency-properties', page, search],
    queryFn: () => getProperties({ page, limit: 20, ...(search ? { keywords: search } : {}) }),
  });

  const data = query.data as any;
  const results: any[] = data?.results ?? [];
  const total: number = data?.total ?? 0;

  return (
    <DashboardShell title="Properties">
      <div className="px-4 lg:px-6 py-6 max-w-[1400px] mx-auto space-y-5">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Properties</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {query.isLoading ? 'Loading…' : `${total} ${total === 1 ? 'property' : 'properties'}`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                className="pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 w-56 transition-colors"
                placeholder="Search address or postcode…"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>

            {/* View toggle */}
            <div className="flex bg-slate-100 rounded-lg p-0.5">
              <button
                onClick={() => setView('list')}
                className={`p-2 rounded-md transition-all ${view === 'list' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                title="List view"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setView('grid')}
                className={`p-2 rounded-md transition-all ${view === 'grid' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}
                title="Grid view"
              >
                <Grid3X3 className="w-4 h-4" />
              </button>
            </div>

            {/* Add property */}
            <Link
              href="/dashboard/properties/new"
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500 text-white text-sm font-medium hover:bg-teal-600 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Property</span>
            </Link>
          </div>
        </div>

        {/* Content */}
        {query.isLoading ? (
          <div className="flex justify-center py-20">
            <Spinner size="lg" />
          </div>
        ) : results.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
              <Plus className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 mb-1">No properties yet</h3>
            <p className="text-sm text-slate-500 mb-5 max-w-sm mx-auto">
              Add your first property listing to get started
            </p>
            <Link
              href="/dashboard/properties/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 text-white text-sm font-medium hover:bg-teal-600 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Property
            </Link>
          </div>
        ) : view === 'list' ? (
          /* ── LIST VIEW ─────────────────────────────────────── */
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Table header */}
            <div className="hidden lg:flex items-center gap-4 px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <div className="w-20 shrink-0">Photo</div>
              <div className="flex-1">Property</div>
              <div className="hidden sm:flex items-center gap-3 w-48">Specs</div>
              <div className="w-28 text-right shrink-0">Price</div>
              <div className="hidden lg:block w-32 shrink-0">Agent</div>
              <div className="hidden md:block w-24 text-right shrink-0">Date</div>
              <div className="w-10 shrink-0" />
            </div>

            {/* Rows */}
            {results.map((p: any) => (
              <DashboardPropertyRow key={p.id} property={p} />
            ))}
          </div>
        ) : (
          /* ── GRID VIEW ─────────────────────────────────────── */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {results.map((p: any) => (
              <DashboardPropertyGridCard key={p.id} property={p} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {total > 20 && (
          <div className="flex justify-center pt-2">
            <Pagination page={page} total={total} limit={20} onPageChange={setPage} />
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
