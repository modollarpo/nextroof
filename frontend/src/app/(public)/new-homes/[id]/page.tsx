'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Image from 'next/image';
import { MapPin, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api/index';
import { submitContactMessage } from '@/lib/api';
import { Spinner, Alert, Modal } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';
import { DEFAULT_CURRENCY } from '@/lib/currency';

export default function NewHomeDevelopmentPage() {
  const { id } = useParams<{ id: string }>();

  const [interestSent, setInterestSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', beds: '' });

  const { data: dev, isLoading, error } = useQuery({
    queryKey: ['development', id],
    queryFn: async () => { const r = await (api as any).get(`/properties/${id}`); return r.data; },
  });

  useSeo({
    title: dev?.addressLine1 ? `${dev.addressLine1} — New Build Development` : 'New Homes Development',
    description: dev?.addressLine1
      ? `View ${dev.addressLine1}${dev.city ? `, ${dev.city}` : ''} — prices from ${dev.currency ?? '£'}${Number(dev.price ?? 0).toLocaleString()}, completion dates and availability for this new build development.`
      : 'View new-build development details, plots, pricing and availability.',
    path: `/new-homes/${id}`,
    focusKeyphrase: dev?.city ? `new build homes ${dev.city}` : 'new build homes',
    keywords: ['new build homes', 'off-plan development', 'new homes for sale', 'new build apartments', 'development plots'],
  });

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  if (error || !dev) return <div className="max-w-2xl mx-auto px-4 py-12"><Alert variant="error">Development not found</Alert></div>;

  const availability = (() => {
    const s = (dev.status ?? '').toLowerCase();
    if (s === 'available') return { label: 'Available now', color: 'bg-emerald-500', note: 'This home is available to buy today.' };
    if (s === 'sold')      return { label: 'Sold', color: 'bg-slate-400', note: 'This home has been sold.' };
    if (s === 'reserved')  return { label: 'Reserved', color: 'bg-amber-500', note: 'Currently under offer — join the reserve list.' };
    if (s === 'planning' || s === 'pre_construction' || s === 'off_plan') return { label: 'Launching soon', color: 'bg-amber-500', note: 'This development is not yet available to buy.' };
    if (s === 'published' || s === 'active') return { label: 'Now on the market', color: 'bg-teal-500', note: 'Contact us to arrange a viewing.' };
    return { label: 'Contact for availability', color: 'bg-slate-400', note: 'Get in touch for the latest availability.' };
  })();

  return (
      <div className="animate-fade-in">
        {/* Hero — sliding media carousel with bold overlay */}
        <HeroGallery
          media={dev.media ?? []}
          title={dev.addressLine1}
          city={dev.city ?? ''}
          postcode={dev.postcode ?? ''}
          status={dev.status}
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-3 gap-8">
        {/* Main */}
        <div className="lg:col-span-2 space-y-6">
          {/* Overview */}
          <div className="card p-6">
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="text-center">
                <p className="text-xl font-bold text-slate-900">{dev.currency ?? DEFAULT_CURRENCY} {Number(dev.price).toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-0.5">From price</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold text-slate-900">{dev.bedrooms}</p>
                <p className="text-xs text-slate-400 mt-0.5">Bedrooms</p>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold text-slate-900">{dev.floorAreaSqm ?? '–'}</p>
                <p className="text-xs text-slate-400 mt-0.5">Sq metres</p>
              </div>
            </div>

            {dev.description && (
              <div>
                <h3 className="section-title mb-2">About this development</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{dev.description}</p>
              </div>
            )}
          </div>

          {/* Features */}
          {dev.features?.length > 0 && (
            <div className="card p-6">
              <h3 className="section-title mb-4">Features & Amenities</h3>
              <div className="grid grid-cols-2 gap-2">
                {dev.features.map((f: string) => (
                  <div key={f} className="flex items-center gap-2 text-sm text-slate-700">
                    <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    {f}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Availability */}
          <div className="card p-6">
            <h3 className="section-title mb-4">Availability</h3>
            <div className="flex items-start gap-3 p-4 rounded-xl border border-slate-200">
              <span className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${availability.color}`} />
              <div>
                <p className="font-semibold text-slate-900">{availability.label}</p>
                <p className="text-sm text-slate-500 mt-0.5">{availability.note}</p>
                <p className="text-sm text-slate-500 mt-2">
                  From {dev.currency ?? DEFAULT_CURRENCY} {Number(dev.price).toLocaleString()}{dev.bedrooms ? ` · ${dev.bedrooms} bedroom${dev.bedrooms !== 1 ? 's' : ''}` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Register interest</h3>
            <p className="text-xs text-slate-500 mb-4 leading-relaxed">
              Be the first to know about availability and pricing updates for this development.
            </p>
            {interestSent ? (
              <div className="alert alert-success text-xs">
                ✓ We&apos;ll be in touch with updates.
              </div>
            ) : (
              <button onClick={() => setShowModal(true)} className="btn btn-teal w-full justify-center">
                Register interest
              </button>
            )}
          </div>

          {/* Development details */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Development details</h3>
            <div className="space-y-2.5 text-sm">
              {[
                { label: 'Developer', value: dev.agencyName },
                { label: 'Completion', value: dev.completionYear ? String(dev.completionYear) : undefined },
                { label: 'Tenure', value: dev.tenure },
                { label: 'EPC Rating', value: dev.epcRating },
              ].filter(i => i.value).map(({ label, value }) => (
                <div key={label} className="flex justify-between">
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium text-slate-900">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Register your interest"
        description={`Stay updated on ${dev.addressLine1}`}
        footer={
          <button
            onClick={async () => {
              if (!form.name || !form.email || sending) return;
              setSending(true); setSubmitError('');
              try {
                await submitContactMessage({
                  source: 'new_homes', name: form.name, email: form.email,
                  phone: form.phone || undefined,
                  subject: `Interest in ${dev.addressLine1}, ${dev.city ?? ''}`,
                  message: `Interested in ${dev.addressLine1}${dev.bedrooms ? ` (${form.beds || 'any'} bedroom)` : ''}.`,
                });
                setInterestSent(true); setShowModal(false);
              } catch (err: any) {
                setSubmitError(err?.response?.data?.message ?? 'Something went wrong. Please email us at support@nextroof.co.uk.');
              } finally {
                setSending(false);
              }
            }}
            disabled={!form.name || !form.email || sending}
            className="btn btn-teal w-full justify-center">
            {sending ? 'Sending…' : 'Register interest'}
          </button>
        }>
        {submitError && <div className="alert alert-error p-4 text-sm mb-4">{submitError}</div>}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Name</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your name" /></div>
            <div><label className="label">Email</label><input className="input" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" /></div>
          </div>
          <div><label className="label">Phone <span className="text-slate-400 font-normal">(optional)</span></label><input className="input" type="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+44 7700 900000" /></div>
          <div>
            <label className="label">Bedrooms interested in</label>
            <select className="select" value={form.beds} onChange={e => setForm(f => ({ ...f, beds: e.target.value }))}>
              <option value="">Any</option>
              {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} bedroom{n !== 1 ? 's' : ''}</option>)}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ── Sliding hero gallery (edge-to-edge, bold overlay preserved) ──
function HeroGallery({ media, title, city, postcode, status }: {
  media: { url: string; isPrimary?: boolean }[];
  title: string;
  city: string;
  postcode: string;
  status?: string;
}) {
  const slides = media.length > 0 ? media : [{ url: '' }];
  const count = slides.length;
  const [idx, setIdx] = useState(0);

  const go = (delta: number) => setIdx(i => (i + delta + count) % count);
  const at = (i: number) => setIdx(((i % count) + count) % count);

  return (
    <div className="relative h-72 sm:h-96 bg-slate-200 overflow-hidden">
      {/* Sliding track */}
      <div
        className="absolute inset-0 flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${idx * 100}%)` }}
      >
        {slides.map((m, i) => (
          <div key={i} className="relative w-full h-full flex-shrink-0">
            {m.url ? (
              <Image
                src={m.url}
                alt={`${title} — photo ${i + 1}`}
                fill
                className="object-cover"
                sizes="100vw"
                unoptimized
                priority={i === 0}
              />
            ) : (
              <div
                className="w-full h-full"
                style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)/0.6))' }}
              />
            )}
          </div>
        ))}
      </div>

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />

      {/* Bold overlay content */}
      <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
        <div className="flex items-center gap-2 mb-2">
          <span className="badge bg-[rgb(var(--nr-teal))] text-white border-transparent">New Build</span>
          {status === 'available' && <span className="badge bg-emerald-500 text-white border-transparent">Available</span>}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold drop-shadow-sm">{title}</h1>
        <p className="text-white/70 flex items-center gap-1.5 mt-1">
          <MapPin className="w-4 h-4" />{city}, {postcode}
        </p>
      </div>

      {/* Slide controls */}
      {count > 1 && (
        <>
          <button onClick={() => go(-1)} aria-label="Previous photo"
            className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button onClick={() => go(1)} aria-label="Next photo"
            className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur transition-colors">
            <ChevronRight className="w-6 h-6" />
          </button>

          <span className="absolute top-4 right-4 text-xs font-medium text-white/90 bg-black/30 rounded-full px-2.5 py-1 tabular-nums backdrop-blur">
            {idx + 1} / {count}
          </span>

          <div className="absolute bottom-4 right-4 flex gap-1.5">
            {slides.map((_, i) => (
              <button key={i} onClick={() => at(i)} aria-label={`Go to photo ${i + 1}`}
                className={`h-2 rounded-full transition-all ${i === idx ? 'w-5 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
