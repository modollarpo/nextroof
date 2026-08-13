'use client';

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { PropertyCard } from '@/components/property/PropertyCard';
import { MapPropertyPin } from './MapPin';
import { renderToString } from 'react-dom/server';
import { useEffect, useState } from 'react';

// Fix Leaflet's default icon path issues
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

  if (!mounted) return <div className="w-full h-full bg-slate-100 animate-pulse rounded-2xl" />;

  const center: [number, number] = properties.length > 0 && properties[0].lat && properties[0].lng
    ? [properties[0].lat, properties[0].lng]
    : [51.505, -0.09]; // London fallback

  return (
    <div className="w-full h-full z-0 rounded-2xl overflow-hidden shadow-inner border border-slate-200">
      <MapContainer center={center} zoom={13} scrollWheelZoom={true} className="w-full h-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        {properties.map(p => {
          if (!p.lat || !p.lng) return null;
          
          const iconHTML = renderToString(<MapPropertyPin price={p.price} currency={p.currency} hovered={false} />);
          const icon = L.divIcon({
            html: iconHTML,
            className: 'custom-map-pin',
            iconSize: [80, 30],
            iconAnchor: [40, 30]
          });

          return (
            <Marker key={p.id} position={[p.lat, p.lng]} icon={icon}>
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
