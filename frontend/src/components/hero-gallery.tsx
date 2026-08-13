'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

type Slide = { type: 'image' | 'video' | 'floorplan'; url: string; title?: string };

export function HeroGallery({ photos, videos, floorPlans, title, subtitle, badges }: {
  photos: { url: string; isPrimary?: boolean }[];
  videos?: string[];
  floorPlans?: { url: string; title?: string }[];
  title: string;
  subtitle?: string;
  badges?: ReactNode;
}) {
  const slides: Slide[] = [
    ...photos.map(p => ({ type: 'image' as const, url: p.url })),
    ...(videos || []).map(v => ({ type: 'video' as const, url: v })),
    ...(floorPlans || []).map(f => ({ type: 'floorplan' as const, url: f.url, title: f.title })),
  ];
  if (slides.length === 0) {
    slides.push({ type: 'image', url: '' }); // Fallback empty slide
  }
  const count = slides.length;
  const [idx, setIdx] = useState(0);

  const go = (delta: number) => setIdx(i => (i + delta + count) % count);
  const at = (i: number) => setIdx(((i % count) + count) % count);
  const FALLBACK = 'https://placehold.co/1200x800?text=Image+unavailable';

  return (
    <div className="relative h-[48vh] sm:h-[58vh] lg:h-[68vh] max-h-[720px] min-h-[340px] bg-slate-900 overflow-hidden w-full">
      {/* Sliding track */}
      <div
        className="absolute inset-0 flex transition-transform duration-700 ease-[cubic-bezier(0.25,1,0.5,1)]"
        style={{ transform: `translateX(-${idx * 100}%)` }}
      >
        {slides.map((s, i) => (
          <div key={i} className="relative w-full h-full flex-shrink-0">
            {s.url ? (
              s.type === 'image' ? (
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
              )
            ) : (
              <div
                className="w-full h-full"
                style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)/0.6))' }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Soft bottom gradient for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent pointer-events-none" />

      {/* Top-left badges overlay */}
      {badges && (
        <div className="absolute top-5 left-5 flex items-center gap-2 flex-wrap z-20">
          {badges}
        </div>
      )}

      {/* Slide controls */}
      {count > 1 && (
        <>
          <button onClick={() => go(-1)} aria-label="Previous media"
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/20 hover:bg-black/40 text-white backdrop-blur-md transition-all border border-white/10 hover:scale-105 active:scale-95 z-20">
            <ChevronLeft className="w-6 h-6 sm:w-8 sm:h-8" />
          </button>
          <button onClick={() => go(1)} aria-label="Next media"
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-black/20 hover:bg-black/40 text-white backdrop-blur-md transition-all border border-white/10 hover:scale-105 active:scale-95 z-20">
            <ChevronRight className="w-6 h-6 sm:w-8 sm:h-8" />
          </button>
          
          {/* Top-right counter badge */}
          <div className="absolute top-5 right-5 text-xs font-semibold text-white/90 bg-black/40 border border-white/10 rounded-full px-3 py-1.5 tabular-nums backdrop-blur-md z-20">
            {idx + 1} / {count}
          </div>

          {/* Bottom dot indicators */}
          <div className="absolute bottom-5 right-5 sm:right-8 flex gap-1.5 z-20">
            {slides.map((_, i) => (
              <button key={i} onClick={() => at(i)} aria-label={`Go to photo ${i + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${i === idx ? 'w-6 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
