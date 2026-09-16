'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { ArrowRight, Building, MapPin, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api/index';
import { EmptyState } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

function DevCard({ dev }: { dev: any }) {
  const [photoIdx, setPhotoIdx] = useState(0);
  const photos = dev.media?.filter((m: any) => m.type === 'photo' || m.type === 'image' || !m.type) ?? [];
  const primaryPhoto = photos.find((m: any) => m.isPrimary) ?? photos[0];
  const currentPhoto = photos[photoIdx] ?? primaryPhoto;
  
  return (
    <Link href={`/new-homes/${dev.id}`}
      className="card-hover group overflow-hidden flex flex-col">
      <div className="relative aspect-[16/9] bg-slate-100 overflow-hidden group/carousel">
        {currentPhoto ? (
          <Image src={currentPhoto.url} alt={dev.addressLine1 ?? 'Development'} fill className="object-cover group-hover:scale-105 transition-transform duration-500" sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" unoptimized priority />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            <Building className="w-16 h-16" />
          </div>
        )}
        
        {/* Carousel controls */}
        {photos.length > 1 && (
          <>
            <button
              onClick={(e) => { e.preventDefault(); setPhotoIdx(i => (i === 0 ? photos.length - 1 : i - 1)); }}
              className="absolute top-1/2 left-2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 backdrop-blur shadow flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-opacity hover:bg-white text-slate-700"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => { e.preventDefault(); setPhotoIdx(i => (i === photos.length - 1 ? 0 : i + 1)); }}
              className="absolute top-1/2 right-2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 backdrop-blur shadow flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-opacity hover:bg-white text-slate-700"
              aria-label="Next image"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            
            {/* Dots */}
            <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 px-4 z-10 pointer-events-none">
              {photos.slice(0, 5).map((_: any, i: number) => (
                <div key={i} className={`h-1.5 rounded-full transition-all shadow-sm ${i === (photoIdx % 5) ? 'w-4 bg-white' : 'w-1.5 bg-white/60'}`} />
              ))}
            </div>
          </>
        )}

        <div className="absolute top-3 left-3 flex gap-2">
          <span className="badge badge-navy">New Build</span>
          {dev.completionDate && (
            <span className="badge badge-amber">
              {new Date(dev.completionDate) > new Date() ? 'Off-plan' : 'Ready'}
            </span>
          )}
        </div>
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <h3 className="font-bold text-slate-900 text-base mb-1 truncate">{dev.addressLine1}</h3>
        <div className="flex items-center gap-1 text-sm text-slate-500 mb-3">
          <MapPin className="w-3.5 h-3.5 text-teal-500" />
          {dev.city}, {dev.postcode}
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          <div className="bg-slate-50 rounded-xl p-2.5">
            <p className="text-xs text-slate-500">Price from</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums">
              {dev.currency ?? '£'}{Number(dev.price ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5">
            <p className="text-xs text-slate-500">Units</p>
            <p className="text-sm font-bold text-slate-900">{dev.unitsAvailable ?? 'TBC'}</p>
          </div>
        </div>
        {dev.completionDate && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-4">
            <Calendar className="w-3.5 h-3.5" />
            Completion: {new Date(dev.completionDate).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
          </div>
        )}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-500">by {dev.developer ?? 'Developer'}</span>
          <span className="text-teal-600 text-sm font-semibold flex items-center gap-1">
            View <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function NewHomesPage() {
  useSeo({
    title: 'New Build Homes & Off-Plan Developments',
    description: 'Browse new build homes, off-plan apartments and developments from verified developers across 6 markets. Check prices, completion dates and availability.',
    path: '/new-homes',
    focusKeyphrase: 'new build homes',
    keywords: ['new build homes', 'new homes for sale', 'off-plan developments', 'new build apartments', 'property developers', 'new build price', 'off-plan property investment'],
  });

  const [region, setRegion]       = useState('');
  const [minPrice, setMinPrice]   = useState('');
  const [maxPrice, setMaxPrice]   = useState('');
  const [minBeds, setMinBeds]     = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['new-homes', region, minPrice, maxPrice, minBeds],
    queryFn: () => {
      const params = new URLSearchParams({ listingType: 'new_build', limit: '12' });
      if (region)   params.set('region', region);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (minBeds)  params.set('minBeds', minBeds);
      return api.get(`/properties/search?${params.toString()}`) as Promise<any>;
    },
    staleTime: 120_000,
  });

  const developments = (data as any)?.data?.results ?? [];

  return (
    <div className="bg-slate-50 min-h-screen pt-0 pb-16">
      {/* Hero */}
      <section className="relative flex flex-col min-h-[70vh] lg:min-h-[80vh] overflow-hidden -mt-20 pt-20">
        <div className="absolute inset-0 bg-[rgb(var(--nr-navy))]">
          {/* Subtle geometric pattern overlay */}
          <div className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)
              `,
              backgroundSize: '60px 60px',
            }}
          />
          {/* Radial glow */}
          <div className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(14,116,144,0.3) 0%, transparent 70%)',
            }}
          />
          {/* Animated gradient orbs */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #14B8A6, transparent)',
            }}
          />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #0E7490, transparent)',
              animationDelay: '2s',
            }}
          />
        </div>
        <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28 my-auto text-center">
          <span className="badge badge-teal bg-teal-500/20 text-teal-200 border-0 mb-4">New Developments</span>
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">
            Be the first to own
          </h1>
          <p className="text-white/70 text-base">
            New build homes direct from developers — off-plan and ready to move in.
          </p>
        </div>
      </section>

      {/* Filter bar */}
      <section className="sticky top-16 z-30 bg-white border-b border-slate-200 py-3">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2">
            <select className="select w-auto min-w-[140px]" value={region} onChange={e => setRegion(e.target.value)} aria-label="Region">
              <option value="">All regions</option>
              <option value="GB">United Kingdom</option>
              <option value="NG">Nigeria</option>
              <option value="GH">Ghana</option>
              <option value="KE">Kenya</option>
              <option value="ZA">South Africa</option>
              <option value="US">United States</option>
            </select>
            <select className="select w-auto min-w-[130px]" value={minPrice} onChange={e => setMinPrice(e.target.value)} aria-label="Min price">
              <option value="">Min price</option>
              <option value="100000">£100k+</option>
              <option value="200000">£200k+</option>
              <option value="300000">£300k+</option>
              <option value="500000">£500k+</option>
            </select>
            <select className="select w-auto min-w-[130px]" value={maxPrice} onChange={e => setMaxPrice(e.target.value)} aria-label="Max price">
              <option value="">Max price</option>
              <option value="300000">Up to £300k</option>
              <option value="500000">Up to £500k</option>
              <option value="750000">Up to £750k</option>
              <option value="1000000">Up to £1M</option>
            </select>
            <select className="select w-auto min-w-[120px]" value={minBeds} onChange={e => setMinBeds(e.target.value)} aria-label="Bedrooms">
              <option value="">Any beds</option>
              <option value="1">1+ bed</option>
              <option value="2">2+ beds</option>
              <option value="3">3+ beds</option>
              <option value="4">4+ beds</option>
            </select>
          </div>
        </div>
      </section>

      {/* Developments grid */}
      <section className="py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <div className="skeleton aspect-video rounded-t-xl" />
                  <div className="p-5 space-y-3">
                    <div className="skeleton h-5 w-3/4 rounded" />
                    <div className="skeleton h-4 w-1/2 rounded" />
                    <div className="skeleton h-16 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : developments.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {developments.map((d: any) => <DevCard key={d.id} dev={d} />)}
            </div>
          ) : (
            <EmptyState
              icon={<Building className="w-12 h-12 text-slate-300" />}
              title="No developments found"
              description="Try adjusting your filters to see more results."
            />
          )}
        </div>
      </section>
    </div>
  );
}
