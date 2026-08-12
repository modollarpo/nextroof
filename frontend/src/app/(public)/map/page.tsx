'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { MapPin, Search, SlidersHorizontal, X, Heart, ArrowLeft } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { searchProperties, saveProperty, unsaveProperty } from '@/lib/api/index';
import { Button, Spinner } from '@/components/ui/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';
import dynamic from 'next/dynamic';
import type { DivIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Dynamic import to avoid SSR issues with Leaflet
const MapContainer = dynamic(() => import('react-leaflet').then(m => m.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(m => m.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(m => m.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(m => m.Popup), { ssr: false });

// Default UK center
const DEFAULT_CENTER: [number, number] = [51.505, -0.09];
const DEFAULT_ZOOM = 12;

function formatPrice(price: number, currency: string) {
  return `${currency} ${price.toLocaleString()}`;
}

function PropertyMarker({ property, isSaved, onToggleSave, makeIcon }: { property: any; isSaved: boolean; onToggleSave: () => void; makeIcon: ((opts: any) => DivIcon) | null }) {
  const price = Number(property.price);
  const lat = property.latitude ?? property.lat ?? 51.505;
  const lng = property.longitude ?? property.lng ?? -0.09;
  const icon = makeIcon ? makeIcon({
    className: 'property-marker',
    html: `<div style="background:#0F2942;color:#fff;padding:4px 8px;border-radius:8px;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.2);border:2px solid ${isSaved ? '#14B8A6' : '#fff'}">${formatPrice(price, property.currency)}</div>`,
    iconSize: [0, 0],
    iconAnchor: [40, 15],
  }) : undefined;
  return (
    <Marker
      position={[lat, lng]}
      icon={icon}
    >
      <Popup>
        <div className="min-w-[200px]">
          {property.thumbnailUrl && (
            <Image src={property.thumbnailUrl} alt="" width={200} height={96} className="w-full h-24 object-cover rounded-lg mb-2" unoptimized />
          )}
          <Link href={`/properties/${property.id}`} className="text-sm font-bold text-slate-900 hover:text-teal-600 block truncate">
            {property.bedrooms}bed {property.propertyType} in {property.city}
          </Link>
          <p className="text-sm font-bold text-teal-600 mt-1">{formatPrice(price, property.currency)}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {property.bedrooms} bed · {property.bathrooms} bath · {property.sqm ? `${property.sqm}m²` : ''}
          </p>
          <div className="flex gap-2 mt-2">
            <Link href={`/properties/${property.id}`} className="text-xs text-teal-600 font-semibold hover:underline flex-1">
              View details
            </Link>
            <button onClick={(e) => { e.preventDefault(); onToggleSave(); }} className="text-xs text-slate-500 hover:text-red-500">
              <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-red-500 text-red-500' : ''}`} />
            </button>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export default function MapSearchPage() {
  useSeo({
    title: 'Property Map — Search Properties Near Me',
    description: 'Explore properties for sale and rent on an interactive map with filters, geo search and instant pricing. Find properties near you on NextRoof.',
    path: '/map',
    focusKeyphrase: 'property map search',
    keywords: ['property map search', 'search property map', 'interactive property map', 'find properties near me', 'geo property search', 'property map near me'],
  });

  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    listingType: '',
    minBeds: '',
    maxBeds: '',
    minPrice: '',
    maxPrice: '',
    radius: 5,
  });
  const [showFilters, setShowFilters] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [mapZoom, setMapZoom] = useState(DEFAULT_ZOOM);
  const [makeIcon, setMakeIcon] = useState<((opts: any) => DivIcon) | null>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    let active = true;
    import('leaflet').then((L: any) => {
      if (active) setMakeIcon(() => (opts: any) => L.divIcon(opts));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize?.(), 200);
    return () => clearTimeout(t);
  }, []);

  // Build search params
  const searchParams = useMemo(() => ({
    q: searchQuery || undefined,
    listingType: filters.listingType || undefined,
    minBeds: filters.minBeds ? Number(filters.minBeds) : undefined,
    maxBeds: filters.maxBeds ? Number(filters.maxBeds) : undefined,
    minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
    maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    latitude: mapCenter[0],
    longitude: mapCenter[1],
    radius: filters.radius,
    limit: 50,
  } as any), [searchQuery, filters, mapCenter]);

  const { data, isLoading } = useQuery({
    queryKey: ['map-search', searchParams],
    queryFn: () => searchProperties(searchParams),
    staleTime: 30_000,
  });

  const properties = useMemo(() => data?.results ?? [], [data]);

  async function toggleSave(id: string) {
    if (!user) { toast.error('Sign in to save properties'); router.push('/login'); return; }
    try {
      if (savedIds.has(id)) { await unsaveProperty(id); setSavedIds(p => { const n = new Set(p); n.delete(id); return n; }); toast.success('Removed'); }
      else { await saveProperty(id); setSavedIds(p => new Set(p).add(id)); toast.success('Saved!'); }
    } catch { toast.error('Failed'); }
  }

  return (
    <div className="h-screen pt-16 flex flex-col w-full">
      <style dangerouslySetInnerHTML={{ __html: 'main{min-height:auto !important}' }} />
      {/* Search bar */}
      <div className="bg-white border-b border-slate-200 p-3 sm:p-4 z-20">
        <div className="max-w-4xl mx-auto flex items-center gap-2">
          <Link href="/search" className="btn btn-secondary btn-sm gap-1.5 shrink-0" aria-label="Back to search list">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">List View</span>
          </Link>
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter'}
              placeholder="Search by area, postcode, or keyword..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
            />
          </div>
          <Button variant="secondary" size="sm" onClick={() => setShowFilters(!showFilters)} className="gap-1.5">
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">Filters</span>
          </Button>
        </div>

        {/* Filter panel */}
        {showFilters && (
          <div className="max-w-4xl mx-auto mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-3">
            <select value={filters.listingType} onChange={e => setFilters(f => ({ ...f, listingType: e.target.value }))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="">Any type</option>
              <option value="sale">For Sale</option>
              <option value="rental">To Rent</option>
            </select>
            <select value={filters.minBeds} onChange={e => setFilters(f => ({ ...f, minBeds: e.target.value }))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="">Min beds</option>
              {[0,1,2,3,4,5].map(n => <option key={n} value={n}>{n === 0 ? 'Studio' : `${n}+`}</option>)}
            </select>
            <select value={filters.maxBeds} onChange={e => setFilters(f => ({ ...f, maxBeds: e.target.value }))} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="">Max beds</option>
              {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <input
              type="number"
              value={filters.minPrice}
              onChange={e => setFilters(f => ({ ...f, minPrice: e.target.value }))}
              placeholder="Min price"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={filters.maxPrice}
              onChange={e => setFilters(f => ({ ...f, maxPrice: e.target.value }))}
              placeholder="Max price"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        )}
      </div>

      {/* Map + Results */}
      <div className="flex-1 flex relative">
        {/* Map */}
        <div className="flex-1 relative">
          <MapContainer
            ref={mapRef}
            center={mapCenter}
            zoom={mapZoom}
            className="h-full w-full"
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {properties.map((p: any) => (
              <PropertyMarker
                key={p.id}
                property={p}
                isSaved={savedIds.has(p.id)}
                onToggleSave={() => toggleSave(p.id)}
                makeIcon={makeIcon}
              />
            ))}
          </MapContainer>

          {/* Results count */}
          <div className="absolute top-3 left-3 z-[1000]">
            <div className="bg-white/95 backdrop-blur-sm rounded-xl px-4 py-2 shadow-lg border border-slate-200">
              <p className="text-sm font-semibold text-slate-900">
                {isLoading ? 'Searching...' : `${properties.length} properties`}
              </p>
            </div>
          </div>
        </div>

        {/* Sidebar results (desktop) */}
        <div className="hidden lg:block w-96 border-l border-slate-200 bg-white overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <Spinner size="lg" />
            </div>
          ) : properties.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-6">
              <MapPin className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-900 mb-1">No properties found</p>
              <p className="text-xs text-slate-500">Try adjusting your search or filters</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {properties.map((p: any) => {
                const price = Number(p.price);
                return (
                  <div key={p.id} className="p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex gap-3">
                      {p.thumbnailUrl && (
                        <Link href={`/properties/${p.id}`} className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0 relative block">
                          <Image src={p.thumbnailUrl} alt="" fill className="object-cover" sizes="96px" unoptimized />
                        </Link>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/properties/${p.id}`} className="text-sm font-bold text-slate-900 hover:text-teal-600 truncate">
                            {p.bedrooms}bed {p.propertyType}
                          </Link>
                          <button onClick={() => toggleSave(p.id)} className="shrink-0 text-slate-400 hover:text-red-500">
                            <Heart className={`w-4 h-4 ${savedIds.has(p.id) ? 'fill-red-500 text-red-500' : ''}`} />
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" />{p.city}, {p.postcode}
                        </p>
                        <p className="text-sm font-bold text-teal-600 mt-1">{formatPrice(price, p.currency)}</p>
                        <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                          <span>{p.bedrooms} bed</span>
                          <span>{p.bathrooms} bath</span>
                          {p.sqm && <span>{p.sqm}m²</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
