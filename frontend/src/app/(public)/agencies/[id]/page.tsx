'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { Phone, Globe, Users, Home, Star, CheckCircle, MapPin, Shield, Landmark, Scale, ArrowRight, Building2, ClipboardCheck, Banknote } from 'lucide-react';
import { api } from '@/lib/api/index';
import { PropertyCard } from '@/components/property/PropertyCard';
import { StarRating } from '@/components/ui/atoms';
import { Spinner, Alert, EmptyState } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

const MARKET_ICONS: Record<string, any> = {
  regulator: Landmark,
  agency_required: Building2,
  independent_allowed: Users,
  statute: Scale,
  deposit: Banknote,
};

function MarketPanel({ market }: { market: any }) {
  const model = market.agentModel;
  const allowsIndependent = market.allowsIndependentAgents;
  return (
    <div className="card p-6 border-t-4" style={{ borderTopColor: 'rgb(var(--nr-teal))' }}>
      <div className="flex items-center gap-2 mb-4">
        <ClipboardCheck className="w-4 h-4 text-[rgb(var(--nr-teal))]" />
        <h2 className="font-bold text-slate-900">How real estate works in {market.country}</h2>
      </div>

      <div className="space-y-4 text-sm">
        <div className="flex gap-3">
          <Landmark className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Regulator</p>
            <p className="text-slate-700 mt-0.5">{market.regulator}</p>
          </div>
        </div>

        <div className="flex gap-3">
          {allowsIndependent ? (
            <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          ) : (
            <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">How agents operate</p>
            <p className="text-slate-700 mt-0.5">{market.summary}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <Scale className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Key legislation</p>
            <p className="text-slate-700 mt-0.5">{market.keyStatutes}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <Banknote className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Deposit & payment norms</p>
            <p className="text-slate-700 mt-0.5">{market.depositRule}</p>
          </div>
        </div>

        {market.notes?.length > 0 && (
          <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5">
            {market.notes.map((note: string, i: number) => (
              <p key={i} className="text-xs text-slate-600 flex gap-2">
                <span className="text-[rgb(var(--nr-teal))] mt-0.5">•</span>
                {note}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function AgentTeamCard({ agent }: { agent: any }) {
  const initials = `${agent.firstName?.[0] ?? ''}${agent.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  return (
    <Link href={`/agents/${agent.id}`} className="card-hover p-4 flex items-center gap-3 group">
      <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
        {agent.avatarUrl
          ? <Image src={agent.avatarUrl} alt={`${agent.firstName} ${agent.lastName}`} fill className="object-cover" sizes="44px" unoptimized />
          : initials
        }
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-slate-900 truncate">{agent.firstName} {agent.lastName}</p>
        <p className="text-xs text-slate-500">
          {agent.listingCount ?? 0} active listing{agent.listingCount === 1 ? '' : 's'}
        </p>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[rgb(var(--nr-teal))] shrink-0 transition-colors" />
    </Link>
  );
}

export default function AgencyProfilePage() {
  const { id } = useParams<{ id: string }>();

  const { data: agency, isLoading, error } = useQuery({
    queryKey: ['agency', id],
    queryFn: async () => { const r = await (api as any).get(`/agencies/${id}`); return r.data; },
  });

  useSeo({
    title: agency?.name ? `${agency.name} — Estate & Letting Agency` : 'Agency Profile',
    description: agency?.name
      ? `View ${agency.name}'s agent team, property listings and how the local property market works on NextRoof.`
      : 'View agency profile, team of agents, property listings and how the local market works.',
    path: `/agencies/${id}`,
    focusKeyphrase: agency?.name ? `${agency.name} estate agency` : 'estate agency',
    keywords: ['estate agency', 'letting agency', 'property agency', 'real estate broker', 'agency team', 'local property agents'],
  });

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  if (error || !agency) return <div className="max-w-2xl mx-auto px-4 py-12"><Alert variant="error">Agency not found</Alert></div>;

  const initials = (agency.name ?? 'Agency').split(' ').map((w: string) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  const stats = agency.stats ?? {};
  const agentCount = stats.agentCount ?? agency.agents?.length ?? 0;
  const listingCount = stats.listingCount ?? agency.listings?.length ?? 0;
  const market = agency.marketContext;

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <section className="relative overflow-hidden -mt-20 pt-20">
        <div className="absolute inset-0 bg-[rgb(var(--nr-navy))]">
          <div className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)
              `,
              backgroundSize: '60px 60px',
            }}
          />
          <div className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(14,116,144,0.3) 0%, transparent 70%)',
            }}
          />
        </div>
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
              {agency.logoUrl
                ? <Image src={agency.logoUrl} alt={agency.name} width={80} height={80} className="object-cover" unoptimized />
                : <span className="text-2xl font-bold text-white">{initials}</span>
              }
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{agency.name}</h1>
                <span className="badge badge-teal bg-teal-500/20 text-teal-200 border-0">
                  <CheckCircle className="w-3 h-3" /> Verified
                </span>
              </div>
              {market && (
                <p className="text-white/60 text-sm mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {market.country} · {market.regulator}
                </p>
              )}
            </div>
            <div className="flex gap-2 flex-shrink-0">
              {agency.phone && (
                <a href={`tel:${agency.phone}`} className="btn btn-secondary btn-sm gap-2">
                  <Phone className="w-4 h-4" /> Call
                </a>
              )}
              {agency.website && (
                <a href={agency.website} target="_blank" rel="noopener noreferrer" className="btn-teal btn-sm gap-2">
                  <Globe className="w-4 h-4" /> Website
                </a>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-10 max-w-xl">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
              <p className="text-2xl font-bold text-white tabular-nums">{agentCount}</p>
              <p className="text-xs text-white/60 mt-0.5">Team agents</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
              <p className="text-2xl font-bold text-white tabular-nums">{listingCount}</p>
              <p className="text-xs text-white/60 mt-0.5">Active listings</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4 text-center">
              <p className="text-2xl font-bold text-white tabular-nums">
                {stats.rating ? stats.rating.toFixed(1) : '—'}
              </p>
              <p className="text-xs text-white/60 mt-0.5">Rating ({stats.reviewCount ?? 0})</p>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
        {/* Market context */}
        {market && <MarketPanel market={market} />}

        {/* Team */}
        {agency.agents?.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="section-title mb-0.5">The team</h2>
                <p className="text-sm text-slate-500">Agents working under this agency — each with their own assigned listings.</p>
              </div>
              <Link href="/agents" className="text-sm font-semibold text-[rgb(var(--nr-teal))] hover:underline shrink-0">
                All agents →
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {agency.agents.map((agent: any) => (
                <AgentTeamCard key={agent.id} agent={agent} />
              ))}
            </div>
          </section>
        )}

        {/* Listings */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="section-title mb-0.5">Active listings</h2>
              <p className="text-sm text-slate-500">
                Properties marketed by {agency.name}{listingCount > 0 && ` (${listingCount})`} — each assigned to a team agent.
              </p>
            </div>
          </div>
          {agency.listings?.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {agency.listings.map((p: any) => (
                <PropertyCard key={p.id} property={p} showAgent={!!p.agent} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<Home className="w-12 h-12 text-slate-300" />}
              title="No active listings"
              description="This agency hasn't published any listings yet."
            />
          )}
        </section>

        {/* Reviews */}
        {agency.reviews?.length > 0 && (
          <section>
            <h2 className="section-title mb-4">Reviews</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {agency.reviews.map((review: any) => (
                <div key={review.id} className="card p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <StarRating value={review.rating} size="sm" />
                    <span className="text-xs text-slate-400">
                      {new Date(review.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{review.comment}</p>
                  <p className="text-xs text-slate-400 mt-2 font-medium">{review.reviewerName}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* CTA */}
      <section className="bg-slate-50 border-t border-slate-100 py-16">
        <div className="max-w-xl mx-auto px-4 text-center">
          <Shield className="w-10 h-10 text-[rgb(var(--nr-teal))] mx-auto mb-3" />
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Are you an estate agency?</h2>
          <p className="text-slate-500 mb-6">
            Create a company profile, onboard your team, and assign listings to your agents.
          </p>
          <Link href="/register?role=agent" className="btn-teal btn-lg gap-2">
            Register your agency <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </section>
    </div>
  );
}
