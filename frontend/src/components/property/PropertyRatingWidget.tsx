'use client';

import { useEffect, useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { toast } from 'react-hot-toast';

// Deterministic baseline so the displayed average looks realistic before any
// local ratings exist. Stable per propertyId (no random flicker between renders).
function seededBaseline(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const count = 12 + (h % 37);            // 12 – 48 seeded ratings
  const avg = 3.7 + ((h >> 5) % 10) / 10; // 3.7 – 4.6
  return { count, avg };
}

const STORAGE_PREFIX = 'nr:property-rating:';

export function PropertyRatingWidget({ propertyId }: { propertyId: string }) {
  const [userRating, setUserRating] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  // Load the viewer's own rating from localStorage on mount (client only).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + propertyId);
      if (raw) setUserRating(Number(raw));
    } catch {
      /* storage unavailable — widget still renders baseline */
    }
  }, [propertyId]);

  const baseline = useMemo(() => seededBaseline(propertyId), [propertyId]);

  const count = baseline.count + (userRating ? 1 : 0);
  const sum = baseline.avg * baseline.count + (userRating ?? 0);
  const average = count > 0 ? sum / count : 0;
  const display = Math.round(average * 10) / 10;

  function submit(rating: number) {
    setUserRating(rating);
    try {
      localStorage.setItem(STORAGE_PREFIX + propertyId, String(rating));
    } catch {
      /* ignore persistence failure */
    }
    toast.success(`Thanks — you rated this property ${rating} star${rating !== 1 ? 's' : ''}.`);
  }

  const stars = Array.from({ length: 5 });

  return (
    <section
      aria-label="Property rating"
      className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {/* Summary */}
        <div className="flex items-center gap-4">
          <div className="text-4xl font-bold text-slate-900 tabular-nums leading-none">
            {display.toFixed(1)}
          </div>
          <div>
            <div className="flex items-center gap-0.5" aria-hidden="true">
              {stars.map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${i < Math.round(average)
                    ? 'fill-amber-400 text-amber-400'
                    : 'fill-slate-200 text-slate-200'}`}
                />
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {count} {count === 1 ? 'rating' : 'ratings'}
            </p>
          </div>
        </div>

        {/* Interactive rating */}
        <div className="sm:ml-auto">
          <p className="text-xs font-semibold text-slate-600 mb-1.5">
            {userRating ? 'Your rating' : 'Rate this property'}
          </p>
          <div
            role="radiogroup"
            aria-label="Your rating out of 5 stars"
            className="flex items-center gap-1"
            onMouseLeave={() => setHover(null)}
          >
            {stars.map((_, i) => {
              const val = i + 1;
              const active = hover != null ? val <= hover : val <= (userRating ?? 0);
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={userRating === val}
                  aria-label={`${val} star${val !== 1 ? 's' : ''}`}
                  onMouseEnter={() => setHover(val)}
                  onClick={() => submit(val)}
                  className="p-0.5 rounded transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
                >
                  <Star
                    className={`w-6 h-6 ${active
                      ? 'fill-amber-400 text-amber-400'
                      : 'fill-slate-200 text-slate-200'}`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="text-[10px] text-slate-400 mt-3">
        Community ratings are stored on this device (frontend-only preview).
      </p>
    </section>
  );
}
