'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Phone, Mail, CheckCircle, MapPin } from 'lucide-react';
import { StarRating } from '@/components/ui/atoms';

interface Agent {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  agencyName?: string;
  regionCodes?: string[];
  listingsCount?: number;
  rating?: number;
  reviewCount?: number;
  phone?: string;
  email?: string;
  verified?: boolean;
  bio?: string;
}

interface AgentCardProps {
  agent: Agent;
  variant?: 'card' | 'list';
}

const REGION_FLAGS: Record<string, string> = {
  GB: 'GB', NG: 'NG', GH: 'GH', KE: 'KE', ZA: 'ZA', US: 'US',
};

export function AgentCard({ agent, variant = 'card' }: AgentCardProps) {
  const initials = `${agent.firstName?.[0] ?? ''}${agent.lastName?.[0] ?? ''}`.toUpperCase();

  return (
    <div className="card-hover p-5">
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          {agent.avatarUrl ? (
            <Image src={agent.avatarUrl} alt={`${agent.firstName} ${agent.lastName}`}
              width={64} height={64} className="rounded-2xl object-cover" unoptimized />
          ) : (
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-lg font-bold"
              style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
              {initials}
            </div>
          )}
          {agent.verified && (
            <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white rounded-full flex items-center justify-center shadow-sm">
              <CheckCircle className="w-4 h-4 text-[rgb(var(--nr-teal))]" />
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {agent.firstName} {agent.lastName}
              </h3>
              {agent.agencyName && (
                <p className="text-xs text-slate-500 mt-0.5">{agent.agencyName}</p>
              )}
            </div>
            {agent.verified && (
              <span className="badge badge-teal flex-shrink-0">Verified</span>
            )}
          </div>

          {/* Rating */}
          {agent.rating !== undefined && (
            <div className="flex items-center gap-1.5 mt-1.5">
              <StarRating value={Math.round(agent.rating)} size="sm" />
              <span className="text-xs text-slate-500 tabular-nums">
                {agent.rating.toFixed(1)} {agent.reviewCount !== undefined && `(${agent.reviewCount})`}
              </span>
            </div>
          )}

          {/* Regions */}
          {agent.regionCodes && agent.regionCodes.length > 0 && (
            <div className="flex items-center gap-1 mt-2 flex-wrap">
              <MapPin className="w-3 h-3 text-slate-400" />
              {agent.regionCodes.map(code => (
                <span key={code} className="text-xs text-slate-500">
                  {REGION_FLAGS[code]} {code}
                </span>
              ))}
            </div>
          )}

          {/* Stats */}
          {agent.listingsCount !== undefined && (
            <p className="text-xs text-slate-400 mt-1.5">
              <span className="font-semibold text-slate-700">{agent.listingsCount}</span> active listings
            </p>
          )}
        </div>
      </div>

      {/* Bio */}
      {agent.bio && variant === 'card' && (
        <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">{agent.bio}</p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 mt-4">
        <Link href={`/agents/${agent.id}`} className="btn btn-primary btn-sm flex-1 justify-center">
          View profile
        </Link>
        {agent.phone && (
          <a href={`tel:${agent.phone}`} aria-label={`Call ${agent.firstName}`}
            className="btn btn-secondary btn-sm btn-icon">
            <Phone className="w-4 h-4" />
          </a>
        )}
        {agent.email && (
          <a href={`mailto:${agent.email}`} aria-label={`Email ${agent.firstName}`}
            className="btn btn-secondary btn-sm btn-icon">
            <Mail className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
}
