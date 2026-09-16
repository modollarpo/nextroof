'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { HeroSearchSection } from '@/components/home/HeroSearch';
import { PropertyCard } from '@/components/property/PropertyCard';
import { MortgageCalculator } from '@/components/tools/MortgageCalculator';
import { searchProperties, calculateStampDuty } from '@/lib/api/index';
import { useSeo } from '@/lib/use-seo';
import { ServiceStructuredData } from '@/components/seo/StructuredData';
import { formatCurrency, getUserCurrency } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';

const BENEFITS = [
  { icon: '✅', title: 'Verified Listings',        desc: 'Every property is agent-verified before publication.' },
  { icon: '', title: 'Blockchain Contracts',    desc: 'Legally binding, tamper-proof digital contracts.' },
  { icon: '', title: 'Mortgage Tools',           desc: 'Built-in calculator and stamp duty estimator.' },
  { icon: '', title: 'No Hidden Fees',           desc: 'Transparent pricing, no surprise charges.' },
];

const FTB_STEPS = [
  { title: 'Get mortgage in principle',  body: 'Speak to a broker or lender to understand your borrowing capacity before searching.' },
  { title: 'Find your property',         body: 'Use our search and AI match score to shortlist properties that match your budget and needs.' },
  { title: 'Make an offer',             body: 'Submit your offer through NextRoof. We track negotiations transparently.' },
  { title: 'Instruct a solicitor',       body: 'A conveyancer checks the legal side. Expect 8–12 weeks for a standard purchase.' },
  { title: 'Exchange and complete',      body: 'Pay your deposit, sign contracts, and collect your keys.' },
];

export default function BuyPage() {
  useSeo({
    title: 'Buy Property Online — Houses & Flats for Sale',
    description: 'Search verified houses and flats for sale across the UK, Nigeria, Ghana, Kenya, South Africa and UAE. AI match scores, mortgage and stamp duty calculators built in.',
    path: '/buy',
    focusKeyphrase: 'houses for sale',
    keywords: ['houses for sale', 'flats for sale', 'apartments for sale', 'buy property', 'property for sale', 'buy a house online', 'new build homes for sale', 'mortgage calculator'],
  });

  const [openStep, setOpenStep] = useState<number | null>(null);
  const [stampPrice, setStampPrice] = useState(300000);
  const [stampRegion, setStampRegion] = useState('GB');
  const [stampResult, setStampResult] = useState<{ duty: number } | null>(null);
  const [stampLoading, setStampLoading] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['buy-listings'],
    queryFn: () => searchProperties({ listingType: 'sale', limit: 9 } as any),
    staleTime: 120_000,
  });

  async function calcStamp() {
    setStampLoading(true);
    try {
      const r = await calculateStampDuty(stampRegion, stampPrice);
      setStampResult(r as any);
    } catch { setStampResult(null); }
    finally { setStampLoading(false); }
  }

  const listings = data?.results ?? [];

  return (
    <div>
      <ServiceStructuredData
        name="Property Buying Service"
        description="Browse and buy residential and commercial properties across 6 global markets with AI-powered search, mortgage tools, and blockchain contracts."
        serviceType="Property Sales"
      />
      {/* Hero */}
      <HeroSearchSection defaultType="sale" />

      {/* Benefits */}
      <section className="sec">
        <div className="w">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-center mb-10">
            Why buy with NextRoof?
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {BENEFITS.map(({ icon, title, desc }) => (
              <div key={title} className="card p-5">
                <span className="text-2xl mb-3 block" aria-hidden="true">{icon}</span>
                <h3 className="text-sm font-bold text-slate-900 mb-1.5">{title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Latest sale listings */}
      <section className="sec sec-alt">
        <div className="w">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Properties for Sale</h2>
            <Link href="/search?listingType=sale" className="btn btn-secondary btn-sm gap-1.5">
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card overflow-hidden">
                  <div className="skeleton aspect-[4/3] rounded-t-xl" />
                  <div className="p-4 space-y-2">
                    <div className="skeleton h-5 w-3/4 rounded" />
                    <div className="skeleton h-4 w-1/2 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {listings.map(p => <PropertyCard key={p.id} property={p} showAgent />)}
            </div>
          )}
        </div>
      </section>

      {/* Mortgage calculator */}
      <section className="sec">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-2">Mortgage Calculator</h2>
          <p className="text-slate-500 text-center mb-8">Estimate your monthly repayments instantly.</p>
          <MortgageCalculator />
        </div>
      </section>

      {/* First-time buyer guide */}
      <section className="sec sec-alt">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-2">First-Time Buyer Guide</h2>
          <p className="text-slate-500 text-center mb-8">Five steps from search to keys.</p>
          <div className="space-y-2">
            {FTB_STEPS.map(({ title, body }, i) => (
              <div key={i} className="card overflow-hidden">
                <button
                  onClick={() => setOpenStep(openStep === i ? null : i)}
                  aria-expanded={openStep === i}
                  className="w-full flex items-center justify-between p-4 text-left min-h-[56px]"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-teal-100 text-teal-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{title}</span>
                  </div>
                  {openStep === i
                    ? <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" />
                    : <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  }
                </button>
                {openStep === i && (
                  <div className="px-4 pb-4 border-t border-slate-100">
                    <p className="text-sm text-slate-600 leading-relaxed pt-3">{body}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stamp duty calculator */}
      <section className="sec">
        <div className="max-w-lg mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-2">Stamp Duty Calculator</h2>
          <p className="text-slate-500 text-center mb-8">Estimate your stamp duty land tax.</p>
          <div className="card p-6 space-y-4">
            <div>
              <label className="label" htmlFor="stamp-region">Region</label>
              <select id="stamp-region" className="select" value={stampRegion} onChange={e => setStampRegion(e.target.value)}>
                <option value="GB">England / Wales</option>
                <option value="NG">Nigeria</option>
                <option value="GH">Ghana</option>
                <option value="KE">Kenya</option>
                <option value="ZA">South Africa</option>
                <option value="US">United States</option>
              </select>
            </div>
             <div>
               <label className="label" htmlFor="stamp-price">Property Price</label>
               <div className="relative">
                 <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">{formatCurrency(0, getUserCurrency(stampRegion)).charAt(0)}</span>
                 <input id="stamp-price" type="number" className="input pl-7" value={stampPrice}
                   onChange={e => setStampPrice(Number(e.target.value))} min={0} step={5000} />
               </div>
             </div>
             <button onClick={calcStamp} disabled={stampLoading} className="btn-primary w-full">
               {stampLoading ? 'Calculating…' : 'Calculate'}
             </button>
             {stampResult && (
               <div className="alert alert-info">
                 <CheckCircle className="w-5 h-5 flex-shrink-0" />
                 <div>
                   <p className="font-semibold">Estimated stamp duty</p>
                   <p className="text-lg font-bold tabular-nums">{formatCurrency(Number((stampResult as any).duty ?? 0), getUserCurrency(stampRegion))}</p>
                 </div>
               </div>
             )}
          </div>
        </div>
      </section>
    </div>
  );
}
