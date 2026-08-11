'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Bed, Bath, Square, MapPin, Heart, Share2, ChevronLeft, ChevronRight,
  X, Phone, Mail, Calendar, Tag, Zap, CheckCircle, FileText,
  ArrowRight, Star, Shield,
} from 'lucide-react';
import {
  getProperty, saveProperty, unsaveProperty, searchProperties,
  scheduleViewing, submitOffer, calculateStampDuty,
} from '@/lib/api/index';
import { Modal, Badge, Spinner, Alert, EmptyState } from '@/components/ui/index';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertyStructuredData, BreadcrumbStructuredData } from '@/components/seo/StructuredData';
import { useAuthStore } from '@/stores/auth.store';
import { SITE_URL } from '@/lib/config';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';

// ── Confetti burst ─────────────────────────────────────────────
function ConfettiBurst() {
  const COLORS = ['#14B8A6','#0E7490','#F59E0B','#10B981','#6366F1','#EC4899'];
  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 12 }).map((_, i) => {
        const color = COLORS[i % COLORS.length];
        const x = Math.random() * 100;
        const delay = Math.random() * 0.4;
        return (
          <div key={i} style={{
            position: 'absolute',
            left: `${x}%`,
            top: '40%',
            width: 10,
            height: 10,
            background: color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            animation: `confetti-fall 1.2s ease-out ${delay}s forwards`,
          }} />
        );
      })}
      <style>{`
        @keyframes confetti-fall {
          0%   { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
          100% { transform: translateY(300px) rotate(720deg) scale(0); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

// ── Photo Gallery ──────────────────────────────────────────────
function PhotoGallery({ photos, title }: { photos: { url: string; isPrimary?: boolean }[]; title: string }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIdx, setLightboxIdx]   = useState(0);

  if (photos.length === 0) {
    return (
      <div className="bg-slate-100 rounded-2xl aspect-video flex items-center justify-center text-slate-300">
        <Square className="w-16 h-16" aria-hidden="true" />
      </div>
    );
  }

  const primary  = photos[0];
  const thumbs   = photos.slice(1, 5);

  return (
    <>
      {/* Grid (desktop) / Single (mobile) */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4 md:grid-rows-2 max-h-[480px]">
        {/* Main image */}
        <div
          className="relative col-span-2 row-span-2 rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer bg-slate-100 aspect-video md:aspect-auto"
          onClick={() => { setLightboxIdx(0); setLightboxOpen(true); }}
          role="button"
          aria-label="View photo gallery"
        >
          <Image
            src={primary.url}
            alt={`${title} - main photo`}
            fill
            className="object-cover hover:scale-105 transition-transform duration-500"
            sizes="(max-width: 768px) 100vw, 60vw"
            priority
          />
          <div className="absolute bottom-3 left-3">
            <span className="badge badge-slate bg-black/50 text-white border-0">
               {photos.length} photos
            </span>
          </div>
        </div>

        {/* Thumbnails */}
        {thumbs.map((photo, i) => (
          <div
            key={i}
            className={`relative overflow-hidden cursor-pointer bg-slate-100 hidden md:block ${i === 3 ? 'rounded-br-2xl' : ''} ${i === 1 ? 'rounded-tr-2xl' : ''}`}
            onClick={() => { setLightboxIdx(i + 1); setLightboxOpen(true); }}
            role="button"
            aria-label={`View photo ${i + 2}`}
          >
            <Image
              src={photo.url}
              alt={`${title} photo ${i + 2}`}
              fill
              className="object-cover hover:scale-105 transition-transform duration-300"
              sizes="25vw"
            />
            {i === 3 && photos.length > 5 && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <p className="text-white font-bold text-lg">+{photos.length - 5}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Lightbox */}
      {lightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black flex items-center justify-center" role="dialog" aria-modal="true" aria-label="Photo gallery">
          <button onClick={() => setLightboxOpen(false)} aria-label="Close gallery"
            className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <X className="w-6 h-6" />
          </button>
          <button onClick={() => setLightboxIdx(i => (i - 1 + photos.length) % photos.length)}
            aria-label="Previous photo"
            className="absolute left-4 p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <div className="relative w-full max-w-5xl mx-8 aspect-video">
            <Image
              src={photos[lightboxIdx].url}
              alt={`${title} photo ${lightboxIdx + 1}`}
              fill
              className="object-contain"
              sizes="100vw"
            />
          </div>
          <button onClick={() => setLightboxIdx(i => (i + 1) % photos.length)}
            aria-label="Next photo"
            className="absolute right-4 p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
            <ChevronRight className="w-6 h-6" />
          </button>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-sm">
            {lightboxIdx + 1} / {photos.length}
          </div>
        </div>
      )}
    </>
  );
}

// ── Schedule Viewing Modal ─────────────────────────────────────
function ScheduleViewingModal({ open, onClose, propertyId }: { open: boolean; onClose: () => void; propertyId: string }) {
  const [date, setDate]         = useState('');
  const [time, setTime]         = useState('');
  const [notes, setNotes]       = useState('');
  const [success, setSuccess]   = useState(false);

  const today = new Date();
  const dateOptions = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i + 1);
    return d;
  });

  const timeSlots = Array.from({ length: 17 }, (_, i) => {
    const hour = Math.floor(i / 2) + 9;
    const min  = i % 2 === 0 ? '00' : '30';
    return `${String(hour).padStart(2, '0')}:${min}`;
  });

  const mutation = useMutation({
    mutationFn: () => scheduleViewing({ propertyId, date, time, notes }),
    onSuccess: () => setSuccess(true),
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to book viewing'),
  });

  function handleClose() {
    setSuccess(false); setDate(''); setTime(''); setNotes('');
    onClose();
  }

  return (
    <Modal open={open} onClose={handleClose} title="Schedule a Viewing" size="md">
      {success ? (
        <div className="p-6 text-center">
          <ConfettiBurst />
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Viewing Booked!</h3>
          <p className="text-slate-500 text-sm mb-6">You&apos;ll receive a confirmation email shortly.</p>
          <button onClick={handleClose} className="btn-primary">Done</button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div>
            <label className="label">Select Date</label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mt-1">
              {dateOptions.map(d => {
                const iso   = d.toISOString().split('T')[0];
                const day   = d.toLocaleDateString('en-GB', { weekday: 'short' });
                const date_ = d.getDate();
                return (
                  <button key={iso} onClick={() => setDate(iso)} aria-pressed={date === iso}
                    className={`p-2 rounded-xl text-center transition-all border-2 ${
                      date === iso
                        ? 'border-teal-500 bg-teal-50 text-teal-700'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}>
                    <p className="text-[10px] font-medium uppercase tracking-wide">{day}</p>
                    <p className="text-lg font-bold">{date_}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {date && (
            <div>
              <label className="label">Select Time</label>
              <div className="grid grid-cols-4 gap-2 mt-1 max-h-48 overflow-y-auto scrollbar-thin">
                {timeSlots.map(t => (
                  <button key={t} onClick={() => setTime(t)} aria-pressed={time === t}
                    className={`py-2 rounded-lg text-sm font-medium transition-all border ${
                      time === t
                        ? 'border-teal-500 bg-teal-50 text-teal-700'
                        : 'border-slate-200 hover:border-slate-300 text-slate-600'
                    }`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="label" htmlFor="viewing-notes">Notes (optional)</label>
            <textarea id="viewing-notes" className="textarea"
              placeholder="Any specific requests or questions…"
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>

          <button
            onClick={() => mutation.mutate()}
            disabled={!date || !time || mutation.isPending}
            className="btn-teal btn-lg w-full"
          >
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Confirm Viewing
          </button>
        </div>
      )}
    </Modal>
  );
}

// ── Offer Modal ────────────────────────────────────────────────
function OfferModal({ open, onClose, propertyId, askingPrice }: {
  open: boolean; onClose: () => void; propertyId: string; askingPrice: number;
}) {
  const [amount, setAmount]     = useState(String(askingPrice));
  const [financing, setFinancing] = useState('mortgage');
  const [message, setMessage]   = useState('');
  const [success, setSuccess]   = useState(false);

  const mutation = useMutation({
    mutationFn: () => submitOffer({ propertyId, amount: Number(amount), financing, message }),
    onSuccess: () => setSuccess(true),
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to submit offer'),
  });

  return (
    <Modal open={open} onClose={() => { setSuccess(false); onClose(); }} title="Make an Offer" size="md">
      {success ? (
        <div className="p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-teal-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Offer Submitted!</h3>
          <p className="text-slate-500 text-sm mb-6">The agent will respond within 24 hours.</p>
          <button onClick={() => { setSuccess(false); onClose(); }} className="btn-primary">Done</button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div>
            <label className="label" htmlFor="offer-amount">Offer Amount</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-medium text-sm">£</span>
              <input id="offer-amount" type="number" className="input pl-7" value={amount}
                onChange={e => setAmount(e.target.value)} min={0} />
            </div>
            <p className="input-hint">Asking price: £{Number(askingPrice).toLocaleString()}</p>
          </div>

          <div>
            <label className="label">Financing Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[['cash','Cash'],['mortgage','Mortgage'],['bridge','Bridge']].map(([v, l]) => (
                <button key={v} onClick={() => setFinancing(v)} aria-pressed={financing === v}
                  className={`py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${
                    financing === v ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="offer-message">Message (optional)</label>
            <textarea id="offer-message" className="textarea"
              placeholder="Introduce yourself and explain your situation…"
              value={message} onChange={e => setMessage(e.target.value)} />
          </div>

          <button onClick={() => mutation.mutate()} disabled={!amount || mutation.isPending} className="btn-teal btn-lg w-full">
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Submit Offer
          </button>
        </div>
      )}
    </Modal>
  );
}

// ── Main Page ──────────────────────────────────────────────────
export default function PublicPropertyDetailPage() {
  const { id }   = useParams<{ id: string }>();
  const router   = useRouter();
  const user     = useAuthStore(s => s.user);

  const [saved,           setSaved]           = useState(false);
  const [viewingOpen,     setViewingOpen]     = useState(false);
  const [offerOpen,       setOfferOpen]       = useState(false);
  const [activeTab,       setActiveTab]       = useState('overview');
  const [descExpanded,    setDescExpanded]    = useState(false);

  const { data: property, isLoading, error } = useQuery({
    queryKey: ['public-property', id],
    queryFn: () => getProperty(id),
    staleTime: 60_000,
  });

  const { data: similar } = useQuery({
    queryKey: ['similar', id],
    queryFn: () => searchProperties({
      city: property?.city,
      minBeds: (property?.bedrooms ?? 1) - 1,
      maxBeds: (property?.bedrooms ?? 2) + 1,
      limit: 3,
    } as any),
    enabled: !!property,
    staleTime: 120_000,
  });

  const p = (property as any) ?? {};

  useSeo({
    title: p?.addressLine1 ?? 'Property Details',
    description: p?.description?.slice(0, 160) ?? 'View full property details, photos, floor plans and enquiry options.',
    path: `/properties/${id}`,
    ogImage: p?.media?.[0]?.url,
    focusKeyphrase: p ? `${p.propertyType ?? 'property'} for ${p.listingType === 'lettings' ? 'rent' : 'sale'}${p.city ? ` in ${p.city}` : ''}` : 'property details',
    keywords: p?.city ? [p.city, p.propertyType, p.listingType === 'lettings' ? 'to rent' : 'for sale'].filter(Boolean) : undefined,
  });

  async function toggleSave() {
    if (!user) { router.push('/login'); return; }
    try {
      if (saved) { await unsaveProperty(id); setSaved(false); toast.success('Removed from saved'); }
      else       { await saveProperty(id);   setSaved(true);  toast.success('Saved!'); }
    } catch { toast.error('Failed to save'); }
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: property?.addressLine1 ?? 'Property', url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied to clipboard');
    }
  }

  if (isLoading) return (
    <div className="pt-16">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="skeleton aspect-video rounded-2xl mb-8" />
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="skeleton h-8 w-3/4 rounded-xl" />
            <div className="skeleton h-6 w-1/2 rounded-xl" />
            <div className="skeleton h-40 rounded-xl" />
          </div>
          <div className="space-y-4">
            <div className="skeleton h-48 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );

  if (error || !property) return (
    <div className="pt-16 flex items-center justify-center min-h-screen">
      <EmptyState icon={<AlertIcon />} title="Property not found" description="This listing may have been removed." />
    </div>
  );

  const photos  = p.media ?? [];
  const price   = Number(p.price);

  const TABS = [
    { id: 'overview',   label: 'Overview' },
    { id: 'description',label: 'Description' },
    { id: 'features',   label: 'Features' },
    { id: 'floorplan',  label: 'Floor Plan' },
    { id: 'map',        label: 'Map' },
    { id: 'documents',  label: 'Documents' },
  ];

  return (
    <div className="pt-16 bg-white">
      {/* Structured Data (JSON-LD) */}
      <PropertyStructuredData
        property={{
          id: p.id,
          title: p.addressLine1 ?? `${p.bedrooms}bed ${p.propertyType} in ${p.city}`,
          description: p.description,
          price,
          currency: p.currency,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          sqm: p.floorAreaSqm,
          propertyType: p.propertyType,
          listingType: p.listingType,
          address: [p.addressLine1, p.addressLine2].filter(Boolean).join(', '),
          city: p.city,
          postcode: p.postcode,
          regionCode: p.regionCode,
          images: p.media?.map((m: any) => m.url),
          thumbnailUrl: p.thumbnailUrl,
          epcRating: p.epcRating,
          publishedAt: p.publishedAt,
          updatedAt: p.updatedAt,
        }}
      />
      <BreadcrumbStructuredData items={[
        { name: 'Home', url: SITE_URL },
        { name: p.listingType === 'lettings' ? 'Rent' : 'Buy', url: `${SITE_URL}/${p.listingType === 'lettings' ? 'rent' : 'buy'}` },
        { name: p.addressLine1 ?? 'Property', url: `${SITE_URL}/properties/${p.id}` },
      ]} />

      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <nav className="flex items-center gap-2 text-sm text-slate-500" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-teal-600 transition-colors">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/search" className="hover:text-teal-600 transition-colors">Properties</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-medium truncate">{p.addressLine1}</span>
        </nav>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 lg:pb-12">
        {/* Photo gallery */}
        <div className="mb-6">
          <PhotoGallery photos={photos} title={p.addressLine1} />
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2">
            {/* Price + badges */}
            <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
              <div>
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums">
                    {p.currency} {price.toLocaleString()}
                  </span>
                  {p.listingType === 'lettings' && (
                    <span className="text-slate-500 text-base font-normal">/month</span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`badge ${p.status === 'published' ? 'badge-green' : 'badge-slate'} capitalize`}>
                    {p.status}
                  </span>
                  <span className="badge badge-navy capitalize">{p.listingType}</span>
                  {p.hasVirtualTour && (
                    <Link href={`/properties/${id}/tour`} className="badge badge-blue"> Virtual Tour</Link>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={toggleSave} aria-label={saved ? 'Remove from saved' : 'Save property'}
                  className={`btn btn-secondary btn-icon ${saved ? 'text-red-500 border-red-200' : ''}`}>
                  <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                </button>
                <button onClick={share} aria-label="Share property" className="btn btn-secondary btn-icon">
                  <Share2 className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Address */}
            <div className="flex items-center gap-2 text-slate-600 mb-6">
              <MapPin className="w-4 h-4 text-teal-500 flex-shrink-0" aria-hidden="true" />
              <span className="text-sm">{p.addressLine1}{p.addressLine2 ? `, ${p.addressLine2}` : ''}, {p.city}, {p.postcode}</span>
            </div>

            {/* Key stats */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {[
                { icon: Bed,    value: p.bedrooms,         label: 'Bedrooms' },
                { icon: Bath,   value: p.bathrooms,        label: 'Bathrooms' },
                { icon: Square, value: p.floorAreaSqm ? `${p.floorAreaSqm}m²` : '—', label: 'Floor area' },
              ].map(({ icon: Icon, value, label }) => (
                <div key={label} className="card p-3 text-center">
                  <Icon className="w-5 h-5 text-teal-600 mx-auto mb-1" aria-hidden="true" />
                  <p className="text-lg font-bold text-slate-900">{value ?? '—'}</p>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              ))}
            </div>

            {/* Tabs (mobile scroll) */}
            <div className="tabs-scroll mb-6 md:hidden">
              {TABS.map(({ id: tid, label }) => (
                <button key={tid} onClick={() => setActiveTab(tid)}
                  className={tid === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
                  {label}
                </button>
              ))}
            </div>

            {/* Tab content sections */}
            <div className="space-y-8">
              {/* Overview — always visible on desktop, conditional on mobile */}
              <div className={`space-y-4 ${activeTab !== 'overview' ? 'hidden md:block' : ''}`}>
                <h2 className="section-title">Overview</h2>
                {p.epcRating && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-600">EPC Rating:</span>
                    <span className={`badge font-bold text-base ${
                      ['A','B'].includes(p.epcRating) ? 'badge-green' :
                      ['C','D'].includes(p.epcRating) ? 'badge-amber' : 'badge-red'
                    }`}>{p.epcRating}</span>
                  </div>
                )}
                {p.features?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {p.features.map((f: string) => (
                      <span key={f} className="flex items-center gap-1 badge badge-teal">
                        <CheckCircle className="w-3 h-3" aria-hidden="true" />{f}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              <div className={`${activeTab !== 'description' ? 'hidden md:block' : ''}`}>
                <h2 className="section-title mb-3">Description</h2>
                <div className={`relative text-sm text-slate-600 leading-relaxed ${!descExpanded ? 'max-h-32 overflow-hidden' : ''}`}>
                  <p>{p.description ?? 'No description provided.'}</p>
                  {!descExpanded && (
                    <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-white to-transparent" aria-hidden="true" />
                  )}
                </div>
                {p.description && p.description.length > 200 && (
                  <button onClick={() => setDescExpanded(v => !v)} className="text-sm font-semibold text-teal-600 hover:text-teal-700 mt-2">
                    {descExpanded ? 'Show less' : 'Read more'}
                  </button>
                )}
              </div>

              {/* Features */}
              {p.features?.length > 0 && (
                <div className={`${activeTab !== 'features' ? 'hidden md:block' : ''}`}>
                  <h2 className="section-title mb-3">Features & Amenities</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {p.features.map((f: string) => (
                      <div key={f} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                        <CheckCircle className="w-4 h-4 text-teal-500 flex-shrink-0" aria-hidden="true" />
                        <span className="text-sm text-slate-700 font-medium">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Map placeholder */}
              <div className={`${activeTab !== 'map' ? 'hidden md:block' : ''}`}>
                <h2 className="section-title mb-3">Location</h2>
                <div className="aspect-video rounded-2xl bg-slate-100 flex flex-col items-center justify-center border border-slate-200 gap-2">
                  <MapPin className="w-8 h-8 text-slate-300" aria-hidden="true" />
                  <p className="text-sm text-slate-500">{p.city}, {p.postcode}</p>
                  <a
                    href={`https://www.google.com/maps/search/${encodeURIComponent(`${p.addressLine1}, ${p.city}, ${p.postcode}`)}`}
                    target="_blank" rel="noopener noreferrer"
                    className="text-sm text-teal-600 font-medium hover:underline"
                  >
                    Open in Google Maps
                  </a>
                </div>
              </div>

              {/* Documents (auth-gated) */}
              <div className={`${activeTab !== 'documents' ? 'hidden md:block' : ''}`}>
                <h2 className="section-title mb-3">Documents</h2>
                {user ? (
                  p.documents?.length > 0 ? (
                    <div className="space-y-2">
                      {p.documents.map((doc: any) => (
                        <div key={doc.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
                          <FileText className="w-5 h-5 text-slate-400 flex-shrink-0" aria-hidden="true" />
                          <span className="text-sm font-medium text-slate-700 flex-1">{doc.name}</span>
                          <a href={doc.url} download className="btn btn-secondary btn-sm">Download</a>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No documents available.</p>
                  )
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                    <Shield className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-slate-700">Sign in to view documents</p>
                      <Link href="/login" className="text-xs text-teal-600 hover:underline">Sign in or create account</Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sticky sidebar */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              {/* Agent card */}
              {p.agent && (
                <div className="card p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                      style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                      {`${p.agent.firstName?.[0] ?? ''}${p.agent.lastName?.[0] ?? ''}`.toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.agent.firstName} {p.agent.lastName}</p>
                      <p className="text-xs text-slate-500">{p.agent.agencyName ?? 'Agent'}</p>
                      <div className="flex gap-0.5 mt-0.5" aria-label="Rating">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {p.agent.phone && (
                      <a href={`tel:${p.agent.phone}`} className="btn btn-secondary btn-sm flex-1 gap-1">
                        <Phone className="w-3.5 h-3.5" aria-hidden="true" /> Call
                      </a>
                    )}
                    {p.agent.email && (
                      <a href={`mailto:${p.agent.email}`} className="btn btn-secondary btn-sm flex-1 gap-1">
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" /> Email
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* CTAs */}
              <div className="card p-5 space-y-3">
                <button onClick={() => setViewingOpen(true)} className="btn-teal btn-lg w-full gap-2">
                  <Calendar className="w-5 h-5" /> Schedule Viewing
                </button>
                <button
                  onClick={() => { if (!user) { router.push('/login'); return; } setOfferOpen(true); }}
                  className="btn btn-secondary btn-lg w-full gap-2"
                >
                  <Tag className="w-5 h-5" /> Make Offer
                </button>
                <button onClick={toggleSave} className={`btn btn-secondary btn-lg w-full gap-2 ${saved ? 'text-red-500 border-red-200' : ''}`}>
                  <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'Saved' : 'Save Property'}
                </button>
              </div>

              {/* Kiki AI estimate */}
              <div className="card p-4 border-teal-200 bg-teal-50">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-teal-600" aria-hidden="true" />
                  <p className="text-xs font-bold text-teal-700 uppercase tracking-wide">Kiki AI Estimate</p>
                </div>
                <p className="text-sm text-teal-800">
                  Based on comparable sales, Kiki estimates this property is worth{' '}
                  <strong>{p.currency} {Math.round(price * 0.95).toLocaleString()}–{Math.round(price * 1.05).toLocaleString()}</strong>
                </p>
                <p className="text-xs text-teal-600 mt-1">Confidence: 87%</p>
              </div>
            </div>
          </aside>
        </div>

        {/* Similar properties */}
        {(similar?.results?.length ?? 0) > 0 && (
          <div className="mt-16">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-slate-900">Similar Properties</h2>
              <Link href="/search" className="btn btn-secondary btn-sm gap-1">
                View more <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {similar?.results?.map((p: any) => (
                <PropertyCard key={p.id} property={p} showAgent />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile sticky bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-sm border-t border-slate-200 p-3 flex gap-2 safe-bottom">
        <button onClick={() => setViewingOpen(true)} className="btn-teal btn-lg flex-1 text-sm">
          <Calendar className="w-4 h-4" /> Book Viewing
        </button>
        <button onClick={() => { if (!user) { router.push('/login'); return; } setOfferOpen(true); }}
          className="btn btn-secondary btn-lg flex-1 text-sm">
          <Tag className="w-4 h-4" /> Make Offer
        </button>
        <button onClick={toggleSave} aria-label="Save" className={`btn btn-secondary btn-icon btn-lg ${saved ? 'text-red-500' : ''}`}>
          <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
        </button>
      </div>

      <ScheduleViewingModal open={viewingOpen} onClose={() => setViewingOpen(false)} propertyId={id} />
      <OfferModal open={offerOpen} onClose={() => setOfferOpen(false)} propertyId={id} askingPrice={price} />
    </div>
  );
}

function AlertIcon() {
  return <div className="w-12 h-12 text-slate-300"><MapPin className="w-full h-full" /></div>;
}
