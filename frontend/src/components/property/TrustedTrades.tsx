'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Wrench, Star, Phone, Globe, Shield, MapPin, ChevronDown, Loader2 } from 'lucide-react';
import { getNearbyTrades } from '@/lib/api/index';

interface TrustedTradesProps {
  propertyLat?: number;
  propertyLng?: number;
}

const TRADE_TYPES = [
  { key: '', label: 'All trades' },
  { key: 'plumber', label: 'Plumber' },
  { key: 'electrician', label: 'Electrician' },
  { key: 'builder', label: 'Builder' },
  { key: 'decorator', label: 'Decorator' },
  { key: 'roofer', label: 'Roofer' },
  { key: 'carpenter', label: 'Carpenter' },
  { key: 'gardener', label: 'Gardener' },
  { key: 'locksmith', label: 'Locksmith' },
];

export function TrustedTrades({ propertyLat, propertyLng }: TrustedTradesProps) {
  const [selectedTrade, setSelectedTrade] = useState('');
  const [showAll, setShowAll] = useState(false);

  const { data: trades, isLoading } = useQuery({
    queryKey: ['trades', propertyLat, propertyLng, selectedTrade],
    queryFn: () => getNearbyTrades({
      lat: propertyLat!,
      lng: propertyLng!,
      trade: selectedTrade || undefined,
      radiusKm: 10,
    }),
    enabled: !!propertyLat && !!propertyLng,
    staleTime: 86_400_000,
    retry: 1,
  });

  if (!propertyLat || !propertyLng) return null;

  const displayTrades = showAll ? (trades ?? []) : (trades ?? []).slice(0, 4);

  return (
    <div className="rounded-2xl border border-border bg-white overflow-hidden">
      <div className="px-4 py-3 bg-gradient-to-r from-[#0F2942] to-[#0E7490] flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
          <Wrench className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">Trusted Local Trades</p>
          <p className="text-[11px] text-white/60">Nearby verified tradespeople</p>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {/* Trade type filter */}
        <div className="flex flex-wrap gap-1.5">
          {TRADE_TYPES.slice(0, 5).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => { setSelectedTrade(key); setShowAll(true); }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors border ${
                selectedTrade === key
                  ? 'bg-teal-50 border-teal-200 text-teal-700'
                  : 'bg-surface-muted border-border text-txt-muted hover:bg-surface-subtle'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading && (
          <div className="flex items-center gap-2 py-4 text-txt-muted">
            <Loader2 className="w-4 h-4 animate-spin text-teal-500" />
            <span className="text-sm">Finding nearby trades…</span>
          </div>
        )}

        {!isLoading && displayTrades.length === 0 && (
          <p className="text-sm text-txt-faint text-center py-4">
            No tradespeople found nearby. Try a different trade type.
          </p>
        )}

        {displayTrades.map((trade) => (
          <div key={trade.id} className="flex items-center gap-3 p-3 rounded-xl border border-surface-muted hover:border-teal-200 hover:bg-surface-muted transition-all">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: trade.verified ? 'linear-gradient(135deg, #0F2942, #0E7490)' : '#f1f5f9' }}>
              {trade.verified
                ? <Shield className="w-5 h-5 text-white" />
                : <Wrench className="w-5 h-5 text-txt-faint" />
              }
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-semibold text-txt truncate">{trade.name}</p>
                {trade.verified && (
                  <span className="px-1.5 py-0.5 bg-teal-50 text-teal-700 rounded text-[9px] font-bold uppercase">Verified</span>
                )}
              </div>
              <p className="text-[11px] text-txt-faint capitalize">{trade.trade} · {trade.distanceMiles} mi away</p>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="flex items-center gap-0.5">
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                  <span className="text-[11px] font-semibold text-txt-secondary">{trade.rating.toFixed(1)}</span>
                </div>
                <span className="text-[10px] text-txt-faint">({trade.reviewCount} reviews)</span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              {trade.phone && (
                <a href={`tel:${trade.phone}`}
                  className="w-7 h-7 rounded-full bg-surface-subtle hover:bg-teal-50 flex items-center justify-center text-txt-muted hover:text-teal-600 transition-colors">
                  <Phone className="w-3.5 h-3.5" />
                </a>
              )}
              {trade.website && (
                <a href={trade.website} target="_blank" rel="noopener noreferrer"
                  className="w-7 h-7 rounded-full bg-surface-subtle hover:bg-teal-50 flex items-center justify-center text-txt-muted hover:text-teal-600 transition-colors">
                  <Globe className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        ))}

        {(trades?.length ?? 0) > 4 && !showAll && (
          <button
            onClick={() => setShowAll(true)}
            className="w-full text-center text-xs font-semibold text-teal-600 hover:text-teal-700 py-2 flex items-center justify-center gap-1"
          >
            Show all {trades?.length} trades <ChevronDown className="w-3 h-3" />
          </button>
        )}

        <p className="text-[10px] text-txt-faint flex items-center gap-1">
          <MapPin className="w-3 h-3" /> Data sourced from OpenStreetMap. Verify credentials before hiring.
        </p>
      </div>
    </div>
  );
}
