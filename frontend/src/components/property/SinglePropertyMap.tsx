'use client';

import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { renderToString } from 'react-dom/server';
import { useEffect, useState } from 'react';

if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: '/marker-icon-2x.png',
    iconUrl: '/marker-icon.png',
    shadowUrl: '/marker-shadow.png',
  });
}

// A simple pin for the detail page (just the brand colors, no price needed if preferred, or we can show a dot)
function DetailPin() {
  return (
    <div className="relative flex items-center justify-center">
      <div className="w-8 h-8 rounded-full shadow-lg border-2 border-white flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
        <div className="w-2.5 h-2.5 bg-white rounded-full" />
      </div>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[6px] w-0 h-0"
        style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '6px solid rgb(var(--nr-navy))' }} />
    </div>
  );
}

export default function SinglePropertyMap({ lat, lng }: { lat: number; lng: number }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="w-full h-full bg-slate-100 animate-pulse" />;

  const iconHTML = renderToString(<DetailPin />);
  const icon = L.divIcon({
    html: iconHTML,
    className: 'custom-map-pin',
    iconSize: [40, 40],
    iconAnchor: [20, 36]
  });

  return (
    <div className="w-full h-full z-0">
      <MapContainer center={[lat, lng]} zoom={15} scrollWheelZoom={false} className="w-full h-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        <Marker position={[lat, lng]} icon={icon} />
      </MapContainer>
      <style jsx global>{`
        .custom-map-pin { background: transparent; border: none; }
      `}</style>
    </div>
  );
}
