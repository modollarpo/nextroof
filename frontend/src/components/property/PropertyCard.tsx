'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, HeartOff, Bed, Bath, Square, MapPin, Zap, TrendingUp } from 'lucide-react';
import { Badge } from '@/components/ui/index';
import { saveProperty, unsaveProperty } from '@/lib/api/index';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

// ── PropertyCard ───────────────────────────────────────────────
interface PropertyCardProps {
  property: any;
  saved?: boolean;
  onSaveToggle?: (id: string, saved: boolean) => void;
  showAgent?: boolean;
  className?: string;
}

const STATUS_BADGE: Record<string, any> = {
  available:   { color: 'green',  label: 'Available' },
  under_offer: { color: 'amber',  label: 'Under Offer' },
  sold:        { color: 'slate',  label: 'Sold' },
  let:         { color: 'purple', label: 'Let' },
  draft:       { color: 'slate',  label: 'Draft' },
};

export function PropertyCard({ property: p, saved = false, onSaveToggle, showAgent = false, className = '' }: PropertyCardProps) {
  const [isSaved, setIsSaved] = useState(saved);
  const [saving, setSaving] = useState(false);
  const user = useAuthStore(s => s.user);
  const router = useRouter();
  const badge = STATUS_BADGE[p.status] ?? STATUS_BADGE.available;
  const primaryPhoto = p.media?.find((m: any) => m.isPrimary) ?? p.media?.[0];

  async function toggleSave(e: React.MouseEvent) {
    e.preventDefault();
    if (!user) { toast('Please sign in to save properties'); router.push('/login'); return; }
    if (saving) return;
    setSaving(true);
    try {
      if (isSaved) { await unsaveProperty(p.id); setIsSaved(false); }
      else         { await saveProperty(p.id);   setIsSaved(true);  }
      onSaveToggle?.(p.id, !isSaved);
    } catch {} finally { setSaving(false); }
  }

  return (
    <Link href={`/properties/${p.id}`} className={`card-hover flex flex-col group ${className}`}>
      {/* Photo */}
      <div className="relative aspect-[4/3] overflow-hidden rounded-t-xl bg-slate-100">
        {primaryPhoto ? (
          <Image
            src={primaryPhoto.url}
            alt={p.addressLine1}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, 340px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            <Square className="w-12 h-12" />
          </div>
        )}
        {/* Badges overlay */}
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge color={badge.color}>{badge.label}</Badge>
          {p.listingType === 'rental' && <Badge color="blue">To Let</Badge>}
        </div>
        {/* Save button */}
        <button
          onClick={toggleSave}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow hover:bg-white transition-colors"
          aria-label={isSaved ? 'Remove from saved' : 'Save property'}
        >
          {isSaved
            ? <Heart className="w-4 h-4 text-red-500 fill-current" />
            : <Heart className="w-4 h-4 text-slate-400" />}
        </button>
        {/* EPC */}
        {p.epcRating && (
          <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-white/90 rounded-full px-2 py-0.5 text-xs font-semibold">
            <Zap className="w-3 h-3 text-green-600" /> {p.epcRating}
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2 mb-2">
          <p className="font-bold text-lg text-slate-900 leading-tight">
            {p.currency} {Number(p.price).toLocaleString()}
            {p.listingType === 'rental' && <span className="text-sm font-normal text-slate-500">/mo</span>}
          </p>
          {p.aiScore && (
            <div className="flex items-center gap-1 text-xs text-blue-600 shrink-0">
              <TrendingUp className="w-3 h-3" />
              {p.aiScore.toFixed(1)}
            </div>
          )}
        </div>

        <p className="text-sm font-medium text-slate-800 truncate">{p.addressLine1}</p>
        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 mb-3">
          <MapPin className="w-3 h-3 shrink-0" />
          {p.city}, {p.postcode}
        </p>

        {/* Specs */}
        <div className="flex items-center gap-4 text-xs text-slate-600 mt-auto pt-3 border-t border-slate-50">
          <span className="flex items-center gap-1"><Bed className="w-3.5 h-3.5" />{p.bedrooms} bed</span>
          <span className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" />{p.bathrooms} bath</span>
          {p.sqm && <span className="flex items-center gap-1"><Square className="w-3.5 h-3.5" />{p.sqm}m²</span>}
          <span className="ml-auto text-slate-400 capitalize">{p.propertyType}</span>
        </div>

        {showAgent && p.agent && (
          <div className="mt-3 pt-3 border-t border-slate-50 flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-bold">
              {p.agent.firstName?.[0]}
            </div>
            <p className="text-xs text-slate-500">{p.agent.firstName} {p.agent.lastName}</p>
          </div>
        )}
      </div>
    </Link>
  );
}

// ── PropertyFilters (sidebar/drawer for search) ────────────────
interface PropertyFiltersProps {
  filters: any;
  onChange: (filters: any) => void;
}

const PROPERTY_TYPES = ['flat', 'house', 'bungalow', 'maisonette', 'studio', 'land'];
const LISTING_TYPES  = [{ value: 'sale', label: 'For Sale' }, { value: 'rental', label: 'To Rent' }];

export function PropertyFilters({ filters, onChange }: PropertyFiltersProps) {
  const update = (key: string, value: any) => onChange({ ...filters, [key]: value });

  return (
    <div className="space-y-5">
      {/* Listing type */}
      <div>
        <label className="label">Listing Type</label>
        <div className="flex gap-2">
          {LISTING_TYPES.map(lt => (
            <button
              key={lt.value}
              onClick={() => update('listingType', lt.value)}
              className={`flex-1 py-2 rounded-lg border text-sm font-medium transition-colors ${
                filters.listingType === lt.value
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
              }`}
            >
              {lt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Price range */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Min Price</label>
          <input type="number" className="input" placeholder="£0" value={filters.minPrice ?? ''} onChange={e => update('minPrice', e.target.value)} />
        </div>
        <div>
          <label className="label">Max Price</label>
          <input type="number" className="input" placeholder="Any" value={filters.maxPrice ?? ''} onChange={e => update('maxPrice', e.target.value)} />
        </div>
      </div>

      {/* Bedrooms */}
      <div>
        <label className="label">Min Bedrooms</label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, '5+'].map(b => (
            <button
              key={b}
              onClick={() => update('minBeds', b === '5+' ? 5 : b)}
              className={`flex-1 py-2 rounded-lg border text-sm font-medium ${
                filters.minBeds === (b === '5+' ? 5 : b)
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      {/* Property types */}
      <div>
        <label className="label">Property Type</label>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_TYPES.map(pt => {
            const selected = (filters.propertyTypes ?? []).includes(pt);
            return (
              <button
                key={pt}
                onClick={() => {
                  const current = filters.propertyTypes ?? [];
                  update('propertyTypes', selected ? current.filter((t: string) => t !== pt) : [...current, pt]);
                }}
                className={`px-3 py-1.5 rounded-full border text-xs font-medium capitalize transition-colors ${
                  selected ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                }`}
              >
                {pt}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
