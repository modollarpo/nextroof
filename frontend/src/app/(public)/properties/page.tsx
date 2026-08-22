'use client';

import { useQuery } from '@tanstack/react-query';
import { searchProperties } from '@/lib/api/index';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertyFilters } from '@/components/property/PropertyCard';
import { Spinner } from '@/components/ui/index';
import { useState } from 'react';
import { MapPin, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import { Home } from 'lucide-react';

const FEATURE_CHIPS = [
  { key: 'Garden', label: 'Garden' },
  { key: 'Parking', label: 'Parking' },
  { key: 'Balcony', label: 'Balcony' },
  { key: 'Gym', label: 'Gym' },
  { key: 'Concierge', label: 'Concierge' },
  { key: 'EV Charger', label: 'EV Charger' },
  { key: 'Pet Friendly', label: 'Pets OK' },
  { key: 'Furnished', label: 'Furnished' },
];

export default function PropertiesPage() {
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [showFilters, setShowFilters] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['public-properties', filters],
    queryFn: () => searchProperties(filters),
    staleTime: 30_000,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F2942] to-[#0E7490] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <nav className="flex items-center gap-2 text-sm text-white/60 mb-6">
            <Link href="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home className="w-3.5 h-3.5" /> Home
            </Link>
            <span>/</span>
            <span className="text-white font-medium">Properties</span>
          </nav>
          <h1 className="text-3xl font-bold mb-2">Browse Properties</h1>
          <p className="text-white/70">Find your perfect home, investment, or rental property</p>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-slate-500">
            {data?.total ?? 0} properties found
          </p>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="btn btn-secondary btn-sm gap-2"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
            {showFilters && <X className="w-3 h-3" />}
          </button>
        </div>

        {/* Feature chips */}
        <div className="flex flex-wrap gap-2 mb-5">
          {FEATURE_CHIPS.map(({ key, label }) => {
            const active = (filters.features ?? []).includes(key);
            return (
              <button
                key={key}
                onClick={() => {
                  const current = filters.features ?? [];
                  setFilters({
                    ...filters,
                    features: active ? current.filter((f: string) => f !== key) : [...current, key],
                  });
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all border ${
                  active
                    ? 'bg-[#0E7490] text-white border-[#0E7490] shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-[#0E7490] hover:text-[#0E7490]'
                }`}
              >
                {label}
                {active && <X className="w-3 h-3 inline ml-1" />}
              </button>
            );
          })}
        </div>

        {/* Filters panel */}
        {showFilters && (
          <div className="card p-5 mb-6">
            <PropertyFilters filters={filters} onChange={setFilters} />
          </div>
        )}

        {isLoading ? (
          <div className="flex justify-center py-20"><Spinner size="lg" /></div>
        ) : (data?.results?.length ?? 0) === 0 ? (
          <div className="text-center py-20">
            <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <p className="text-lg font-semibold text-slate-700">No properties found</p>
            <p className="text-sm text-slate-500 mt-1">Try adjusting your filters or search criteria</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data?.results?.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
