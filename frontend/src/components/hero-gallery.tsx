'use client';

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X, Bed, Bath, Sofa, Expand } from 'lucide-react';

type Slide = { type: 'image' | 'video' | 'floorplan'; url: string; title?: string };

export function HeroGallery({ photos, videos, floorPlans, title, subtitle, badges, bedrooms, bathrooms, receptions }: {
  photos: { url: string; isPrimary?: boolean }[];
  videos?: string[];
  floorPlans?: { url: string; title?: string }[];
  title: string;
  subtitle?: string;
  badges?: ReactNode;
  bedrooms?: number;
  bathrooms?: number;
  receptions?: number;
}) {
  const slides: Slide[] = [
    ...photos.map(p => ({ type: 'image' as const, url: p.url })),
    ...(videos || []).map(v => ({ type: 'video' as const, url: v })),
    ...(floorPlans || []).map(f => ({ type: 'floorplan' as const, url: f.url, title: f.title })),
  ];
  if (slides.length === 0) {
    slides.push({ type: 'image', url: '' });
  }
  const count = slides.length;
  const [idx, setIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lbIdx, setLbIdx] = useState(0);

  const go = useCallback((delta: number) => setIdx(i => (i + delta + count) % count), [count]);
  const goLb = useCallback((delta: number) => setLbIdx(i => (i + delta + count) % count), [count]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') goLb(-1);
      if (e.key === 'ArrowRight') goLb(1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [lightboxOpen, goLb]);

  const FALLBACK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" fill="%230B1F33"><rect width="1200" height="800"/><text x="600" y="400" text-anchor="middle" fill="%2314B8A6" font-family="sans-serif" font-size="36">Image Unavailable</text></svg>');
  const current = slides[idx];

  return (
    <>
      {/* ── Full-bleed hero ── */}
      <div className="relative w-full h-[48vh] sm:h-[58vh] lg:h-[68vh] max-h-[720px] min-h-[340px] bg-slate-900 overflow-hidden">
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
                    className="object-cover cursor-pointer"
                    sizes="100vw"
                    unoptimized
                    priority={i === 0}
                    onClick={() => { setLbIdx(i); setLightboxOpen(true); }}
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
                  />
                ) : s.type === 'video' ? (
                  <video src={s.url} controls className="w-full h-full object-cover bg-black" />
                ) : (
                  <img
                    src={s.url}
                    alt={s.title ? `${title} — ${s.title}` : `${title} floor plan`}
                    className="w-full h-full object-contain bg-slate-800 cursor-pointer"
                    onClick={() => { setLbIdx(i); setLightboxOpen(true); }}
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
                  />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
                  <svg className="w-16 h-16 text-teal-400/40 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <p className="text-white/50 text-sm font-medium">No images available</p>
                  <p className="text-white/30 text-xs mt-1">Contact the agent for photos</p>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

        {/* Top-left badges */}
        {badges && (
          <div className="absolute top-5 left-5 flex items-center gap-2 flex-wrap z-20">
            {badges}
          </div>
        )}

        {/* Top-right counter + expand */}
        <div className="absolute top-5 right-5 flex items-center gap-2 z-20">
          {current?.type === 'image' && count > 1 && (
            <button
              onClick={() => { setLbIdx(idx); setLightboxOpen(true); }}
              aria-label="Expand image"
              className="p-2 rounded-xl bg-black/30 text-white/90 hover:bg-black/50 backdrop-blur-md transition-colors border border-white/10"
            >
              <Expand className="w-4 h-4" />
            </button>
          )}
          {count > 1 && (
            <div className="text-xs font-semibold text-white/90 bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 tabular-nums backdrop-blur-md">
              {idx + 1} / {count}
            </div>
          )}
        </div>

        {/* Navigation arrows — rounded-2xl to match design system */}
        {count > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous media"
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-2xl bg-black/25 hover:bg-black/45 text-white backdrop-blur-md transition-all border border-white/10 hover:scale-105 active:scale-95 z-20">
              <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>
            <button onClick={() => go(1)} aria-label="Next media"
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-2xl bg-black/25 hover:bg-black/45 text-white backdrop-blur-md transition-all border border-white/10 hover:scale-105 active:scale-95 z-20">
              <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
            </button>
          </>
        )}
      </div>

      {/* ── Thumbnail strip — constrained to max-w-7xl, matching navy block ── */}
      {count > 1 && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex gap-2 overflow-x-auto py-3 scrollbar-none -mt-10 relative z-10" style={{ scrollbarWidth: 'none' }}>
            {slides.map((s, i) => (
              <button
                key={i}
                onClick={() => setIdx(i)}
                aria-label={`Go to ${s.type === 'floorplan' ? 'floor plan' : s.type} ${i + 1}`}
                className={`relative flex-shrink-0 w-16 h-12 sm:w-20 sm:h-14 rounded-xl overflow-hidden border-2 transition-all duration-200 ${
                  i === idx
                    ? 'border-teal-400 ring-2 ring-teal-400/30 scale-105'
                    : 'border-white/20 opacity-70 hover:opacity-100 hover:border-white/50'
                }`}
              >
                {s.type === 'image' ? (
                  <Image src={s.url} alt="" fill className="object-cover" sizes="80px"
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }} />
                ) : s.type === 'video' ? (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                    <svg className="w-5 h-5 text-white/70" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                  </div>
                ) : (
                  <div className="w-full h-full bg-slate-700 flex items-center justify-center">
                    <svg className="w-4 h-4 text-teal-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>
                    </svg>
                  </div>
                )}
                {/* Type indicator dot */}
                {s.type === 'video' && (
                  <span className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-red-400" />
                )}
                {s.type === 'floorplan' && (
                  <span className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-teal-400" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
