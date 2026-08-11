'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Shield, UserCheck, FileCheck, Wrench } from 'lucide-react';
import { HeroSearchSection } from '@/components/home/HeroSearch';
import { PropertyCard } from '@/components/property/PropertyCard';
import { searchProperties } from '@/lib/api/index';
import { SITE_URL } from '@/lib/config';
import { useSeo } from '@/lib/use-seo';
import { ServiceStructuredData } from '@/components/seo/StructuredData';

const PROTECTIONS = [
  { icon: Shield,    label: 'Deposit Protection',    desc: 'FCA-registered deposit schemes in all regions.' },
  { icon: UserCheck, label: 'Verified Landlords',    desc: 'All landlords are identity-verified.' },
  { icon: FileCheck, label: 'Digital Tenancy',       desc: 'Blockchain-signed agreements — no paper, no disputes.' },
  { icon: Wrench,    label: '24/7 Maintenance',      desc: 'Report issues anytime, tracked to resolution.' },
];

const HOW_STEPS = [
  { step: '01', title: 'Search & filter',    desc: 'Find your ideal rental using AI-powered matching.' },
  { step: '02', title: 'Book a viewing',     desc: 'Schedule in-person or virtual viewings instantly.' },
  { step: '03', title: 'Apply online',       desc: 'Submit a rental application with identity verification.' },
  { step: '04', title: 'Sign & move in',     desc: 'Sign your tenancy agreement digitally — legally binding.' },
];

export default function RentPage() {
  useSeo({
    title: 'Rent a Property — Houses & Flats to Rent',
    description: 'Find verified houses and flats to rent with tenant screening, digital tenancy agreements and secure rent collection. Search rentals on NextRoof.',
    path: '/rent',
    focusKeyphrase: 'houses to rent',
    keywords: ['houses to rent', 'flats to rent', 'apartments to rent', 'property to rent', 'rental listings', 'tenant screening', 'digital tenancy agreement', 'rent payment online'],
  });

  const [income, setIncome] = useState('');
  const maxRent = income ? Math.round(Number(income) * 0.35) : null;

  const { data, isLoading } = useQuery({
    queryKey: ['rent-listings'],
    queryFn: () => searchProperties({ listingType: 'lettings', limit: 9 } as any),
    staleTime: 120_000,
  });

  const listings = data?.results ?? [];

  return (
    <div>
      <ServiceStructuredData
        name="Rental Property Search"
        description="Find rental homes and flats with tenant screening, digital contracts, and rent collection services."
        url={`${SITE_URL}/rent`}
        serviceType="RealEstateAgent"
        areaServed={['GB-ENG', 'GB-LND', 'NG', 'GH', 'KE', 'ZA', 'AE']}
        offers={[
          { name: 'Tenant Screening', description: 'Income verification, credit checks, and reference validation' },
          { name: 'Digital Tenancy', description: 'Blockchain-signed agreements with deposit protection' },
          { name: 'Rent Collection', description: 'Automated rent collection with real-time tracking' },
        ]}
      />
      <HeroSearchSection defaultType="lettings" />

      {/* Protections strip */}
      <section className="sec bg-white border-b border-slate-100">
        <div className="w">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {PROTECTIONS.map(({ icon: Icon, label, desc }) => (
              <div key={label} className="flex gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-teal-600" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{label}</p>
                  <p className="text-xs text-slate-500 mt-0.5 leading-snug">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Listings */}
      <section className="sec sec-alt">
        <div className="w">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Properties to Rent</h2>
            <Link href="/search?listingType=lettings" className="btn btn-secondary btn-sm gap-1.5">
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

      {/* Affordability calculator */}
      <section className="sec">
        <div className="max-w-sm mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-2">Affordability Calculator</h2>
          <p className="text-slate-500 text-center mb-8">How much rent can you afford?</p>
          <div className="card p-6 space-y-4">
            <div>
              <label className="label" htmlFor="rent-income">Monthly net income</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">£</span>
                <input id="rent-income" type="number" className="input pl-7"
                  placeholder="e.g. 3000"
                  value={income} onChange={e => setIncome(e.target.value)} min={0} />
              </div>
              <p className="input-hint">Rule of thumb: rent should be ≤ 35% of net income</p>
            </div>
            {maxRent !== null && maxRent > 0 && (
              <div className="rounded-xl p-4 text-center" style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                <p className="text-white/70 text-xs font-medium mb-1">Recommended maximum rent</p>
                <p className="text-white text-3xl font-bold tabular-nums">£{maxRent.toLocaleString()}</p>
                <p className="text-white/60 text-xs mt-1">per month</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How tenancy works */}
      <section className="sec sec-alt">
        <div className="w">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-10">How renting works</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_STEPS.map(({ step, title, desc }) => (
              <div key={step} className="text-center">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-3 text-white font-bold text-lg"
                  style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                  {step}
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1.5">{title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
