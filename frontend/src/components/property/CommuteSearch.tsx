'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Car, Bike, Footprints, Clock, Loader2, Search } from 'lucide-react';
import { getCommuteTime } from '@/lib/api/index';

interface CommuteSearchProps {
  propertyLat?: number;
  propertyLng?: number;
  propertyAddress?: string;
}

const PROFILES = [
  { key: 'driving' as const, label: 'Drive', icon: Car },
  { key: 'cycling' as const, label: 'Cycle', icon: Bike },
  { key: 'walking' as const, label: 'Walk', icon: Footprints },
];

const POPULAR_DESTINATIONS = [
  'London, UK',
  'Manchester, UK',
  'Birmingham, UK',
  'Leeds, UK',
  'Liverpool, UK',
  'Edinburgh, UK',
  'Bristol, UK',
  'Cardiff, UK',
  'Reading, UK',
  'Cambridge, UK',
];

export function CommuteSearch({ propertyLat, propertyLng, propertyAddress }: CommuteSearchProps) {
  const [destination, setDestination] = useState('');
  const [profile, setProfile] = useState<'driving' | 'cycling' | 'walking'>('driving');
  const [destCoords, setDestCoords] = useState<{ lat: number; lng: number } | null>(null);

  const { data: result, isLoading, error } = useQuery({
    queryKey: ['commute', propertyLat, propertyLng, destCoords, profile],
    queryFn: () => getCommuteTime({
      originLat: propertyLat!,
      originLng: propertyLng!,
      destLat: destCoords!.lat,
      destLng: destCoords!.lng,
      profile,
    }),
    enabled: !!propertyLat && !!propertyLng && !!destCoords,
    staleTime: 86_400_000,
    retry: 1,
  });

  const geocodeDestination = async (dest: string) => {
    setDestination(dest);
    try {
      const r = await fetch(`/api/v1/postcode/geocode?address=${encodeURIComponent(dest)}`);
      const data = await r.json();
      if (data?.latitude && data?.longitude) {
        setDestCoords({ lat: data.latitude, lng: data.longitude });
      }
    } catch {}
  };

  if (!propertyLat || !propertyLng) return null;

  return (
    <div className="rounded-2xl border border-border bg-white overflow-hidden">
      <div className="px-4 py-3 bg-surface-muted border-b border-border">
        <h3 className="text-sm font-bold text-txt flex items-center gap-2">
          <Clock className="w-4 h-4 text-teal-500" />
          Commute Times
        </h3>
        <p className="text-[11px] text-txt-faint mt-0.5">Powered by OSRM (free routing)</p>
      </div>

      <div className="p-4 space-y-3">
        {/* Destination input */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-txt-faint" />
          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') geocodeDestination(destination); }}
            placeholder="Enter destination (e.g. London, UK)"
            className="input pl-9 pr-3 py-2 text-sm w-full"
          />
        </div>

        {/* Popular destinations */}
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_DESTINATIONS.slice(0, 6).map(dest => (
            <button
              key={dest}
              onClick={() => geocodeDestination(dest)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors border ${
                destination === dest
                  ? 'bg-teal-50 border-teal-200 text-teal-700'
                  : 'bg-surface-muted border-border text-txt-muted hover:bg-surface-subtle'
              }`}
            >
              {dest.split(',')[0]}
            </button>
          ))}
        </div>

        {/* Profile toggle */}
        <div className="flex gap-1 p-1 bg-surface-subtle rounded-xl">
          {PROFILES.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setProfile(key)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                profile === key
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-txt-muted hover:text-txt-secondary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        {/* Result */}
        {isLoading && (
          <div className="flex items-center gap-2 py-3 text-txt-muted">
            <Loader2 className="w-4 h-4 animate-spin text-teal-500" />
            <span className="text-sm">Calculating route…</span>
          </div>
        )}

        {result && (
          <div className="flex items-center justify-between p-3 rounded-xl bg-teal-50 border border-teal-100">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-teal-600" />
              <div>
                <p className="text-lg font-bold text-teal-800">{result.durationText}</p>
                <p className="text-[11px] text-teal-600">
                  {(result.distanceMeters / 1000).toFixed(1)} km
                </p>
              </div>
            </div>
            <p className="text-[11px] text-teal-500 text-right max-w-[120px]">
              to {destination.split(',')[0]}
            </p>
          </div>
        )}

        {error && (
          <p className="text-xs text-red-500">Could not calculate commute time. Please try again.</p>
        )}

        {!destCoords && !isLoading && !error && (
          <p className="text-[11px] text-txt-faint text-center py-2">
            Type a destination above or pick one to see commute times
          </p>
        )}
      </div>
    </div>
  );
}
