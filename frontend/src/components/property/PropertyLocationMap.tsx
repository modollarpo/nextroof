'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, ExternalLink } from 'lucide-react';

const SinglePropertyMap = dynamic(() => import('./SinglePropertyMap'), { ssr: false });

interface Props {
  lat?: number | string | null;
  lng?: number | string | null;
  addressLine1?: string | null;
  city?: string | null;
  postcode?: string | null;
}

const isValidCoord = (v: number | string | null | undefined) => {
  const n = Number(v);
  return v != null && !Number.isNaN(n) && n !== 0;
};

function osmEmbedUrl(lat: number, lng: number) {
  const d = 0.004; // ~400m box
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

export default function PropertyLocationMap({ lat, lng, addressLine1, city, postcode }: Props) {
  const hasCoords = isValidCoord(lat) && isValidCoord(lng);
  const [geo, setGeo] = useState<[number, number] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (hasCoords) return;
    let cancelled = false;

    async function geocode() {
      const q = [addressLine1, city, postcode].filter(Boolean).join(', ');
      if (!q) { setFailed(true); return; }
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`,
          { headers: { Accept: 'application/json' } },
        );
        const j = await r.json();
        if (!cancelled && Array.isArray(j) && j[0]) {
          setGeo([Number(j[0].lat), Number(j[0].lon)]);
        } else if (!cancelled) {
          setFailed(true);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    geocode();
    return () => { cancelled = true; };
  }, [hasCoords, addressLine1, city, postcode]);

  if (hasCoords) {
    return <SinglePropertyMap lat={Number(lat)} lng={Number(lng)} />;
  }

  if (geo) {
    return (
      <iframe
        title="Property location map"
        width="100%"
        height="100%"
        loading="lazy"
        className="block"
        src={osmEmbedUrl(geo[0], geo[1])}
      />
    );
  }

  if (failed) {
    const label = [addressLine1, city, postcode].filter(Boolean).join(', ');
    const mapsUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(label)}`;
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-surface-muted text-center p-6">
        <MapPin className="w-7 h-7 text-txt-faint" />
        <p className="text-sm text-txt-muted">Map unavailable for this address.</p>
        <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
          className="btn btn-secondary btn-sm gap-1.5">
          <ExternalLink className="w-3.5 h-3.5" /> View on OpenStreetMap
        </a>
      </div>
    );
  }

  return <div className="w-full h-full bg-surface-subtle animate-pulse" />;
}
