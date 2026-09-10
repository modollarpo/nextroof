'use client';
import { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, HeartOff, Bed, Bath, Sofa, Square, MapPin, Zap, TrendingUp, ChevronLeft, ChevronRight, Pencil, Upload, MoreVertical } from 'lucide-react';
import { Badge } from '@/components/ui/index';
import { saveProperty, unsaveProperty, publishProperty } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';
import { isImageMedia } from '@/lib/utils/media';
import type { Property, PropertyFilters } from '@/types/property';

// ── PropertyCard ───────────────────────────────────────────────
interface PropertyCardProps {
  property: Property;
  saved?: boolean;
  onSaveToggle?: (id: string, saved: boolean) => void;
  showAgent?: boolean;
  showActions?: boolean;
  className?: string;
  detailPath?: string;
}

const STATUS_BADGE: Record<string, { color: 'green' | 'blue' | 'amber' | 'red' | 'slate' | 'purple' | 'orange'; label: string }> = {
  available:   { color: 'green',  label: 'Available' },
  under_offer: { color: 'amber',  label: 'Under Offer' },
  sold:        { color: 'slate',  label: 'Sold' },
  let:         { color: 'purple', label: 'Let' },
  draft:       { color: 'slate',  label: 'Draft' },
  unpublished: { color: 'slate',  label: 'Unpublished' },
};

export function PropertyCard({ property: p, saved = false, onSaveToggle, showAgent = false, showActions = false, className = '', detailPath }: PropertyCardProps) {
  const [isSaved, setIsSaved] = useState(saved);
  const [saving, setSaving] = useState(false);
  const user = useAuthStore(s => s.user);
  const router = useRouter();
  // A live "published" listing is implied by its presence — only surface a badge
  // for meaningful lifecycle states, or for promoted (Featured/Sponsored) stock.
  const badge = p.featured
    ? { color: 'purple' as const, label: 'Featured' }
    : p.sponsored
      ? { color: 'orange' as const, label: 'Sponsored' }
      : STATUS_BADGE[p.status];
  const photos = p.media?.filter(isImageMedia) ?? [];
  const primaryPhoto = photos.find((m) => m.isPrimary) ?? photos[0];
  const [photoIdx, setPhotoIdx] = useState(0);
  const currentPhoto = photos[photoIdx] ?? primaryPhoto;
  const touchStartX = useRef(0);
  const touchDelta = useRef(0);

  const prevPhoto = useCallback((e?: React.MouseEvent) => { e?.preventDefault(); e?.stopPropagation(); setPhotoIdx(i => i === 0 ? photos.length - 1 : i - 1); }, [photos.length]);
  const nextPhoto = useCallback((e?: React.MouseEvent) => { e?.preventDefault(); e?.stopPropagation(); setPhotoIdx(i => i === photos.length - 1 ? 0 : i + 1); }, [photos.length]);

  const onTouchStart = useCallback((e: React.TouchEvent) => { touchStartX.current = e.touches[0].clientX; touchDelta.current = 0; }, []);
  const onTouchMove = useCallback((e: React.TouchEvent) => { touchDelta.current = e.touches[0].clientX - touchStartX.current; }, []);
  const onTouchEnd = useCallback(() => {
    if (Math.abs(touchDelta.current) > 40) {
      if (touchDelta.current > 0) prevPhoto(); else nextPhoto();
    }
  }, [prevPhoto, nextPhoto]);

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

  const handlePublish = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await publishProperty(p.id);
      toast.success('Property published');
      router.refresh();
    } catch (err) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr?.response?.data?.message ?? 'Publish failed');
    }
  };

  return (
    <div className={`card-hover group h-full ${className}`}>
      <Link href={detailPath || `/properties/${p.id}`} className="flex flex-col h-full">
        {/* Photo carousel */}
        <div
          className="relative aspect-[4/3] overflow-hidden rounded-t-xl bg-surface-subtle"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        >
          {photos.length > 0 ? (
            <div
              className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.25,1,0.5,1)]"
              style={{ transform: `translateX(-${photoIdx * 100}%)` }}
            >
              {photos.map((photo, i) => (
                <div key={i} className="relative w-full h-full flex-shrink-0">
                  <Image
                    src={photo.url}
                    alt={p.addressLine1}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, 340px"
                    unoptimized
                    loading={i === 0 ? 'eager' : 'lazy'}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-txt-faint">
              <Square className="w-12 h-12" />
            </div>
          )}
          
          {/* Carousel controls */}
          {photos.length > 1 && (
            <>
              <button
                onClick={prevPhoto}
                className="absolute top-1/2 left-2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 backdrop-blur shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white text-txt-secondary z-10"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={nextPhoto}
                className="absolute top-1/2 right-2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 backdrop-blur shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white text-txt-secondary z-10"
                aria-label="Next image"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              
              {/* Dots — show up to 7 with scrolling for more */}
              <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 px-4 z-10">
                {photos.slice(0, 7).map((_m, i: number) => (
                  <button
                    key={i}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPhotoIdx(i); }}
                    className={`h-1.5 rounded-full transition-all shadow-sm ${i === photoIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/60 hover:bg-white/80'}`}
                    aria-label={`Go to image ${i + 1}`}
                  />
                ))}
                {photos.length > 7 && <span className="text-[10px] text-white/70 ml-0.5">+{photos.length - 7}</span>}
              </div>
            </>
          )}
          
          {/* Badges overlay */}
          <div className="absolute top-3 left-3 flex gap-1.5">
            {badge && <Badge color={badge.color}>{badge.label}</Badge>}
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
              : <Heart className="w-4 h-4 text-txt-faint" />}
          </button>
          {/* EPC */}
          {p.epcRating && (
            <div className={`absolute bottom-3 right-3 flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold shadow-sm ${
              ['A','B'].includes(p.epcRating.toUpperCase()) ? 'bg-emerald-500 text-white' :
              ['C'].includes(p.epcRating.toUpperCase()) ? 'bg-lime-500 text-white' :
              ['D'].includes(p.epcRating.toUpperCase()) ? 'bg-amber-500 text-white' :
              'bg-red-500 text-white'
            }`}>
              <Zap className="w-3 h-3" /> EPC {p.epcRating}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4 flex flex-col flex-1">
          <div className="flex items-start justify-between gap-2 mb-2">
            <p className="font-bold text-lg text-txt leading-tight">
              {formatCurrency(Number(p.price), p.currency)}
              {p.listingType === 'rental' && <span className="text-sm font-normal text-txt-muted">/mo</span>}
            </p>
            {p.aiScore && (
              <div className="flex items-center gap-1 text-xs text-blue-600 shrink-0">
                <TrendingUp className="w-3 h-3" />
                {p.aiScore.toFixed(1)}
              </div>
            )}
          </div>

          <p className="text-sm font-medium text-txt truncate">{p.addressLine1}</p>
          <p className="text-xs text-txt-muted flex items-center gap-1 mt-0.5 mb-3">
            <MapPin className="w-3 h-3 shrink-0" />
            {p.city}, {p.postcode}
          </p>

          {/* Price per sqm + specs */}
          <div className="flex items-center gap-4 text-xs text-txt-muted mt-auto pt-3 border-t border-surface-muted flex-wrap">
            <span className="flex items-center gap-1"><Bed className="w-3.5 h-3.5" />{p.bedrooms} bed</span>
            <span className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" />{p.bathrooms} bath</span>
            {p.receptions != null && p.receptions > 0 && (
              <span className="flex items-center gap-1"><Sofa className="w-3.5 h-3.5" />{p.receptions} rec</span>
            )}
            {p.sqm && <span className="flex items-center gap-1"><Square className="w-3.5 h-3.5" />{p.sqm}m²</span>}
            {p.propertyType && (
              <span className={`text-[10px] font-medium text-txt-faint bg-surface-muted px-1.5 py-0.5 rounded capitalize ${!p.sqm ? 'ml-auto' : ''}`}>{p.propertyType}</span>
            )}
            {p.sqm && Number(p.price) > 0 && (
              <span className="text-[11px] text-txt-faint ml-auto tabular-nums">
                {formatCurrency(Math.round(Number(p.price) / Number(p.sqm)), p.currency)}/m²
              </span>
            )}
          </div>

          {showAgent && p.agent && (
            <div className="mt-3 pt-3 border-t border-surface-muted flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-info-light text-info-dark text-xs flex items-center justify-center font-bold">
                {p.agent.firstName?.[0]}
              </div>
              <p className="text-xs text-txt-muted">{p.agent.firstName} {p.agent.lastName}</p>
            </div>
          )}
        </div>
      </Link>

      {/* Dashboard actions bar */}
      {showActions && (
        <div className="px-4 pb-4 flex gap-2">
          <Link
            href={`/dashboard/properties/${p.id}/edit`}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-border text-xs font-medium text-txt-muted hover:bg-surface-muted hover:border-border-strong transition-colors"
          >
            <Pencil className="w-3 h-3" /> Edit
          </Link>
          {p.status !== 'published' ? (
            <button
              onClick={handlePublish}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-500 text-white text-xs font-medium hover:bg-teal-600 transition-colors"
            >
              <Upload className="w-3 h-3" /> Publish
            </button>
          ) : (
            <Link
              href={`/dashboard/properties/${p.id}`}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-teal-50 text-teal-700 text-xs font-medium hover:bg-teal-100 transition-colors"
            >
              View
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

// ── PropertyFilters (sidebar/drawer for search) ────────────────
interface PropertyFiltersProps {
  filters: PropertyFilters;
  onChange: (filters: PropertyFilters) => void;
}

const PROPERTY_TYPES = ['flat', 'house', 'bungalow', 'maisonette', 'studio', 'land'];
const LISTING_TYPES  = [{ value: 'sale', label: 'For Sale' }, { value: 'rental', label: 'To Rent' }];

export function PropertyFilters({ filters, onChange }: PropertyFiltersProps) {
  const update = (key: string, value: string | number | string[] | undefined) => onChange({ ...filters, [key]: value });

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
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-txt-secondary border-border hover:border-teal-300'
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
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-white text-txt-muted border-border hover:border-teal-300'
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
                  selected ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-txt-muted border-border hover:border-teal-300'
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
