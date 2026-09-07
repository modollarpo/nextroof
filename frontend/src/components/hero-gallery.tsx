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
      {/* ── Contained hero gallery ── */}
      {/* Bounded aspect-video box. The navy info strip (rendered by the page)
          joins flush below, so only the top corners are rounded. */}
      <div className="relative w-full aspect-video rounded-t-2xl sm:rounded-t-3xl bg-navy-dark overflow-hidden shadow-xl">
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
                    className="w-full h-full object-contain bg-navy-mid cursor-pointer"
                    onClick={() => { setLbIdx(i); setLightboxOpen(true); }}
                    onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
                  />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-navy-mid to-navy-dark">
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

      {/* ── Lightbox / image viewer ── */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Media viewer"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            onClick={() => setLightboxOpen(false)}
            aria-label="Close viewer"
            className="absolute top-4 right-4 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-colors"
          >
            <X className="w-6 h-6" />
          </button>

          {count > 1 && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); goLb(-1); }}
                aria-label="Previous media"
                className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-colors"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); goLb(1); }}
                aria-label="Next media"
                className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-md transition-colors"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </>
          )}

          <div className="max-w-6xl max-h-[90vh] px-4" onClick={(e) => e.stopPropagation()}>
            {slides[lbIdx]?.type === 'video' ? (
              <video src={slides[lbIdx]?.url} controls className="max-h-[90vh] mx-auto rounded-lg" />
            ) : (
              <img
                src={slides[lbIdx]?.url || FALLBACK}
                alt={`${title} — media ${lbIdx + 1}`}
                className="max-h-[90vh] mx-auto object-contain rounded-lg"
                onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
              />
            )}
          </div>

          {count > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-semibold text-white/80 bg-white/10 rounded-full px-3 py-1.5 tabular-nums backdrop-blur-md">
              {lbIdx + 1} / {count}
            </div>
          )}
        </div>
      )}
    </>
  );
}
