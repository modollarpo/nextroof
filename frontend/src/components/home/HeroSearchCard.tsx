'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';
import { PropertySearchBar } from '@/components/search/SearchBar';

const TABS = [
  { label: 'Buy', type: 'sale', cta: 'Search homes for sale' },
  { label: 'Rent', type: 'lettings', cta: 'Search to rent' },
  { label: 'Sell', type: 'sell', cta: 'Get a free valuation' },
] as const;

export function HeroSearchCard() {
  const router = useRouter();
  const [active, setActive] = useState<(typeof TABS)[number]['type']>('sale');
  const [location, setLocation] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = location.trim();
    if (active === 'sell') {
      router.push(q ? `/sell?postcode=${encodeURIComponent(q)}` : '/sell');
      return;
    }
    const params = new URLSearchParams({ listingType: active });
    if (q) params.set('postcode', q);
    router.push(`/search?${params.toString()}`);
  }

  return (
    <div
      className="relative w-full max-w-[420px] mx-auto sm:mx-0 sm:ml-auto flex flex-col rounded-3xl p-5 sm:p-6 shadow-2xl overflow-hidden border border-white/10 animate-[nrCardIn_.5s_ease-out]"
      style={{ background: 'linear-gradient(160deg, #0B1F33 0%, #0C3B52 55%, #0E7490 100%)' }}
      aria-label="Property search"
    >
      <style>{`
        @keyframes nrCardIn { from { opacity: 0; transform: translateY(14px) scale(.98); } to { opacity: 1; transform: none; } }
        @keyframes nrGlowPulse { 0%,100% { opacity: .25; transform: scale(1); } 50% { opacity: .5; transform: scale(1.12); } }
      `}</style>

      {/* brand glow */}
      <div
        className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full blur-3xl opacity-30 animate-[nrGlowPulse_4s_ease-in-out_infinite]"
        style={{ background: 'radial-gradient(circle, #2DD4BF, transparent)' }}
        aria-hidden="true"
      />

      <div className="relative flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-teal-200 text-xs font-medium">
            <Search className="w-3.5 h-3.5" aria-hidden="true" /> AI-powered search
          </span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-white/5 border border-white/10 mb-4">
          {TABS.map((t) => (
            <button
              key={t.type}
              type="button"
              onClick={() => setActive(t.type)}
              aria-pressed={active === t.type}
              className={[
                'flex-1 py-2 rounded-lg text-sm font-semibold transition-all',
                active === t.type ? 'bg-teal-500 text-white shadow' : 'text-white/70 hover:text-white',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search input */}
        <form onSubmit={submit} className="flex flex-col gap-3">
          <PropertySearchBar
            value={location}
            onChange={setLocation}
            placeholder="City, postcode or area…"
            size="lg"
          />
          <button
            type="submit"
            aria-label={active === 'sell' ? 'Get a free valuation' : `Search properties to ${active === 'sale' ? 'buy' : 'rent'}`}
            className="h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-white text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C3B52]"
          >
            {active === 'sell' ? 'Get valuation' : 'Search'}{' '}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        {/* Reassurance + brand strip — sits directly beneath the search */}
        <div className="mt-4 space-y-2 text-center">
          <p className="text-xs text-white/50">
            {active === 'sell'
              ? 'Free instant valuation, powered by HM Land Registry.'
              : 'Verified listings across 6 global markets.'}
          </p>
          <div className="flex items-center justify-center gap-2 text-[11px] text-white/45">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-teal-400" aria-hidden="true" />
            Blockchain-verified · 222,000+ listings · 6 markets
          </div>
        </div>
      </div>
    </div>
  );
}
