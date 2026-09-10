'use client';

import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polygon, Tooltip, useMapEvents, useMap } from 'react-leaflet';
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

const MIN_BOX_DEGREES = 0.0005;

type Mode = 'off' | 'polygon' | 'box';

// Keeps Leaflet's size in sync with its (flex) container. Without this the map
// can render collapsed / grey because Leaflet measured a 0×0 box at init time.
function MapResizer() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    const container = map.getContainer();
    const parent = container.parentElement;
    const ro = parent ? new ResizeObserver(() => map.invalidateSize()) : null;
    if (ro && parent) ro.observe(parent);
    return () => {
      clearTimeout(t);
      ro?.disconnect();
    };
  }, [map]);
  return null;
}

function DrawController({
  mode,
  onAddPoint,
  onBoxPreview,
  onBoxEnd,
}: {
  mode: Mode;
  onAddPoint: (ll: [number, number]) => void;
  onBoxPreview: (poly: [number, number][] | null) => void;
  onBoxEnd: (poly: [number, number][]) => void;
}) {
  const map = useMap();
  const startRef = useRef<[number, number] | null>(null);

  // Re-enable dragging whenever we leave box mode.
  useEffect(() => {
    if (mode !== 'box') map.dragging.enable();
  }, [mode, map]);

  useMapEvents({
    click(e) {
      if (mode === 'polygon') onAddPoint([e.latlng.lat, e.latlng.lng]);
    },
    mousedown(e) {
      if (mode !== 'box') return;
      startRef.current = [e.latlng.lat, e.latlng.lng];
      map.dragging.disable();
      const c = startRef.current;
      onBoxPreview([c, c, c, c]);
    },
    mousemove(e) {
      if (mode !== 'box' || !startRef.current) return;
      const s = startRef.current;
      const cur = [e.latlng.lat, e.latlng.lng];
      onBoxPreview([
        [s[0], s[1]],
        [s[0], cur[1]],
        [cur[0], cur[1]],
        [cur[0], s[1]],
      ]);
    },
    mouseup(e) {
      if (mode !== 'box' || !startRef.current) return;
      const s = startRef.current;
      const cur = [e.latlng.lat, e.latlng.lng];
      startRef.current = null;
      map.dragging.enable();
      if (Math.abs(cur[0] - s[0]) < MIN_BOX_DEGREES && Math.abs(cur[1] - s[1]) < MIN_BOX_DEGREES) {
        onBoxPreview(null);
        return;
      }
      onBoxEnd([
        [s[0], s[1]],
        [s[0], cur[1]],
        [cur[0], cur[1]],
        [cur[0], s[1]],
      ]);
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
  const [mode, setMode] = useState<Mode>('off');
  const [points, setPoints] = useState<[number, number][]>([]);
  const [liveBox, setLiveBox] = useState<[number, number][] | null>(null);

  const startPolygon = () => {
    setLiveBox(null);
    setPoints([]);
    setMode('polygon');
  };
  const startBox = () => {
    setPoints([]);
    setLiveBox(null);
    setMode('box');
  };
  const finishPolygon = () => {
    if (points.length >= 3) onPolygonChange([...points]);
    setMode('off');
  };
  const finishBox = (box: [number, number][]) => {
    onPolygonChange(box);
    setLiveBox(null);
    setMode('off');
  };
  const clearAll = () => {
    setPoints([]);
    setLiveBox(null);
    setMode('off');
    onPolygonChange(null);
  };
  const cancel = () => {
    setPoints([]);
    setLiveBox(null);
    setMode('off');
  };

  const preview = mode === 'polygon' ? points : mode === 'box' ? (liveBox ?? []) : [];
  const renderPoly = preview.length >= 2 ? preview : polygon ?? [];

  return (
    <div className={`relative h-full w-full ${mode !== 'off' ? 'cursor-crosshair' : ''}`}>
      <div className="absolute z-[500] left-3 top-3 flex flex-wrap gap-2">
        {mode === 'off' && (
          <>
            <button
              type="button"
              onClick={startBox}
              className="rounded-md bg-teal-600 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-teal-700"
            >
              Draw box
            </button>
            <button
              type="button"
              onClick={startPolygon}
              className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-txt-secondary shadow hover:bg-surface-subtle"
            >
              Draw area
            </button>
            {polygon && polygon.length >= 3 && (
              <button
                type="button"
                onClick={clearAll}
                className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-txt-secondary shadow hover:bg-surface-subtle"
              >
                Clear area
              </button>
            )}
          </>
        )}

        {mode === 'polygon' && (
          <>
            <button
              type="button"
              onClick={finishPolygon}
              disabled={points.length < 3}
              className="rounded-md bg-orange-500 px-3 py-1.5 text-sm font-medium text-white shadow hover:bg-orange-600 disabled:opacity-50"
            >
              Finish ({points.length})
            </button>
            <button
              type="button"
              onClick={cancel}
              className="rounded-md bg-white px-3 py-1.5 text-sm font-medium text-txt-secondary shadow hover:bg-surface-subtle"
            >
              Cancel
            </button>
          </>
        )}

        {mode === 'box' && (
          <span className="rounded-md bg-orange-500 px-3 py-1.5 text-sm font-medium text-white shadow">
            Drag a box on the map…
          </span>
        )}
      </div>

      <MapContainer center={center} zoom={6} className="absolute inset-0" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapResizer />
        <DrawController
          mode={mode}
          onAddPoint={(ll) => setPoints((prev) => [...prev, ll])}
          onBoxPreview={setLiveBox}
          onBoxEnd={finishBox}
        />

        {renderPoly.length >= 2 && (
          <Polygon
            positions={renderPoly}
            pathOptions={{ color: '#0d9488', weight: 2, fillOpacity: 0.15 }}
          />
        )}

        {results.map((p) => {
          // Accept both API shapes: `latitude`/`longitude` (search) and `lat`/`lng` (older maps).
          const lat = Number(p.latitude ?? p.lat);
          const lng = Number(p.longitude ?? p.lng);
          if (lat == null || lng == null) return null;
          const isActive = p.id === activeId;
          return (
            <Marker
              key={p.id}
              position={[lat, lng]}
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
