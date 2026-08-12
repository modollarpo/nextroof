'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

type Slide = { type: 'image' | 'video' | 'floorplan'; url: string; title?: string };

export function HeroGallery({ photos, videos, floorPlans, title, subtitle, badges }: {
  photos: { url: string; isPrimary?: boolean }[];
  videos: string[];
  floorPlans: { url: string; title?: string }[];
  title: string;
  subtitle?: string;
  badges?: ReactNode;
}) {
  const slides: Slide[] = [
    ...photos.map(p => ({ type: 'image' as const, url: p.url })),
    ...videos.map(v => ({ type: 'video' as const, url: v })),
    ...floorPlans.map(f => ({ type: 'floorplan' as const, url: f.url, title: f.title })),
  ];
  const count = slides.length;
  const [idx, setIdx] = useState(0);

  const go = (delta: number) => setIdx(i => (i + delta + count) % count);
  const FALLBACK = 'https://placehold.co/1200x800?text=Image+unavailable';

  return (
    <div className="relative h-72 sm:h-96 bg-slate-200 overflow-hidden">
      {/* Sliding track */}
      <div
        className="absolute inset-0 flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${idx * 100}%)` }}
      >
        {slides.map((s, i) => (
          <div key={i} className="relative w-full h-full flex-shrink-0">
            {s.type === 'image' ? (
              <Image
                src={s.url}
                alt={`${title} — photo ${i + 1}`}
                fill
                className="object-cover"
                sizes="100vw"
                unoptimized
                priority={i === 0}
                onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
              />
            ) : s.type === 'video' ? (
              <video src={s.url} controls className="w-full h-full object-cover bg-black" />
            ) : (
              <img
                src={s.url}
                alt={s.title ? `${title} — ${s.title}` : `${title} floor plan`}
                className="w-full h-full object-contain bg-slate-900"
                onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

      {/* Bold overlay content */}
      <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
        {badges && <div className="flex items-center gap-2 mb-2 flex-wrap">{badges}</div>}
        <h1 className="text-2xl sm:text-3xl font-bold drop-shadow-sm">{title}</h1>
        {subtitle && (
          <p className="text-white/70 flex items-center gap-1.5 mt-1">
            <MapPin className="w-4 h-4" />{subtitle}
          </p>
        )}
      </div>

      {/* Slide controls — no thumbnails */}
      {count > 1 && (
        <>
          <button onClick={() => go(-1)} aria-label="Previous media"
            className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button onClick={() => go(1)} aria-label="Next media"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
            <ChevronRight className="w-6 h-6" />
          </button>
          <span className="absolute top-4 right-4 text-xs font-medium text-white/90 bg-black/30 rounded-full px-2.5 py-1 tabular-nums backdrop-blur">
            {idx + 1} / {count}
          </span>
        </>
      )}
    </div>
  );
}
