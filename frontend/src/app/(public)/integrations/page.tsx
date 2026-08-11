'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Plug2, Search, CheckCircle2, ShieldCheck } from 'lucide-react';
import { SectionHeader } from '@/components/ui/index';
import { CTASection } from '@/components/home/CTASection';
import { getIntegrations, type IntegrationItem } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useSeo } from '@/lib/use-seo';

const CATEGORY_LABELS: Record<string, string> = {
  portal: 'Portals',
  compliance: 'Compliance',
  accounting: 'Accounting',
  communications: 'Communications',
  crm: 'CRM & Marketing',
  data: 'Data & Insights',
};

const CATEGORY_ORDER = ['portal', 'compliance', 'accounting', 'communications', 'crm', 'data'];

const REGION_LABELS: Record<string, string> = {
  GB: 'UK', IE: 'Ireland', AU: 'Australia', NZ: 'New Zealand', US: 'US',
  CA: 'Canada', FR: 'France', ES: 'Spain', PT: 'Portugal', AE: 'UAE', '*': 'Global',
};

const AUTH_LABELS: Record<string, string> = {
  oauth2: 'OAuth 2.0', apikey: 'API key', basic: 'Basic auth', bearer: 'Bearer token', webhook: 'Webhook', public: 'Open data',
};

function regionLabel(r: string) {
  return REGION_LABELS[r] ?? r;
}

function IntegrationCard({ item }: { item: IntegrationItem }) {
  const user = useAuthStore(s => s.user);
  return (
    <div className="card p-5 flex flex-col h-full hover:border-teal-300 transition-colors">
      <div className="flex items-start gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-700 font-bold text-sm flex-shrink-0">
          {item.name[0]?.toUpperCase() ?? '?'}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-slate-900 truncate">{item.name}</h3>
            {item.popular && <span className="badge bg-teal-100 text-teal-700 text-[10px]">Popular</span>}
          </div>
          <p className="text-xs text-teal-600 font-semibold">{item.tagline ?? CATEGORY_LABELS[item.category] ?? item.category}</p>
        </div>
      </div>

      <p className="text-sm text-slate-600 mb-4 leading-relaxed flex-1">
        {item.description ?? `Connect ${item.name} to keep your ${CATEGORY_LABELS[item.category] ?? ''} data in sync across NextRoof.`}
      </p>

      {item.features && item.features.length > 0 && (
        <ul className="space-y-1.5 mb-4">
          {item.features.slice(0, 3).map(f => (
            <li key={f} className="flex items-start gap-2 text-xs text-slate-500">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 mt-0.5 flex-shrink-0" />
              {f}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-1.5 mb-4">
        {item.regions.map(r => (
          <span key={r} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
            {regionLabel(r)}
          </span>
        ))}
        <span className="px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-slate-400 text-[10px] font-semibold">
          {AUTH_LABELS[item.authType] ?? item.authType}
        </span>
      </div>

      <Link
        href={user ? '/dashboard/integrations' : `/register?role=agent&integration=${item.id}`}
        className="btn btn-secondary btn-sm justify-center"
      >
        Connect <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}

export default function IntegrationsPage() {
  useSeo({
    title: 'Integrations — 40+ Property Tools & Portals',
    description: 'Connect NextRoof to the tools that power modern property management — portals, accounting, compliance, communications, CRM and market data.',
    path: '/integrations',
    focusKeyphrase: 'property management integrations',
    keywords: ['property integrations', 'property portals', 'Xero', 'Sage', 'Rightmove', 'Zoopla', 'client accounting', 'compliance software', 'property CRM integration'],
  });

  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => getIntegrations(),
    staleTime: 5 * 60_000,
  });

  const groups = useMemo(() => {
    const list = (data ?? [])
      .filter(i => category === 'all' || i.category === category)
      .filter(i => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return [i.name, i.tagline, i.description, ...(i.features ?? [])].join(' ').toLowerCase().includes(q);
      });
    const grouped = new Map<string, IntegrationItem[]>();
    for (const item of list) {
      const key = item.category;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(item);
    }
    return [...grouped.entries()].sort(
      (a, b) => (CATEGORY_ORDER.indexOf(a[0]) - CATEGORY_ORDER.indexOf(b[0])),
    );
  }, [data, category, query]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: data?.length ?? 0 };
    for (const item of data ?? []) c[item.category] = (c[item.category] ?? 0) + 1;
    return c;
  }, [data]);

  return (
    <>
      <SectionHeader
        preheading="Integrations"
        title="Connect the tools that power your agency"
        subtitle="Portals, accounting, compliance, communications, CRM and market data — kept in sync automatically. No duplicate entry, no spreadsheets."
        variant="dark"
      >
        <div className="flex flex-wrap items-center justify-center gap-3 mt-8">
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10">
            <Plug2 className="w-4 h-4" style={{ color: '#2DD4BF' }} />
            <span className="text-sm text-white/80">{counts.all ?? '…'} integrations live</span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10">
            <ShieldCheck className="w-4 h-4" style={{ color: '#2DD4BF' }} />
            <span className="text-sm text-white/80">Encrypted connections</span>
          </div>
        </div>
      </SectionHeader>

      <section className="sec">
        <div className="w">
          {/* Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setCategory('all')}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  category === 'all'
                    ? 'bg-[rgb(var(--nr-navy))] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300'
                }`}
              >
                All <span className="opacity-60">({counts.all ?? 0})</span>
              </button>
              {CATEGORY_ORDER.map(key => (
                <button
                  key={key}
                  onClick={() => setCategory(key)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                    category === key
                      ? 'bg-[rgb(var(--nr-navy))] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300'
                  }`}
                >
                  {CATEGORY_LABELS[key]} <span className="opacity-60">({counts[key] ?? 0})</span>
                </button>
              ))}
            </div>
            <div className="relative lg:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search integrations…"
                className="input pl-9"
              />
            </div>
          </div>

          {/* Groups */}
          {isLoading && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card p-5 space-y-3">
                  <div className="h-4 w-1/3 bg-slate-100 rounded" />
                  <div className="h-3 w-full bg-slate-100 rounded" />
                  <div className="h-3 w-2/3 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          )}

          {isError && (
            <div className="text-center py-16">
              <p className="text-sm text-slate-500 mb-4">Unable to load integrations right now.</p>
              <Link href="/register" className="btn-teal">Create an agency account</Link>
            </div>
          )}

          {!isLoading && !isError && groups.length === 0 && (
            <div className="text-center py-16">
              <p className="text-sm text-slate-500">No integrations match your filters.</p>
            </div>
          )}

          {!isLoading && !isError && groups.map(([key, items]) => (
            <div key={key} className="mb-10 last:mb-0">
              <div className="flex items-center gap-3 mb-5">
                <h2 className="text-xl font-bold text-slate-900">{CATEGORY_LABELS[key] ?? key}</h2>
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400 font-semibold">{items.length}</span>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map(item => <IntegrationCard key={item.id} item={item} />)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Become a partner */}
      <section className="sec sec-alt">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Become a partner</h2>
          <p className="text-slate-500 mb-6">
            Integrate your property technology with NextRoof&apos;s 6-market platform and reach agencies, landlords and tenants across the UK and Africa.
          </p>
          <Link href="/partners" className="btn-teal btn-lg gap-2">
            Talk to the partnerships team <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      <CTASection />
    </>
  );
}
