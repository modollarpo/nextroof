'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getWidgetListings, trackWidgetEvent } from '@/lib/api/index';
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
  const [query] = useState(() =>
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search),
  );

  const limitRaw = Number(query?.get('limit') || 12);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 24) : 12;
  const theme = query?.get('theme');
  const accent = theme && /^#[0-9a-fA-F]{3,8}$/.test(theme) ? theme : null;

  useSeo({
    title: 'Property Listings',
    description: 'Browse available properties from our partner agency.',
    path: `/w/${agencyId}`,
  });

  useEffect(() => {
    trackWidgetEvent(agencyId, {
      type: 'view',
      metadata: { referrer: typeof document !== 'undefined' ? document.referrer : '' },
    }).catch(() => { /* tracking is non-blocking */ });
  }, [agencyId]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['widget-listings', agencyId, limit],
    queryFn: () => getWidgetListings(agencyId, { limit }),
  });

  const listings: any[] = Array.isArray(data) ? data : (data?.listings ?? []);

  const trackClick = (l: any) => {
    trackWidgetEvent(agencyId, {
      type: 'click',
      propertyId: l?.id,
      metadata: { url: l?.url },
    }).catch(() => { /* non-blocking */ });
  };

  return (
    <main className="min-h-screen bg-surface-muted text-txt">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-lg font-bold" style={accent ? { color: accent } : undefined}>
            Featured Properties
          </h1>
          <span className="text-xs text-txt-faint">Powered by NextRoof</span>
        </div>

        {isLoading && <p className="text-sm text-txt-muted">Loading properties…</p>}
        {isError && <p className="text-sm text-txt-muted">Unable to load listings.</p>}
        {!isLoading && !isError && listings.length === 0 && (
          <p className="text-sm text-txt-muted">No properties available right now.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {listings.map((l) => (
            <a
              key={l.id}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackClick(l)}
              className="group block overflow-hidden rounded-2xl bg-white shadow-sm border border-surface-muted hover:shadow-md transition-shadow"
            >
              <div className="aspect-[4/3] bg-surface-subtle overflow-hidden">
                {l.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={l.imageUrl}
                    alt={l.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-txt-faint text-sm">
                    No image
                  </div>
                )}
              </div>
              <div className="p-4">
                <p className="font-semibold text-txt truncate">{l.title}</p>
                <p className="text-sm text-txt-muted truncate">{l.address}</p>
                <div className="mt-2 flex items-center gap-2 text-xs text-txt-muted">
                  {l.bedrooms ? <span>{l.bedrooms} bed</span> : null}
                  {l.propertyType ? <span>· {l.propertyType}</span> : null}
                </div>
                <p className="mt-2 font-bold text-[#0F2942]" style={accent ? { color: accent } : undefined}>{formatPrice(l)}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </main>
  );
}