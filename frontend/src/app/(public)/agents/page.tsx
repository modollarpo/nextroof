'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { Search, Phone, Mail, Star, CheckCircle, ArrowRight, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api/index';
import { EmptyState } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

function AgentCard({ agent }: { agent: any }) {
  const initials = `${agent.firstName?.[0] ?? ''}${agent.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  return (
    <div className="card-hover p-5 flex flex-col gap-4">
      <div className="flex gap-4 items-start">
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-bold text-xl flex-shrink-0 relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
          {agent.avatarUrl
            ? <Image src={agent.avatarUrl} alt={`${agent.firstName} ${agent.lastName}`} fill className="rounded-2xl object-cover" sizes="64px" unoptimized />
            : initials
          }
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <h3 className="text-sm font-bold text-slate-900 truncate">{agent.firstName} {agent.lastName}</h3>
            {agent.verified && (
              <span className="badge badge-teal text-[10px]">
                <CheckCircle className="w-2.5 h-2.5" /> Verified
              </span>
            )}
          </div>
          {agent.agencyId ? (
            <Link href={`/agencies/${agent.agencyId}`}
              className="text-xs text-slate-500 truncate hover:text-[rgb(var(--nr-teal))] hover:underline">
              {agent.agencyName ?? 'View agency'}
            </Link>
          ) : (
            <p className="text-xs text-slate-500 truncate">
              Independent {agent.agentModel === 'independent_allowed' ? '' : '· agency required here'}
            </p>
          )}
          <div className="flex gap-0.5 mt-1" aria-label={`Rating: ${agent.rating ?? 5} stars`}>
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className={`w-3 h-3 ${i < (agent.rating ?? 5) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(agent.regions ?? [agent.regionCode ?? 'GB']).filter(Boolean).map((r: string) => (
          <span key={r} className="badge badge-slate text-[10px]">{r}</span>
        ))}
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="font-medium text-slate-900">{agent.listingCount ?? 0}</span> active listings
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
        {agent.phone && (
          <a href={`tel:${agent.phone}`} aria-label={`Call ${agent.firstName}`}
            className="btn btn-secondary btn-sm gap-1 justify-center">
            <Phone className="w-3.5 h-3.5" />
          </a>
        )}
        {agent.email && (
          <a href={`mailto:${agent.email}`} aria-label={`Email ${agent.firstName}`}
            className="btn btn-secondary btn-sm gap-1 justify-center">
            <Mail className="w-3.5 h-3.5" />
          </a>
        )}
        <Link href={`/agents/${agent.id}`} className="btn btn-primary btn-sm gap-1 col-span-1 justify-center" style={{ gridColumn: agent.phone && agent.email ? '3' : '1 / -1' }}>
          View <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  useSeo({
    title: 'Estate Agents & Letting Agents — Find & Compare',
    description: 'Find and compare verified estate agents and letting agents near you. Read reviews, check track records and get in touch in one click.',
    path: '/agents',
    focusKeyphrase: 'estate agents near me',
    keywords: ['estate agents near me', 'letting agents', 'find an estate agent', 'compare estate agents', 'reviews of estate agents', 'property agents', 'local estate agent'],
  });

  const router = useRouter();
  const [region, setRegion] = useState('');
  const [name,   setName]   = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['agents', region, name],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '12' });
      if (region) params.set('region', region);
      if (name)   params.set('name', name);
      return api.get(`/agents?${params.toString()}`) as Promise<any>;
    },
    staleTime: 60_000,
  });

  const agents = (data as any)?.data?.results ?? [];

  return (
    <div>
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
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-3 tracking-tight">Agents & Brokers</h1>
          <p className="text-white/70 mb-8">Find verified agents across our 6-region network.</p>
          <div className="flex flex-col sm:flex-row gap-2 max-w-lg mx-auto">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input type="text" placeholder="Search by name or agency…" className="input pl-9 h-12"
                value={name} onChange={e => setName(e.target.value)} />
            </div>
            <select className="select h-12 w-full sm:w-40" value={region} onChange={e => setRegion(e.target.value)} aria-label="Region">
              <option value="">All regions</option>
              <option value="GB">GB UK</option>
              <option value="NG">NG Nigeria</option>
              <option value="GH">GH Ghana</option>
              <option value="KE">KE Kenya</option>
              <option value="ZA">ZA South Africa</option>
              <option value="AE">AE UAE</option>
            </select>
          </div>
        </div>
      </section>

      {/* Agent grid */}
      <section className="py-12">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
          {isLoading ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="card p-5 space-y-3">
                  <div className="flex gap-3">
                    <div className="skeleton w-16 h-16 rounded-2xl flex-shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-4 w-3/4 rounded" />
                      <div className="skeleton h-3 w-1/2 rounded" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : agents.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {agents.map((a: any) => <AgentCard key={a.id} agent={a} />)}
            </div>
          ) : (
            <EmptyState
              icon={<Users className="w-12 h-12 text-slate-300" />}
              title="No agents found"
              description="Try adjusting your search or region filter."
              action={{
                label: "Register as agent",
                onClick: () => router.push('/register?role=agent')
              }}
            />
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-slate-50">
        <div className="max-w-xl mx-auto px-4 text-center">
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Are you an estate agent?</h2>
          <p className="text-slate-500 mb-6">Join 2,000+ verified agents on the NextRoof platform.</p>
          <Link href="/register?role=agent" className="btn-teal btn-lg gap-2">
            Register as an agent <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
