'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, Globe, Database, Link2 } from 'lucide-react';
import { PropertySearchBar } from '@/components/search/SearchBar';

const TABS = [
  { label: 'Buy',       type: 'sale' },
  { label: 'Rent',      type: 'lettings' },
  { label: 'Sell',      type: 'sell' },
  { label: 'New Homes', type: 'new_build' },
  { label: 'Commercial',type: 'commercial' },
] as const;

const TRUST_SIGNALS = [
  { icon: Database,    label: '30+ dashboards built' },
  { icon: Globe,       label: '6 countries' },
  { icon: ShieldCheck, label: 'SOC 2 certified' },
  { icon: Link2,       label: 'Blockchain contracts' },
];

interface HeroSearchSectionProps {
  defaultType?: string;
}

export function HeroSearchSection({ defaultType = 'lettings' }: HeroSearchSectionProps) {
  const router = useRouter();
  const [activeType, setActiveType] = useState(defaultType);
  const [location, setLocation]     = useState('');
  const [minBeds, setMinBeds]       = useState('');
  const [maxPrice, setMaxPrice]     = useState('');

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (activeType === 'sell') { router.push('/sell'); return; }
    const params = new URLSearchParams({ listingType: activeType });
    if (location) params.set('postcode', location);
    if (minBeds)  params.set('minBeds', minBeds);
    if (maxPrice) params.set('maxPrice', maxPrice);
    router.push(`/search?${params.toString()}`);
  }

  return (
    <section
      className="relative flex flex-col min-h-[70vh] lg:min-h-[80vh] overflow-hidden -mt-20 pt-20"
      aria-label="Property search hero"
    >
      {/* Animated gradient background */}
      <div className="absolute inset-0 bg-[rgb(var(--nr-navy))]">
        {/* Subtle geometric pattern overlay */}
        <div className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)
            `,
            backgroundSize: '60px 60px',
          }}
        />
        {/* Radial glow */}
        <div className="absolute inset-0"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(14,116,144,0.3) 0%, transparent 70%)',
          }}
        />
        {/* Animated gradient orbs */}
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl animate-pulse"
          style={{
            background: 'radial-gradient(circle, #14B8A6, transparent)',
          }}
        />
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl animate-pulse"
          style={{
            background: 'radial-gradient(circle, #0E7490, transparent)',
            animationDelay: '2s',
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28 my-auto text-center">
        {/* Headline */}
        <div className="animate-fade-in">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-white leading-[1.1] tracking-tight mb-3 text-balance">
            Find your perfect
            <span className="block" style={{ color: '#2DD4BF' }}>property</span>
          </h1>
          <p className="text-base sm:text-lg text-white/70 mb-8 font-medium">
            AI-powered property search across 6 countries
          </p>
        </div>

        {/* Search card */}
        <div className="animate-slide-up bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-surface-muted overflow-x-auto scrollbar-hide">
            {TABS.map(({ label, type }) => (
              <button
                key={type}
                onClick={() => setActiveType(type)}
                className={[
                  'flex-shrink-0 px-4 sm:px-6 py-3.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap',
                  'border-b-2 focus-visible:outline-none',
                  activeType === type
                    ? 'text-teal-600 border-teal-500 bg-teal-50/50'
                    : 'text-txt-muted border-transparent hover:text-txt-secondary hover:bg-surface-muted',
                ].join(' ')}
                aria-pressed={activeType === type}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search inputs */}
          <form onSubmit={handleSearch} className="p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row gap-2">
              {/* Location */}
              <div className="flex-1">
                <PropertySearchBar
                  value={location}
                  onChange={setLocation}
                  placeholder="City, postcode or area…"
                  size="lg"
                />
              </div>

              {/* Beds */}
              <div className="sm:w-36">
                <select
                  value={minBeds}
                  onChange={e => setMinBeds(e.target.value)}
                  aria-label="Minimum bedrooms"
                  className="input h-14 text-sm font-medium"
                >
                  <option value="">Any beds</option>
                  <option value="1">1+ bed</option>
                  <option value="2">2+ beds</option>
                  <option value="3">3+ beds</option>
                  <option value="4">4+ beds</option>
                  <option value="5">5+ beds</option>
                </select>
              </div>

              {/* Max price */}
              <div className="sm:w-40">
                <select
                  value={maxPrice}
                  onChange={e => setMaxPrice(e.target.value)}
                  aria-label="Maximum price"
                  className="input h-14 text-sm font-medium"
                >
                  <option value="">Any price</option>
                  <option value="500">Up to £500/mo</option>
                  <option value="1000">Up to £1,000/mo</option>
                  <option value="1500">Up to £1,500/mo</option>
                  <option value="2000">Up to £2,000/mo</option>
                  <option value="3000">Up to £3,000/mo</option>
                  <option value="300000">Up to £300k</option>
                  <option value="500000">Up to £500k</option>
                  <option value="750000">Up to £750k</option>
                  <option value="1000000">Up to £1M</option>
                </select>
              </div>

              {/* CTA */}
              <button
                type="submit"
                className="btn-teal h-14 px-6 text-base font-bold flex-shrink-0 rounded-xl"
                aria-label="Search properties"
              >
                <ArrowRight className="w-5 h-5" />
                <span className="sm:hidden lg:inline">Search</span>
              </button>
            </div>
          </form>
        </div>

        {/* Trust signals */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3 animate-fade-in">
          {TRUST_SIGNALS.map(({ icon: Icon, label }) => (
            <div key={label}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/20">
              <Icon className="w-3.5 h-3.5 text-teal-300 flex-shrink-0" aria-hidden="true" />
              <span className="text-xs font-medium text-white/90">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
