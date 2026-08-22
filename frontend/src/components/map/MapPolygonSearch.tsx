'use client';

import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Polygon, Tooltip, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Property } from '@/types/property';

const dotIcon = L.divIcon({
  className: '',
  html: `<div style="width:14px;height:14px;background:#0d9488;border:2px solid #fff;border-radius:50%;box-shadow:0 0 4px rgba(0,0,0,.4)"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

const activeIcon = L.divIcon({
  className: '',
  html: `<div style="width:20px;height:20px;background:#f97316;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px rgba(0,0,0,.5)"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function DrawController({
  drawing,
  onAddPoint,
}: {
  drawing: boolean;
  onAddPoint: (ll: [number, number]) => void;
}) {
  useMapEvents({
    click(e) {
      if (drawing) onAddPoint([e.latlng.lat, e.latlng.lng]);
    },
  });
  return null;
}

interface Props {
  results: Property[];
  polygon: [number, number][] | null;
  onPolygonChange: (poly: [number, number][] | null) => void;
  center?: [number, number];
  onMarkerClick?: (id: string) => void;
  activeId?: string | null;
}

export default function MapPolygonSearch({
  results,
  polygon,
  onPolygonChange,
  center = [53.5, -2.2],
  onMarkerClick,
  activeId,
}: Props) {
  const [drawing, setDrawing] = useState(false);
  const [points, setPoints] = useState<[number, number][]>([]);

  const startDraw = () => {
    setPoints([]);
    setDrawing(true);
  };
  const finishDraw = () => {
    if (points.length >= 3) onPolygonChange([...points]);
    setDrawing(false);
  };
  const clearDraw = () => {
    setPoints([]);
    setDrawing(false);
    onPolygonChange(null);
  };

  const livePolygon = drawing ? points : polygon ?? [];

  return (
    <div className="relative h-full w-full">
      <div className="absolute z-[500] left-3 top-3 flex flex-wrap gap-2">
        {!drawing ? (
          <>
            <button
              type="button"
              onClick={startDraw}
              className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-teal-700"
            >
              Draw area
            </button>
            {polygon && polygon.length >= 3 && (
              <button
                type="button"
                onClick={clearDraw}
                className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow hover:bg-slate-100"
              >
                Clear area
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={finishDraw}
              disabled={points.length < 3}
              className="rounded-md bg-orange-500 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-orange-600 disabled:opacity-50"
            >
              Finish ({points.length})
            </button>
            <button
              type="button"
              onClick={() => setDrawing(false)}
              className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow hover:bg-slate-100"
            >
              Cancel
            </button>
          </>
        )}
      </div>

      <MapContainer center={center} zoom={6} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <DrawController drawing={drawing} onAddPoint={(ll) => setPoints((prev) => [...prev, ll])} />

        {livePolygon.length >= 2 && (
          <Polygon
            positions={livePolygon}
            pathOptions={{ color: '#0d9488', weight: 2, fillOpacity: 0.15 }}
          />
        )}

        {results.map((p) => {
          if (p.lat == null || p.lng == null) return null;
          const isActive = p.id === activeId;
          return (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={isActive ? activeIcon : dotIcon}
              eventHandlers={{ click: () => onMarkerClick?.(p.id) }}
            >
              <Tooltip direction="top" offset={[0, -10]}>
                <span className="font-medium">{p.title || p.addressLine1}</span>
                <br />
                {p.price != null && `£${p.price.toLocaleString()}`}
                {p.bedrooms != null && ` · ${p.bedrooms} bed`}
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
