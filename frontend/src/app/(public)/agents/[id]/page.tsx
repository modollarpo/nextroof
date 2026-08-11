'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { Phone, Mail, MapPin, CheckCircle, Star, Landmark, Building2, Globe, Scale, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api/index';
import { PropertyCard } from '@/components/property/PropertyCard';
import { StarRating } from '@/components/ui/atoms';
import { Spinner, Alert, EmptyState } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

export default function AgentProfilePage() {
  const { id } = useParams<{ id: string }>();

  const { data: agent, isLoading, error } = useQuery({
    queryKey: ['agent', id],
    queryFn: async () => { const r = await (api as any).get(`/agents/${id}`); return r.data; },
  });

  useSeo({
    title: agent ? `${agent.firstName} ${agent.lastName} — Estate Agent` : 'Estate Agent Profile',
    description: agent
      ? `View ${agent.firstName} ${agent.lastName}'s property listings, client reviews and contact details on NextRoof.`
      : 'View agent profile, listings, reviews and contact details.',
    path: `/agents/${id}`,
    focusKeyphrase: agent ? `${agent.firstName} ${agent.lastName} estate agent` : 'estate agent profile',
    keywords: ['estate agent', 'property agent profile', 'letting agent', 'agent reviews', 'local estate agent'],
  });

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  if (error || !agent) return <div className="max-w-2xl mx-auto px-4 py-12"><Alert variant="error">Agent not found</Alert></div>;

  const initials = `${agent.firstName?.[0] ?? ''}${agent.lastName?.[0] ?? ''}`.toUpperCase();
  const listings = agent.listings ?? [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 animate-fade-in">
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Sidebar */}
        <div className="space-y-5">
          <div className="card p-6 text-center">
            <div className="relative inline-block mb-4">
              {agent.avatarUrl ? (
                <Image src={agent.avatarUrl} alt={`${agent.firstName} ${agent.lastName}`}
                  width={96} height={96} className="rounded-3xl object-cover" unoptimized />
              ) : (
                <div className="w-24 h-24 rounded-3xl flex items-center justify-center text-white text-2xl font-bold mx-auto"
                  style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
                  {initials}
                </div>
              )}
              {agent.verified && (
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-white rounded-full flex items-center justify-center shadow">
                  <CheckCircle className="w-5 h-5 text-[rgb(var(--nr-teal))]" />
                </div>
              )}
            </div>
            <h1 className="text-lg font-bold text-slate-900">{agent.firstName} {agent.lastName}</h1>
            {agent.agencyId ? (
              <Link href={`/agencies/${agent.agencyId}`}
                className="text-sm text-[rgb(var(--nr-teal))] mt-0.5 hover:underline inline-block font-medium">
                {agent.agencyName ?? 'View agency'}
              </Link>
            ) : (
              <p className="text-sm text-slate-500 mt-0.5">Independent agent</p>
            )}
            {agent.verified && <span className="badge badge-teal mt-2">Verified Agent</span>}

            {agent.rating != null && agent.rating > 0 && (
              <div className="flex items-center justify-center gap-2 mt-3">
                <StarRating value={Math.round(agent.rating)} />
                <span className="text-sm text-slate-600 font-medium">
                  {agent.rating.toFixed(1)} ({agent.reviewCount ?? 0} reviews)
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2 mt-5">
              {agent.agencyId && (
                <Link href={`/agencies/${agent.agencyId}`} className="btn btn-secondary w-full justify-center gap-2">
                  <Building2 className="w-4 h-4" /> View agency
                </Link>
              )}
              {agent.phone && (
                <a href={`tel:${agent.phone}`} className="btn btn-secondary w-full justify-center gap-2">
                  <Phone className="w-4 h-4" /> {agent.phone}
                </a>
              )}
              {agent.email && (
                <a href={`mailto:${agent.email}`} className="btn btn-teal w-full justify-center gap-2">
                  <Mail className="w-4 h-4" /> Email agent
                </a>
              )}
            </div>
          </div>

          {/* Agency / company */}
          {agent.agencyId && (
            <div className="card p-5">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Company / Agency
              </p>
              <Link href={`/agencies/${agent.agencyId}`} className="flex items-center gap-3 group">
                {agent.agencyLogoUrl ? (
                  <Image src={agent.agencyLogoUrl} alt={agent.agencyName ?? 'Agency'}
                    width={44} height={44} className="rounded-xl object-cover" unoptimized />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-navy to-teal-600 flex items-center justify-center text-white font-bold">
                    {(agent.agencyName ?? 'A').split(' ').map((w: string) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate group-hover:text-[rgb(var(--nr-teal))]">
                    {agent.agencyName ?? 'View agency'}
                  </p>
                  {agent.agencyWebsite && (
                    <p className="text-xs text-slate-500 truncate">{agent.agencyWebsite}</p>
                  )}
                </div>
              </Link>
              <div className="flex flex-col gap-2 mt-3">
                {agent.agencyWebsite && (
                  <a href={agent.agencyWebsite.startsWith('http') ? agent.agencyWebsite : `https://${agent.agencyWebsite}`}
                    target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm justify-center gap-2">
                    <Globe className="w-3.5 h-3.5" /> Visit website
                  </a>
                )}
                {agent.agencyPhone && (
                  <a href={`tel:${agent.agencyPhone}`} className="btn btn-secondary btn-sm justify-center gap-2">
                    <Phone className="w-3.5 h-3.5" /> {agent.agencyPhone}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Stats */}
          <div className="card p-5 grid grid-cols-2 gap-4">
            <div className="text-center">
              <p className="stat-value">{agent.listingsCount ?? listings.length}</p>
              <p className="stat-label">Listings</p>
            </div>
            <div className="text-center">
              <p className="stat-value">{agent.reviewCount ?? 0}</p>
              <p className="stat-label">Reviews</p>
            </div>
          </div>

          {/* Regions */}
          {(agent.regionCodes?.length > 0 || agent.regionCode) && (
            <div className="card p-4">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Covers</p>
              <div className="flex flex-wrap gap-2">
                {(agent.regionCodes ?? [agent.regionCode]).filter(Boolean).map((code: string) => (
                  <span key={code} className="badge badge-slate">
                    {code === 'GB' ? 'GB' : code === 'NG' ? 'NG' : code === 'GH' ? 'GH' : code === 'KE' ? 'KE' : code === 'ZA' ? 'ZA' : code} {code}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Market context */}
          {agent.marketContext && (
            <div className="card p-4 border-t-4" style={{ borderTopColor: 'rgb(var(--nr-teal))' }}>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5" /> How the market works
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">{agent.marketContext.summary}</p>
              <p className="text-xs text-slate-500 mt-2 font-medium">{agent.marketContext.keyStatutes}</p>
            </div>
          )}
        </div>

        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bio */}
          {agent.bio && (
            <div className="card p-6">
              <h2 className="section-title mb-3">About {agent.firstName}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{agent.bio}</p>
            </div>
          )}

          {/* Listings */}
          <div>
            <h2 className="section-title mb-4">
              Active listings
              {listings.length > 0 && <span className="text-slate-400 font-normal ml-2">({listings.length})</span>}
            </h2>
            {listings.length === 0 ? (
              <EmptyState title="No active listings" description="This agent has no active listings right now." />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {listings.map((p: any) => (
                  <PropertyCard key={p.id} property={p} />
                ))}
              </div>
            )}
          </div>

          {/* Reviews */}
          {agent.reviews?.length > 0 && (
            <div className="card p-6">
              <h2 className="section-title mb-4">Reviews</h2>
              <div className="space-y-4">
                {agent.reviews.map((review: any, i: number) => (
                  <div key={i} className="border-b border-slate-100 last:border-0 pb-4 last:pb-0">
                    <div className="flex items-center gap-2 mb-2">
                      <StarRating value={review.rating} size="sm" />
                      <span className="text-xs text-slate-400">
                        {new Date(review.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{review.comment}</p>
                    <p className="text-xs text-slate-400 mt-1 font-medium">{review.reviewerName}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
