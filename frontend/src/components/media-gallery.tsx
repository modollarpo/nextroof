'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  Square, ChevronLeft, ChevronRight, X, Play, Expand,
} from 'lucide-react';

export function MediaGallery({ photos, videos, floorPlans, title }: {
  photos: { url: string; isPrimary?: boolean }[];
  videos: string[];
  floorPlans: { url: string; title?: string }[];
  title: string;
}) {
  type Slide = { type: 'image' | 'video' | 'floorplan'; url: string; title?: string };
  const slides: Slide[] = [
    ...photos.map(p => ({ type: 'image' as const, url: p.url })),
    ...videos.map(v => ({ type: 'video' as const, url: v })),
    ...floorPlans.map(f => ({ type: 'floorplan' as const, url: f.url, title: f.title })),
  ];

  const [mode, setMode]   = useState<'all' | 'photos' | 'videos' | 'floorplans'>('all');
  const view = mode === 'photos'
    ? slides.filter(s => s.type === 'image')
    : mode === 'videos'
      ? slides.filter(s => s.type === 'video')
      : mode === 'floorplans'
        ? slides.filter(s => s.type === 'floorplan')
        : slides;

  const [idx, setIdx]             = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lbIdx, setLbIdx]         = useState(0);

  // Reset to the first slide whenever the filter changes.
  useEffect(() => { setIdx(0); }, [mode]);

  if (slides.length === 0) {
    return (
      <div className="bg-surface-subtle rounded-2xl aspect-video flex items-center justify-center text-txt-faint">
        <Square className="w-16 h-16" aria-hidden="true" />
      </div>
    );
  }

  const photoCount = photos.length;
  const videoCount = videos.length;
  const floorPlanCount = floorPlans.length;
  const current    = view[idx] ?? view[0];
  const FALLBACK   = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" fill="%230B1F33"><rect width="1200" height="800"/><text x="600" y="400" text-anchor="middle" fill="%2314B8A6" font-family="sans-serif" font-size="36">Image Unavailable</text></svg>');

  const go = (delta: number) => setIdx(i => (i + delta + view.length) % view.length);
  const goLb = (delta: number) => setLbIdx(i => (i + delta + view.length) % view.length);

  const tabCls = (active: boolean) =>
    `px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
      active ? 'bg-white shadow-sm text-txt' : 'text-txt-muted hover:text-txt-secondary'
    }`;

  return (
    <>
      {/* Segmented control — mirrors the Savills Gallery / Video tabs */}
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="inline-flex rounded-xl bg-surface-subtle p-1">
          <button onClick={() => setMode('all')}    className={tabCls(mode === 'all')}>All media</button>
          <button onClick={() => setMode('photos')} disabled={photoCount === 0} className={tabCls(mode === 'photos')}>
            Photos{photoCount > 0 ? ` (${photoCount})` : ''}
          </button>
          {videoCount > 0 && (
            <button onClick={() => setMode('videos')} className={tabCls(mode === 'videos')}>
              Video ({videoCount})
            </button>
          )}
          {floorPlanCount > 0 && (
            <button onClick={() => setMode('floorplans')} className={tabCls(mode === 'floorplans')}>
              Floor plans ({floorPlanCount})
            </button>
          )}
        </div>
        <span className="text-sm text-txt-muted tabular-nums">{idx + 1} / {view.length}</span>
      </div>

      {/* Main stage */}
      <div className="relative rounded-2xl overflow-hidden bg-black aspect-video group">
        {current.type === 'image' ? (
          <Image
            src={current.url}
            alt={`${title} media ${idx + 1}`}
            fill
            className="object-cover"
            sizes="100vw"
            priority
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
          />
        ) : current.type === 'video' ? (
          <video src={current.url} controls className="w-full h-full object-contain bg-black" />
        ) : (
          <img
            src={current.url}
            alt={current.title ? `${title} — ${current.title}` : `${title} floor plan`}
            className="w-full h-full object-contain bg-navy-dark"
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }}
          />
        )}

        {view.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous media"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button onClick={() => go(1)} aria-label="Next media"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {current.type === 'image' && (
          <button
            onClick={() => { setLbIdx(idx); setLightboxOpen(true); }}
            aria-label="Expand image"
            className="absolute bottom-3 right-3 p-2 rounded-lg bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors"
          >
            <Expand className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Thumbnail strip */}
      {view.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-thin pb-1">
          {view.map((s, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              aria-label={`Go to ${s.type} ${i + 1}`}
              className={`relative flex-shrink-0 w-24 h-16 rounded-lg overflow-hidden border-2 transition ${
                i === idx ? 'border-teal-500' : 'border-transparent opacity-80 hover:opacity-100'
              }`}
            >
              {s.type === 'image' ? (
                <Image src={s.url} alt="" fill className="object-cover" sizes="96px"
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK; }} />
              ) : s.type === 'video' ? (
                <>
                  <video src={s.url} muted playsInline className="w-full h-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <Play className="w-5 h-5 text-white" />
                  </span>
                </>
              ) : (
                <img src={s.url} alt="" className="w-full h-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center" role="dialog" aria-modal="true" aria-label="Media gallery">
          <button onClick={() => setLightboxOpen(false)} aria-label="Close gallery"
            className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <X className="w-6 h-6" />
          </button>
          <button onClick={() => goLb(-1)} aria-label="Previous media"
            className="absolute left-4 p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="relative w-full max-w-5xl mx-8 aspect-video">
            {view[lbIdx].type === 'image' ? (
              <Image src={view[lbIdx].url} alt={`${title} media ${lbIdx + 1}`} fill className="object-contain" sizes="100vw" />
            ) : view[lbIdx].type === 'video' ? (
              <video src={view[lbIdx].url} controls autoPlay className="w-full h-full object-contain" />
            ) : (
              <img src={view[lbIdx].url} alt={`${title} floor plan`} className="w-full h-full object-contain" />
            )}
          </div>
          <button onClick={() => goLb(1)} aria-label="Next media"
            className="absolute right-4 p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <ChevronRight className="w-6 h-6" />
          </button>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-sm tabular-nums">
            {lbIdx + 1} / {view.length}
          </div>
        </div>
      )}
    </>
  );
}
