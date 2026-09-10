'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Bed, Bath, Square, MapPin, MoreVertical, Pencil, Eye,
  Upload, Trash2, Calendar, ChevronDown, Globe, FileText,
  Zap, Home, Check
} from 'lucide-react';
import { Badge } from '@/components/ui/index';
import { publishProperty, deleteProperty } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';
import { toast } from 'react-hot-toast';
import { isImageMedia, PLACEHOLDER_IMAGE } from '@/lib/utils/media';

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  published:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  draft:       { bg: 'bg-surface-subtle', text: 'text-txt-muted',   dot: 'bg-slate-400' },
  available:   { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  under_offer: { bg: 'bg-amber-50',  text: 'text-amber-700',   dot: 'bg-amber-500' },
  sold:        { bg: 'bg-surface-subtle', text: 'text-txt-muted',   dot: 'bg-surface-muted0' },
  let:         { bg: 'bg-purple-50', text: 'text-purple-700',  dot: 'bg-purple-500' },
  unavailable: { bg: 'bg-red-50',    text: 'text-red-700',     dot: 'bg-red-500' },
};

interface DashboardPropertyRowProps {
  property: any;
  selected?: boolean;
  onToggle?: (id: string) => void;
}

export function DashboardPropertyRow({ property: p, selected, onToggle }: DashboardPropertyRowProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const photos = p.media?.filter(isImageMedia) ?? [];
  const primaryPhoto = photos.find((m: any) => m.isPrimary) ?? photos[0];
  const statusStyle = STATUS_STYLES[p.status] ?? STATUS_STYLES.draft;

  const handlePublish = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (publishing) return;
    setPublishing(true);
    try {
      await publishProperty(p.id);
      toast.success('Property published');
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
      toast.success('Property deleted');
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
      className="group flex items-center gap-4 px-4 py-3 border-b border-surface-muted hover:bg-surface-muted/80 transition-colors"
    >
      {/* Bulk select */}
      {onToggle && (
        <span
          role="checkbox"
          aria-checked={!!selected}
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(p.id); }}
          onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onToggle(p.id); } }}
          className={`flex items-center justify-center w-5 h-5 rounded border shrink-0 cursor-pointer transition-colors ${selected ? 'bg-teal-500 border-teal-500' : 'bg-white border-border-strong hover:border-teal-400'}`}
        >
          {selected && <Check className="w-3.5 h-3.5 text-white" />}
        </span>
      )}

      {/* Thumbnail */}
      <div className="relative w-20 h-16 rounded-lg overflow-hidden bg-surface-subtle shrink-0">
        {primaryPhoto ? (
          <Image
            src={primaryPhoto.url}
            alt={p.addressLine1}
            fill
            className="object-cover"
            sizes="80px"
            unoptimized
            onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMAGE; }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Home className="w-5 h-5 text-txt-faint" />
          </div>
        )}
      </div>

      {/* Main info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${statusStyle.bg} ${statusStyle.text}`}>
            <span className={`w-1 h-1 rounded-full ${statusStyle.dot}`} />
            {p.status}
          </span>
          <span className="text-[10px] text-txt-faint uppercase font-medium">{p.listingType}</span>
        </div>
        <p className="text-sm font-semibold text-txt truncate">{p.addressLine1}</p>
        <p className="text-xs text-txt-muted flex items-center gap-1 truncate">
          <MapPin className="w-3 h-3 shrink-0" />
          {p.city}{p.postcode ? `, ${p.postcode}` : ''}
        </p>
      </div>

      {/* Specs */}
      <div className="hidden sm:flex items-center gap-3 text-xs text-txt-muted shrink-0">
        <span className="flex items-center gap-1"><Bed className="w-3.5 h-3.5" />{p.bedrooms ?? '—'}</span>
        <span className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" />{p.bathrooms ?? '—'}</span>
        {p.sqm && <span className="flex items-center gap-1"><Square className="w-3.5 h-3.5" />{p.sqm}m²</span>}
        <span className="flex items-center gap-1 capitalize"><Home className="w-3.5 h-3.5" />{p.propertyType}</span>
      </div>

      {/* Price */}
      <div className="text-right shrink-0 w-28">
        <p className="text-sm font-bold text-txt">
          {formatCurrency(Number(p.price), p.currency)}
        </p>
        {p.listingType === 'rental' && (
          <p className="text-[10px] text-txt-faint">/mo</p>
        )}
      </div>

      {/* Agent */}
      <div className="hidden lg:block w-32 shrink-0">
        {p.agent ? (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-teal-500 to-blue-500 text-white text-[10px] font-bold flex items-center justify-center">
              {p.agent.firstName?.[0]}{p.agent.lastName?.[0]}
            </div>
            <span className="text-xs text-txt-muted truncate">{p.agent.firstName}</span>
          </div>
        ) : (
          <span className="text-xs text-txt-faint">Unassigned</span>
        )}
      </div>

      {/* Date */}
      <div className="hidden md:block w-24 shrink-0 text-right">
        <p className="text-[11px] text-txt-faint">
          {p.publishedAt
            ? new Date(p.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
            : p.createdAt
              ? new Date(p.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
              : '—'}
        </p>
      </div>

      {/* Actions */}
      <div className="relative shrink-0" onClick={(e) => e.preventDefault()}>
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="p-1.5 rounded-lg text-txt-faint hover:text-txt-muted hover:bg-surface-subtle transition-colors"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-lg border border-border py-1 z-20">
              <Link
                href={`/dashboard/properties/${p.id}`}
                className="flex items-center gap-2 px-3 py-2 text-sm text-txt-secondary hover:bg-surface-muted"
                onClick={() => setMenuOpen(false)}
              >
                <Eye className="w-4 h-4 text-txt-faint" /> View Details
              </Link>
              <Link
                href={`/dashboard/properties/${p.id}/edit`}
                className="flex items-center gap-2 px-3 py-2 text-sm text-txt-secondary hover:bg-surface-muted"
                onClick={() => setMenuOpen(false)}
              >
                <Pencil className="w-4 h-4 text-txt-faint" /> Edit
              </Link>
              {p.status !== 'published' && (
                <button
                  onClick={handlePublish}
                  disabled={publishing}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50 w-full text-left disabled:opacity-50"
                >
                  <Globe className="w-4 h-4" /> {publishing ? 'Publishing…' : 'Publish'}
                </button>
              )}
              <div className="my-1 border-t border-surface-muted" />
              <button
                onClick={handleDelete}
                className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 w-full text-left"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          </>
        )}
      </div>
    </Link>
  );
}
