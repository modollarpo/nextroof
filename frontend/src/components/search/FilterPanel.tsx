'use client';
import { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from 'lucide-react';

interface FilterState {
  listingType?: string;
  minPrice?: number;
  maxPrice?: number;
  minBeds?: number;
  propertyTypes?: string[];
  features?: string[];
  region?: string;
}

interface FilterPanelProps {
  filters: FilterState;
  onChange: (filters: Partial<FilterState>) => void;
  onReset: () => void;
  onApply?: () => void;
  activeCount: number;
}

import { ALL_PROPERTY_TYPES } from '@/lib/constants/property-types';

const PROPERTY_TYPES = ALL_PROPERTY_TYPES.map(t => ({ value: t.value, label: t.label, icon: '' }));

const FEATURES = [
  'Garden', 'Parking', 'Balcony', 'Gym', 'Concierge', 'Pool',
  'Lift', 'Pet friendly', 'Bills included', 'Furnished', 'EV charging', 'New build',
];

const REGIONS = [
  { value: 'GB', label: 'GB United Kingdom' },
  { value: 'NG', label: 'NG Nigeria' },
  { value: 'GH', label: 'GH Ghana' },
  { value: 'KE', label: 'KE Kenya' },
  { value: 'ZA', label: 'ZA South Africa' },
  { value: 'US', label: 'US United States' },
];

const PRICE_PRESETS = [
  { label: '£500k', value: 500000 },
  { label: '£750k', value: 750000 },
  { label: '£1M',   value: 1000000 },
  { label: '£2M',   value: 2000000 },
];

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-surface-muted last:border-0">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between py-3.5 text-sm font-semibold text-txt hover:text-txt transition-colors"
      >
        {title}
        {open ? <ChevronUp className="w-4 h-4 text-txt-faint" /> : <ChevronDown className="w-4 h-4 text-txt-faint" />}
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  );
}

export function FilterPanel({ filters, onChange, onReset, onApply, activeCount }: FilterPanelProps) {
  return (
    <div className="card p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-teal" />
          <span className="text-sm font-semibold text-txt">Filters</span>
          {activeCount > 0 && (
            <span className="badge badge-teal">{activeCount}</span>
          )}
        </div>
        {activeCount > 0 && (
          <button onClick={onReset} className="text-xs text-txt-muted hover:text-danger flex items-center gap-1 transition-colors">
            <X className="w-3 h-3" /> Reset all
          </button>
        )}
      </div>

      {/* Listing type */}
      <Section title="Listing type">
        <div className="flex gap-2">
          {[
            { value: 'lettings', label: 'Rent' },
            { value: 'sale',     label: 'Buy' },
            { value: 'new_build', label: 'New Build' },
          ].map(({ value, label }) => (
            <button
              key={value}
              onClick={() => onChange({ listingType: value })}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg border transition-all ${
                filters.listingType === value
                  ? 'bg-navy text-white border-transparent'
                  : 'border-border text-txt-muted hover:border-border-strong'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Section>

      {/* Price range */}
      <Section title="Price range">
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="flex-1">
              <label className="label">Min price</label>
              <input
                type="number"
                value={filters.minPrice ?? ''}
                onChange={e => onChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })}
                placeholder="No min"
                className="input text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="label">Max price</label>
              <input
                type="number"
                value={filters.maxPrice ?? ''}
                onChange={e => onChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })}
                placeholder="No max"
                className="input text-sm"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map(({ label, value }) => (
              <button key={label}
                onClick={() => onChange({ maxPrice: value })}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-all ${
                  filters.maxPrice === value
                    ? 'bg-brand-50 border-teal text-teal'
                    : 'border-border text-txt-muted hover:border-border-strong'
                }`}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </Section>

      {/* Bedrooms */}
      <Section title="Bedrooms">
        <div className="flex gap-1.5 flex-wrap">
          {[
            { label: 'Any', value: undefined },
            { label: '1+',  value: 1 },
            { label: '2+',  value: 2 },
            { label: '3+',  value: 3 },
            { label: '4+',  value: 4 },
            { label: '5+',  value: 5 },
          ].map(({ label, value }) => (
            <button
              key={label}
              onClick={() => onChange({ minBeds: value })}
              className={`px-4 py-2 text-sm font-medium rounded-xl border transition-all min-h-[40px] ${
                filters.minBeds === value
                  ? 'bg-navy text-white border-transparent shadow-sm'
                  : 'border-border text-txt-muted hover:border-border-strong hover:bg-surface-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Section>

      {/* Property type */}
      <Section title="Property type" defaultOpen={false}>
        <div className="grid grid-cols-2 gap-1.5">
          {PROPERTY_TYPES.map(({ value, label, icon }) => {
            const selected = filters.propertyTypes?.includes(value);
            return (
              <button
                key={value}
                onClick={() => {
                  const current = filters.propertyTypes ?? [];
                  onChange({ propertyTypes: selected ? current.filter(t => t !== value) : [...current, value] });
                }}
                className={`flex items-center gap-2 px-3 py-2.5 text-xs font-medium rounded-xl border transition-all ${
                  selected
                    ? 'bg-brand-50 border-teal text-teal'
                    : 'border-border text-txt-muted hover:border-border-strong'
                }`}
              >
                <span className="text-base">{icon}</span>
                {label}
              </button>
            );
          })}
        </div>
      </Section>

      {/* Features */}
      <Section title="Features" defaultOpen={false}>
        <div className="flex flex-wrap gap-1.5">
          {FEATURES.map(feat => {
            const selected = filters.features?.includes(feat);
            return (
              <button
                key={feat}
                onClick={() => {
                  const current = filters.features ?? [];
                  onChange({ features: selected ? current.filter(f => f !== feat) : [...current, feat] });
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${
                  selected
                    ? 'bg-navy text-white border-transparent'
                    : 'border-border text-txt-muted hover:border-border-strong'
                }`}
              >
                {feat}
              </button>
            );
          })}
        </div>
      </Section>

      {/* Region */}
      <Section title="Region" defaultOpen={false}>
        <div className="space-y-1">
          {REGIONS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => onChange({ region: filters.region === value ? undefined : value })}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-xl border transition-all ${
                filters.region === value
                  ? 'bg-brand-50 border-teal text-teal'
                  : 'border-transparent text-txt-muted hover:bg-surface-muted'
              }`}
            >
              {label}
              {filters.region === value && <span className="text-xs font-semibold">✓</span>}
            </button>
          ))}
        </div>
      </Section>

      {/* Apply */}
      <button type="button" onClick={onApply} className="btn btn-teal w-full mt-4">
        Apply filters
        {activeCount > 0 && <span className="ml-1.5 px-1.5 py-0.5 bg-white/20 rounded-md text-xs">{activeCount}</span>}
      </button>
    </div>
  );
}
