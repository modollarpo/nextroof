'use client';

import dynamic from 'next/dynamic';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PropertyCard } from '@/components/property/PropertyCard';
import { renderToString } from 'react-dom/server';
import { useEffect, useState } from 'react';

const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(m => m.Popup), { ssr: false });

if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: '/marker-icon-2x.png',
    iconUrl: '/marker-icon.png',
    shadowUrl: '/marker-shadow.png',
  });
}

export default function PropertyMap({ properties }: { properties: any[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="w-full h-full bg-surface-subtle animate-pulse rounded-2xl" />;

  const latOf = (p: any) => Number(p.latitude ?? p.lat);
  const lngOf = (p: any) => Number(p.longitude ?? p.lng);

  const first = properties[0];
  const center: [number, number] = first && latOf(first) && lngOf(first)
    ? [latOf(first), lngOf(first)]
    : [51.505, -0.09];

  return (
    <div className="w-full h-full z-0 rounded-2xl overflow-hidden shadow-inner border border-border">
      <MapContainer center={center} zoom={13} scrollWheelZoom={true} className="w-full h-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        {properties.map(p => {
          const lat = latOf(p);
          const lng = lngOf(p);
          if (!lat || !lng) return null;

          const iconHTML = renderToString(<MapPropertyPin price={p.price} currency={p.currency} hovered={false} />);
          const icon = L.divIcon({
            html: iconHTML,
            className: 'custom-map-pin',
            iconSize: [80, 30],
            iconAnchor: [40, 30]
          });

          return (
            <Marker key={p.id} position={[lat, lng]} icon={icon}>
              <Popup className="property-popup min-w-[320px] !p-0">
                 <div className="w-[320px]">
                   <PropertyCard property={p} />
                 </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      <style jsx global>{`
        .custom-map-pin {
          background: transparent;
          border: none;
        }
        .property-popup .leaflet-popup-content-wrapper {
          padding: 0;
          overflow: hidden;
          border-radius: 12px;
        }
        .property-popup .leaflet-popup-content {
          margin: 0;
          width: 320px !important;
        }
        .property-popup .leaflet-popup-content p {
          margin: 0;
        }
        .property-popup a.card-hover {
          box-shadow: none !important;
          border: none !important;
        }
        .leaflet-container {
          font-family: inherit;
        }
      `}</style>
    </div>
  );
}

function MapPropertyPin({ price, currency, hovered }: { price: number; currency: string; hovered: boolean }) {
  return (
    <div style={{
      background: hovered ? '#14B8A6' : '#0F2942',
      color: '#fff',
      padding: '4px 8px',
      borderRadius: '8px',
      fontSize: '11px',
      fontWeight: 700,
      whiteSpace: 'nowrap',
      boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
      border: '2px solid #fff',
    }}>
      {currency} {Number(price).toLocaleString()}
    </div>
  );
}
