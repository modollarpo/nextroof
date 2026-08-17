'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Grid, List } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { PropertyCard } from '@/components/property/PropertyCard';
import { Pagination, EmptyState, PageHeader, QueryBoundary, CardSkeleton } from '@/components/ui/index';
import { getProperties } from '@/lib/api/index';

export default function PropertiesPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('q');
      if (q) { setSearch(q); setPage(1); }
    }
  }, []);

  const query = useQuery({
    queryKey: ['agency-properties', page, search],
    queryFn: () => getProperties({ page, limit: 12, ...(search ? { keywords: search } : {}) }),
  });

  return (
    <DashboardShell title="Properties">
      <div className="page-container">
        <PageHeader actions={<Link href="/dashboard/properties/new" className="btn-primary"><Plus className="w-4 h-4 mr-2" />List Property</Link>}>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[rgb(var(--text-faint))]" />
              <input
                className="input pl-9 w-64"
                placeholder="Search address or postcode…"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex gap-1 bg-[rgb(var(--surface-muted))] rounded-lg p-1">
              <button onClick={() => setView('grid')} className={`p-1.5 rounded ${view === 'grid' ? 'bg-white shadow-sm' : 'text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))]'}`}><Grid className="w-4 h-4" /></button>
              <button onClick={() => setView('list')} className={`p-1.5 rounded ${view === 'list' ? 'bg-white shadow-sm' : 'text-[rgb(var(--text-muted))] hover:text-[rgb(var(--text-primary))]'}`}><List className="w-4 h-4" /></button>
            </div>
          </div>
        </PageHeader>

        <QueryBoundary
          query={query}
          loadingFallback={<CardSkeleton count={6} />}
          isEmpty={(data: any) => !data?.results?.length}
          emptyFallback={
            <EmptyState
              title="No properties yet"
              description="Add your first property listing to get started"
              action={{ label: 'Add Property', onClick: () => router.push('/dashboard/properties/new') }}
            />
          }
        >
          {(data: any) => (
            <>
              <div className={`grid gap-5 ${view === 'grid' ? 'grid-properties' : 'grid-cols-1'}`}>
                {data.results.map((p: any) => <PropertyCard key={p.id} property={p} showAgent />)}
              </div>
              <Pagination page={page} total={data.total ?? 0} limit={12} onPageChange={setPage} />
            </>
          )}
        </QueryBoundary>
      </div>
    </DashboardShell>
  );
}
