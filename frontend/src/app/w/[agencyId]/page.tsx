'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getWidgetListings } from '@/lib/api/index';
import { useSeo } from '@/lib/use-seo';
import { formatCurrency, DEFAULT_CURRENCY } from '@/lib/currency';

function formatPrice(l: any) {
  if (l?.price == null) return '';
  const c = l.currency || DEFAULT_CURRENCY;
  const base = formatCurrency(Number(l.price), c);
  return l.listingType === 'rent' ? `${base}/mo` : base;
}

export default function WidgetEmbedPage() {
  const params = useParams<{ agencyId: string }>();
  const agencyId = params.agencyId;
  useSeo({
    title: 'Property Listings',
    description: 'Browse available properties from our partner agency.',
    path: `/w/${agencyId}`,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['widget-listings', agencyId],
    queryFn: () => getWidgetListings(agencyId, { limit: 12 }),
  });

  const listings: any[] = Array.isArray(data) ? data : (data?.listings ?? []);

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-bold">Featured Properties</h1>
          <span className="text-xs text-slate-400">Powered by NextRoof</span>
        </div>

        {isLoading && <p className="text-sm text-slate-500">Loading properties…</p>}
        {isError && <p className="text-sm text-slate-500">Unable to load listings.</p>}
        {!isLoading && !isError && listings.length === 0 && (
          <p className="text-sm text-slate-500">No properties available right now.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block overflow-hidden rounded-2xl bg-white shadow-sm border border-slate-100 hover:shadow-md transition-shadow"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {l.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={l.imageUrl}
                    alt={l.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-300 text-sm">
                    No image
                  </div>
                )}
              </div>
              <div className="p-4">
                <p className="font-semibold text-slate-900 truncate">{l.title}</p>
                <p className="text-sm text-slate-500 truncate">{l.address}</p>
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  {l.bedrooms ? <span>{l.bedrooms} bed</span> : null}
                  {l.propertyType ? <span>· {l.propertyType}</span> : null}
                </div>
                <p className="mt-2 font-bold text-[#0F2942]">{formatPrice(l)}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}
