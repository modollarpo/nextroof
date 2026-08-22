'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Bed, Bath, Square, MapPin, MoreVertical, Pencil, Eye,
  Upload, Trash2, Globe, Home, ChevronLeft, ChevronRight
} from 'lucide-react';
import { Badge } from '@/components/ui/index';
import { publishProperty, deleteProperty } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';
import { toast } from 'react-hot-toast';
import { isImageMedia } from '@/lib/utils/media';

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  published:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  draft:       { bg: 'bg-slate-100', text: 'text-slate-600',   dot: 'bg-slate-400' },
  available:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  under_offer: { bg: 'bg-amber-50',  text: 'text-amber-700',   dot: 'bg-amber-500' },
  sold:        { bg: 'bg-slate-100', text: 'text-slate-600',   dot: 'bg-slate-500' },
  let:         { bg: 'bg-purple-50', text: 'text-purple-700',  dot: 'bg-purple-500' },
  unavailable: { bg: 'bg-red-50',    text: 'text-red-700',     dot: 'bg-red-500' },
};

interface DashboardPropertyGridCardProps {
  property: any;
}

export function DashboardPropertyGridCard({ property: p }: DashboardPropertyGridCardProps) {
  const router = useRouter();
  const [publishing, setPublishing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const photos = p.media?.filter(isImageMedia) ?? [];
  const primaryPhoto = photos.find((m: any) => m.isPrimary) ?? photos[0];
  const [photoIdx, setPhotoIdx] = useState(0);
  const currentPhoto = photos[photoIdx] ?? primaryPhoto;
  const statusStyle = STATUS_STYLES[p.status] ?? STATUS_STYLES.draft;

  const handlePublish = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (publishing) return;
    setPublishing(true);
    try {
      await publishProperty(p.id);
      toast.success('Published');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Publish failed');
    } finally {
      setPublishing(false);
      setMenuOpen(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete ${p.addressLine1}?`)) return;
    try {
      await deleteProperty(p.id);
      toast.success('Deleted');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Delete failed');
    } finally {
      setMenuOpen(false);
    }
  };

  return (
    <Link
      href={`/dashboard/properties/${p.id}`}
      className="group block bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-md hover:border-teal-200 transition-all duration-200"
    >
      {/* Thumbnail */}
      <div className="relative aspect-[16/10] overflow-hidden bg-slate-100 group/carousel">
        {currentPhoto ? (
          <Image
            src={currentPhoto.url}
            alt={p.addressLine1}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Home className="w-8 h-8 text-slate-200" />
          </div>
        )}

        {/* Photo carousel */}
        {photos.length > 1 && (
          <>
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPhotoIdx(i => (i === 0 ? photos.length - 1 : i - 1)); }}
              className="absolute top-1/2 left-1.5 -translate-y-1/2 w-6 h-6 rounded-full bg-white/90 shadow flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-3 h-3 text-slate-600" />
            </button>
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPhotoIdx(i => (i === photos.length - 1 ? 0 : i + 1)); }}
              className="absolute top-1/2 right-1.5 -translate-y-1/2 w-6 h-6 rounded-full bg-white/90 shadow flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-3 h-3 text-slate-600" />
            </button>
          </>
        )}

        {/* Status badge */}
        <div className="absolute top-2 left-2">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm ${statusStyle.bg} ${statusStyle.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
            {p.status}
          </span>
        </div>

        {/* Photo count */}
        {photos.length > 1 && (
          <div className="absolute bottom-2 right-2 bg-black/50 backdrop-blur-sm text-white text-[10px] font-medium px-1.5 py-0.5 rounded-md">
            {photos.length} photos
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3">
        {/* Price + type */}
        <div className="flex items-center justify-between mb-1.5">
          <p className="text-base font-bold text-slate-900">
            {formatCurrency(Number(p.price), p.currency)}
            {p.listingType === 'rental' && <span className="text-xs font-normal text-slate-400">/mo</span>}
          </p>
          <span className="text-[10px] text-slate-400 uppercase font-medium tracking-wide">{p.listingType}</span>
        </div>

        {/* Address */}
        <p className="text-sm font-medium text-slate-700 truncate mb-0.5">{p.addressLine1}</p>
        <p className="text-xs text-slate-500 flex items-center gap-1 truncate mb-2">
          <MapPin className="w-3 h-3 shrink-0" />
          {p.city}{p.postcode ? `, ${p.postcode}` : ''}
        </p>

        {/* Specs row */}
        <div className="flex items-center gap-2.5 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
          <span className="flex items-center gap-1"><Bed className="w-3 h-3" />{p.bedrooms ?? '—'}</span>
          <span className="flex items-center gap-1"><Bath className="w-3 h-3" />{p.bathrooms ?? '—'}</span>
          {p.sqm && <span className="flex items-center gap-1"><Square className="w-3 h-3" />{p.sqm}m²</span>}
          <span className="ml-auto capitalize text-slate-400">{p.propertyType}</span>
        </div>

        {/* Action bar */}
        <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100">
          <Link
            href={`/dashboard/properties/${p.id}/edit`}
            onClick={(e) => e.stopPropagation()}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 transition-colors"
          >
            <Pencil className="w-3 h-3" /> Edit
          </Link>
          {p.status !== 'published' ? (
            <button
              onClick={handlePublish}
              disabled={publishing}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium text-white bg-teal-500 hover:bg-teal-600 transition-colors disabled:opacity-50"
            >
              <Globe className="w-3 h-3" /> {publishing ? '…' : 'Publish'}
            </button>
          ) : (
            <Link
              href={`/dashboard/properties/${p.id}`}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 transition-colors"
            >
              <Eye className="w-3 h-3" /> View
            </Link>
          )}
          <button
            onClick={handleDelete}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </Link>
  );
}
