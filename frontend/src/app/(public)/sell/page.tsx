'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ArrowRight, Zap, Users, Link2 } from 'lucide-react';
import { PropertySearchBar } from '@/components/search/SearchBar';
import { api, calculateAVM } from '@/lib/api/index';
import { SITE_URL } from '@/lib/config';
import { useAuthStore } from '@/stores/auth.store';
import { useSeo } from '@/lib/use-seo';
import { ServiceStructuredData } from '@/components/seo/StructuredData';
import { toast } from 'react-hot-toast';

const BENEFITS = [
  { icon: Zap,       title: 'Free AVM',                   desc: 'AI-powered instant valuation for your property.' },
  { icon: Users,     title: 'Agent matching',             desc: 'Matched to verified, high-performing local agents.' },
  { icon: Link2,     title: 'Blockchain contracts',       desc: 'Tamper-proof digital contracts anchored on-chain.' },
];

const HOW_STEPS = [
  { step: '01', title: 'Get your valuation',  desc: 'Enter your address and receive an instant AI estimate.' },
  { step: '02', title: 'List your property',  desc: 'Create a listing with professional photos and description.' },
  { step: '03', title: 'Accept offers',       desc: 'Negotiate and accept offers directly in the platform.' },
  { step: '04', title: 'Sign & complete',     desc: 'Execute blockchain-secured contracts — paperless.' },
];

export default function SellPage() {
  useSeo({
    title: 'Sell Your Property Fast — Free AI Valuation',
    description: 'Get a free AI property valuation, list with verified agents and sell faster. Compare estate agents, track offers and sign contracts digitally with NextRoof.',
    path: '/sell',
    focusKeyphrase: 'sell property with free valuation',
    keywords: ['sell property', 'free property valuation', 'sell my house fast', 'compare estate agents', 'list property', 'property marketing', 'AI house valuation', 'sell property online'],
  });

  const user   = useAuthStore(s => s.user);
  const router = useRouter();
  const [postcode, setPostcode] = useState('');
  const [avmResult, setAvmResult] = useState<{ lowEstimate: number; highEstimate: number; confidence: number } | null>(null);
  const [avmLoading, setAvmLoading] = useState(false);

  const [avmError, setAvmError] = useState('');

  const { data: agents } = useQuery({
    queryKey: ['sell-agents'],
    queryFn: () => api.get('/agents?region=GB&limit=3') as Promise<any>,
    staleTime: 300_000,
  });

  async function getValuation() {
    if (!postcode.trim()) return;
    setAvmLoading(true);
    setAvmResult(null);
    setAvmError('');
    try {
      const r = await calculateAVM({ postcode, propertyType: 'house', bedrooms: 3 }) as any;
      setAvmResult(r);
    } catch {
      setAvmError('Unable to generate valuation. Please try again later.');
    } finally {
      setAvmLoading(false);
    }
  }

  return (
    <div className="bg-slate-50 min-h-screen pt-0 pb-16">
      <ServiceStructuredData
        name="Sell Your Property"
        description="List and sell your property with AI-powered valuation, marketing, and lead management. Connect with verified agents."
        url={`${SITE_URL}/sell`}
        serviceType="RealEstateAgent"
        areaServed={['GB-ENG', 'GB-LND', 'NG', 'GH', 'KE', 'ZA', 'AE']}
        offers={[
          { name: 'Free AVM', description: 'AI-powered instant property valuation' },
          { name: 'Agent Matching', description: 'Matched to verified, high-performing local agents' },
          { name: 'Blockchain Contracts', description: 'Tamper-proof digital contracts anchored on-chain' },
        ]}
      />
      {/* Hero */}
      <section className="relative flex flex-col min-h-[70vh] lg:min-h-[80vh] overflow-hidden -mt-20 pt-20">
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
        <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24 lg:py-28 my-auto text-center">
          <span className="badge badge-teal bg-teal-500/20 text-teal-200 border-0 mb-4">AI-Powered Pricing</span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight tracking-tight mb-4 text-balance">
            Sell faster with<br />
            <span style={{ color: '#2DD4BF' }}>AI-powered pricing</span>
          </h1>
          <p className="text-white/70 text-base mb-8">Get an instant valuation and connect with verified agents.</p>

          {/* AVM widget */}
          <div className="bg-white rounded-2xl sm:rounded-3xl p-4 shadow-2xl text-left">
            <p className="text-sm font-semibold text-slate-700 mb-3">Get your free property valuation</p>
            <div className="flex gap-2">
              <div className="flex-1">
                <PropertySearchBar value={postcode} onChange={setPostcode} placeholder="Enter your postcode…" size="lg" />
              </div>
              <button onClick={getValuation} disabled={avmLoading || !postcode.trim()}
                className="btn-teal h-14 px-5 flex-shrink-0 rounded-xl font-bold">
                {avmLoading ? '…' : 'Value it'}
              </button>
            </div>

            {avmResult && (
              <div className="mt-4 p-4 rounded-xl bg-teal-50 border border-teal-200">
                {user ? (
                  <>
                    <p className="text-xs font-bold text-teal-700 uppercase tracking-wide mb-1">Kiki AI Estimate</p>
                    <p className="text-2xl font-bold text-slate-900 tabular-nums">
                      £{avmResult.lowEstimate?.toLocaleString()} – £{avmResult.highEstimate?.toLocaleString()}
                    </p>
                    <p className="text-sm text-teal-600 mt-1">Confidence: {avmResult.confidence}%</p>
                  </>
                ) : (
                  <div className="text-center">
                    <div className="relative">
                      <p className="text-2xl font-bold text-slate-900 blur-sm select-none tabular-nums" aria-hidden="true">
                        £{avmResult.lowEstimate?.toLocaleString()} – £{avmResult.highEstimate?.toLocaleString()}
                      </p>
                    </div>
                    <p className="text-sm text-teal-700 mt-2 font-medium">Sign in to see your full valuation</p>
                    <button onClick={() => router.push('/login')} className="btn-primary btn-sm mt-2">
                      Sign in free <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {avmError && (
              <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-sm text-red-600">{avmError}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="sec">
        <div className="w">
          <div className="grid sm:grid-cols-3 gap-6">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card p-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center mx-auto mb-3">
                  <Icon className="w-6 h-6 text-teal-600" aria-hidden="true" />
                </div>
                <h3 className="font-bold text-slate-900 mb-1.5">{title}</h3>
                <p className="text-sm text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="sec sec-alt">
        <div className="w">
          <h2 className="text-2xl font-bold text-slate-900 text-center mb-10">How selling works</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_STEPS.map(({ step, title, desc }) => (
              <div key={step} className="text-center">
                <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center font-bold text-white text-lg"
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

      {/* Agent finder */}
      <section className="sec">
        <div className="w">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Find a local agent</h2>
              <p className="text-slate-500 mt-1">Verified agents ready to list your property.</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(agents?.data?.results?.length ?? 0) > 0
              ? agents.data.results.map((agent: any) => (
                  <div key={agent.id} className="card p-5 flex gap-4 items-start">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                      {`${agent.firstName?.[0] ?? ''}${agent.lastName?.[0] ?? ''}`.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {agent.firstName} {agent.lastName}
                        </p>
                        {agent.verified && <span className="badge badge-teal text-[10px]">✓ Verified</span>}
                      </div>
                      {agent.agencyId ? (
                        <Link href={`/agencies/${agent.agencyId}`}
                          className="text-xs text-slate-500 hover:text-[rgb(var(--nr-teal))] hover:underline">
                          {agent.agencyName ?? 'View agency'}
                        </Link>
                      ) : (
                        <p className="text-xs text-slate-500">
                          {agent.regionCode ?? 'GB'} · Independent agent
                        </p>
                      )}
                      <div className="flex gap-0.5 mb-3 mt-1" aria-label="5 stars">
                        {Array.from({ length: 5 }).map((_, j) => (
                          <span key={j} className="text-amber-400 text-xs">★</span>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Link href={`/agents/${agent.id}`} className="btn btn-secondary btn-sm flex-1 justify-center">
                          Contact Agent
                        </Link>
                        {agent.phone && (
                          <a href={`tel:${agent.phone}`} className="btn btn-secondary btn-sm" aria-label={`Call ${agent.firstName}`}>
                            <Zap className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              : [1, 2, 3].map(i => (
                  <div key={i} className="card p-5 flex gap-4 items-start">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                      {['JW', 'SA', 'MC'][i - 1]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-bold text-slate-900">
                          {['James Whitfield', 'Sarah Adeyemi', 'Mike Chen'][i - 1]}
                        </p>
                        <span className="badge badge-teal text-[10px]">✓ Verified</span>
                      </div>
                      <p className="text-xs text-slate-500 mb-2">
                        {['Whitfield & Co · London', 'Adeyemi Properties · Lagos', 'Chen Realty · Manchester'][i - 1]}
                      </p>
                      <div className="flex gap-0.5 mb-3" aria-label="5 stars">
                        {Array.from({ length: 5 }).map((_, j) => (
                          <span key={j} className="text-amber-400 text-xs">★</span>
                        ))}
                      </div>
                      <Link href="/agents" className="btn btn-secondary btn-sm w-full">
                        Contact Agent
                      </Link>
                    </div>
                  </div>
                ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="sec sec-alt">
        <div className="max-w-xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Ready to sell?</h2>
          <p className="text-slate-500 mb-6">List your property for free and reach thousands of verified buyers.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={() => router.push('/register')} className="btn-teal btn-lg gap-2">
              Start selling <ArrowRight className="w-5 h-5" />
            </button>
            <button onClick={() => router.push('/agents')} className="btn btn-secondary btn-lg">
              Find an agent
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
