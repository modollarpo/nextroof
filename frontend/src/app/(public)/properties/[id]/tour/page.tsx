'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/index';
import { useSeo } from '@/lib/use-seo';

interface TourScene {
  id?: string;
  title?: string;
  panoramaUrl?: string;
  imageUrl?: string;
  image?: string;
  url?: string;
  hotspots?: unknown[];
}

export default function PublicVirtualTourPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  useSeo({
    title: 'Virtual Tour',
    description: 'Take a virtual tour of this property on NextRoof.',
    path: `/properties/${id}/tour`,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-virtual-tour', id],
    queryFn: async () => {
      const r = await (api as any).get(`/properties/${id}/virtual-tour`);
      return r.data as { scenes?: TourScene[] };
    },
  });

  const scenes: TourScene[] = data?.scenes ?? [];

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href={`/properties/${id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-[#0F2942] hover:underline"
        >
          ← Back to property
        </Link>
        <h1 className="mt-4 text-2xl font-bold text-[#0F2942]">Virtual Tour</h1>

        {isLoading && <p className="mt-6 text-slate-500">Loading tour…</p>}
        {isError && (
          <p className="mt-6 text-slate-500">This virtual tour is not available.</p>
        )}
        {!isLoading && !isError && scenes.length === 0 && (
          <p className="mt-6 text-slate-500">
            No virtual tour scenes have been published for this property yet.
          </p>
        )}

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {scenes.map((s, i) => {
            const img = s.panoramaUrl || s.imageUrl || s.image || s.url;
            return (
              <figure
                key={s.id ?? i}
                className="overflow-hidden rounded-xl bg-white shadow-sm"
              >
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={img}
                    alt={s.title ?? `Tour scene ${i + 1}`}
                    className="h-64 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center bg-slate-100 text-slate-400">
                    No image
                  </div>
                )}
                {s.title && (
                  <figcaption className="px-4 py-2 text-sm font-medium text-slate-700">
                    {s.title}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      </div>
    </main>
  );
}
