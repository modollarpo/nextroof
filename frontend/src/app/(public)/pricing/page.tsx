'use client';

import { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { useSeo } from '@/lib/use-seo';
import { SectionHeader } from '@/components/ui/index';

const TIERS = [
  {
    id: 'free',
    name: 'Free',
    desc: 'For individuals getting started',
    monthlyPrice: 0,
    annualPrice: 0,
    cta: 'Get started free',
    ctaHref: '/register',
    highlight: false,
    features: {
      listings: '5 active listings',
      contacts: '50 contacts',
      search: 'Basic search',
      ai: false,
      blockchain: false,
      wallet: 'View only',
      support: 'Community',
      regions: '1 region',
      api: false,
      analytics: false,
    },
  },
  {
    id: 'pro',
    name: 'Professional',
    desc: 'For active agents and landlords',
    monthlyPrice: 49,
    annualPrice: 39,
    cta: 'Start free trial',
    ctaHref: '/register?plan=pro',
    highlight: true,
    badge: 'Most popular',
    features: {
      listings: 'Unlimited listings',
      contacts: 'Unlimited contacts',
      search: 'AI NLP search',
      ai: true,
      blockchain: true,
      wallet: 'Full wallet + cards',
      support: 'Email + chat',
      regions: '3 regions',
      api: false,
      analytics: 'Basic analytics',
    },
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    desc: 'For agencies and developers',
    monthlyPrice: 199,
    annualPrice: 159,
    cta: 'Contact sales',
    ctaHref: '/help',
    highlight: false,
    features: {
      listings: 'Unlimited listings',
      contacts: 'Unlimited contacts',
      search: 'AI NLP + voice search',
      ai: true,
      blockchain: true,
      wallet: 'Multi-wallet + diaspora FX',
      support: 'Dedicated account manager',
      regions: 'All 6 regions',
      api: true,
      analytics: 'Advanced analytics + export',
    },
  },
];

const FEATURE_ROWS = [
  { key: 'listings',  label: 'Active listings' },
  { key: 'contacts',  label: 'CRM contacts' },
  { key: 'search',    label: 'Property search' },
  { key: 'ai',        label: 'Kiki AI (AVM, fraud, scoring)' },
  { key: 'blockchain',label: 'Blockchain contracts' },
  { key: 'wallet',    label: 'Payments wallet' },
  { key: 'regions',   label: 'Region coverage' },
  { key: 'api',       label: 'API access' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'support',   label: 'Support' },
];

function FeatureValue({ value }: { value: string | boolean }) {
  if (value === true)  return <Check className="w-4 h-4 text-emerald-500 mx-auto" />;
  if (value === false) return <X className="w-4 h-4 text-slate-200 mx-auto" />;
  return <span className="text-xs text-slate-600 text-center block">{value}</span>;
}

export default function PricingPage() {
  useSeo({
    title: 'Pricing & Plans — Start Free, Scale Up',
    description: 'Simple, transparent pricing for agents, landlords and property managers. Start free, scale to Enterprise — no hidden fees.',
    path: '/pricing',
    focusKeyphrase: 'property management pricing',
    keywords: ['property management pricing', 'estate agent pricing', 'lettings software pricing', 'proptech plans', 'free property management software', 'property software cost'],
  });

  const [annual, setAnnual] = useState(true);
  const [upgrade, setUpgrade] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setUpgrade(new URLSearchParams(window.location.search).get('upgrade') === '1');
    }
  }, []);

  return (
    <div className="animate-fade-in">
      {upgrade && (
        <div className="sec">
          <div className="w">
            <div className="rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 px-5 py-4 text-sm">
              Your current plan limit was reached. Choose a plan below to unlock the feature you were using.
            </div>
          </div>
        </div>
      )}
      <SectionHeader preheading="Pricing" title="Simple, transparent pricing" subtitle="Start free. Scale as you grow. No hidden fees.">
        <div className="inline-flex items-center gap-3 bg-slate-100 rounded-2xl p-1 mt-8">
          <button
            onClick={() => setAnnual(false)}
            className={`px-5 py-2.5 text-sm font-semibold rounded-xl transition-all ${!annual ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            Monthly
          </button>
          <button
            onClick={() => setAnnual(true)}
            className={`px-5 py-2.5 text-sm font-semibold rounded-xl transition-all flex items-center gap-2 ${annual ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
          >
            Annual
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full">Save 20%</span>
          </button>
        </div>
      </SectionHeader>

      {/* Cards */}
      <section className="sec sec-alt">
        <div className="w">
          <div className="grid md:grid-cols-3 gap-6">
          {TIERS.map(tier => (
            <div key={tier.id} className={`relative rounded-3xl p-6 ${
              tier.highlight
                ? 'text-white shadow-2xl'
                : 'card'
            }`}
              style={tier.highlight ? { background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-navy-mid)) 60%, rgb(var(--nr-teal)/0.7))' } : {}}>
              {tier.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="bg-[rgb(var(--nr-teal))] text-white text-xs font-bold px-3 py-1 rounded-full">{tier.badge}</span>
                </div>
              )}
              <p className={`text-sm font-bold uppercase tracking-wide mb-1 ${tier.highlight ? 'text-white/60' : 'text-slate-500'}`}>
                {tier.name}
              </p>
              <p className={`text-xs mb-4 ${tier.highlight ? 'text-white/50' : 'text-slate-400'}`}>{tier.desc}</p>
              <div className="mb-6">
                <span className={`text-4xl font-bold tabular-nums ${tier.highlight ? 'text-white' : 'text-slate-900'}`}>
                  £{annual ? tier.annualPrice : tier.monthlyPrice}
                </span>
                {(tier.monthlyPrice > 0) && (
                  <span className={`text-sm ml-1 ${tier.highlight ? 'text-white/50' : 'text-slate-400'}`}>/mo</span>
                )}
              </div>
              <a href={tier.ctaHref} className={`btn w-full justify-center mb-6 ${tier.highlight ? 'bg-white text-[rgb(var(--nr-navy))] hover:bg-white/90' : 'btn-primary'}`}>
                {tier.cta}
              </a>
              <ul className="space-y-2.5">
                {FEATURE_ROWS.slice(0, 6).map(({ key, label }) => {
                  const val = (tier.features as Record<string, string | boolean>)[key];
                  return (
                    <li key={key} className="flex items-center gap-2.5 text-sm">
                      {typeof val === 'boolean'
                        ? val
                          ? <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          : <X className="w-4 h-4 flex-shrink-0 opacity-30" />
                        : <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />}
                      <span className={tier.highlight ? 'text-white/80' : 'text-slate-600'}>
                        {typeof val === 'string' ? val : label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Full comparison table */}
        <div className="mt-16">
          <h2 className="text-xl font-bold text-slate-900 mb-6 text-center">Full feature comparison</h2>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-1/2">Feature</th>
                  {TIERS.map(t => (
                    <th key={t.id} className={t.highlight ? 'text-[rgb(var(--nr-teal))]' : ''}>{t.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FEATURE_ROWS.map(({ key, label }) => (
                  <tr key={key}>
                    <td className="font-medium text-slate-800">{label}</td>
                    {TIERS.map(t => (
                      <td key={t.id} className="text-center">
                        <FeatureValue value={(t.features as Record<string, string | boolean>)[key]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-16 text-center">
          <p className="text-slate-500 text-sm">
            Questions? <a href="/help" className="text-[rgb(var(--nr-teal))] font-medium hover:underline">Read our FAQ</a> or <a href="/help" className="text-[rgb(var(--nr-teal))] font-medium hover:underline">contact sales</a>.
          </p>
        </div>
        </div>
      </section>
    </div>
  );
}
