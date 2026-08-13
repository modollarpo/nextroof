'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Image from 'next/image';
import { MapPin, Check, ChevronLeft, ChevronRight, Bed, Square, CheckCircle } from 'lucide-react';
import { api } from '@/lib/api/index';
import { submitContactMessage } from '@/lib/api';
import { Spinner, Alert, Modal } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';
import { DEFAULT_CURRENCY } from '@/lib/currency';
import { HeroGallery } from '@/components/hero-gallery';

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
    if (s === 'available') return { label: 'Available now', color: 'bg-emerald-500 text-white border-transparent', note: 'This home is available to buy today.' };
    if (s === 'sold')      return { label: 'Sold', color: 'bg-slate-400 text-white border-transparent', note: 'This home has been sold.' };
    if (s === 'reserved')  return { label: 'Reserved', color: 'bg-amber-500 text-white border-transparent', note: 'Currently under offer — join the reserve list.' };
    if (s === 'planning' || s === 'pre_construction' || s === 'off_plan') return { label: 'Launching soon', color: 'bg-amber-500 text-white border-transparent', note: 'This development is not yet available to buy.' };
    if (s === 'published' || s === 'active') return { label: 'Now on the market', color: 'bg-teal-500 text-white border-transparent', note: 'Contact us to arrange a viewing.' };
    return { label: 'Contact for availability', color: 'bg-slate-400 text-white border-transparent', note: 'Get in touch for the latest availability.' };
  })();

  const photos = dev.media ?? [];
  const price = Number(dev.price);

  return (
      <div className="animate-fade-in pb-32">
        {/* ── Hero Section: Gallery + Navy Info Block (shared positioning context for floating sidebar) ── */}
        <div className="relative">
          <HeroGallery
            photos={photos}
            videos={dev.videos ?? []}
            floorPlans={dev.floorPlans ?? []}
            title={dev.addressLine1}
            subtitle={`${dev.city}, ${dev.postcode}`}
            badges={
              <>
                <span className="badge bg-[rgb(var(--nr-teal))] text-white border-transparent">New Build</span>
                {dev.status && <span className={`badge ${availability.color} capitalize`}>{availability.label}</span>}
              </>
            }
          />

          {/* ── Dark Navy Header Block ── */}
          <div className="bg-[rgb(var(--nr-navy))] text-white py-6 sm:py-8 lg:pb-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12">
                <div className="lg:col-span-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div>
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-2 text-balance">{dev.addressLine1}</h1>
                    <p className="text-white/70 text-lg flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-teal-400" />
                      {dev.addressLine2 ? `${dev.addressLine2}, ` : ''}{dev.city} {dev.postcode}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-xs text-white/50 uppercase tracking-widest font-bold mb-1">From Price</div>
                    <div className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white tabular-nums">
                      {dev.currency ?? DEFAULT_CURRENCY} {price.toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* ── Desktop Floating Sidebar — overlaps bottom of gallery into navy block ── */}
          <div className="hidden lg:block absolute bottom-0 right-8 w-[380px] z-30 translate-y-1/4">
            <div className="card p-6 shadow-2xl border-0 bg-white rounded-2xl">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Register interest</h3>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                Be the first to know about availability and pricing updates for this development.
              </p>
              {interestSent ? (
                <div className="alert alert-success text-xs p-3">
                  ✓ We&apos;ll be in touch with updates.
                </div>
              ) : (
                <button onClick={() => setShowModal(true)} className="btn btn-teal btn-xl w-full justify-center">
                  Register interest
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-24">
          <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12">
            
            {/* ── Main Content ── */}
            <div className="lg:col-span-8 space-y-8">
              
              {/* ── Key stats row ── */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="flex flex-col items-center justify-center p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all">
                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center mb-3 border border-slate-100">
                    <span className="font-bold text-teal-600">£</span>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-none mb-1">{dev.currency ?? DEFAULT_CURRENCY}{Number(dev.price).toLocaleString()}</p>
                  <p className="text-xs sm:text-sm font-medium text-slate-500 uppercase tracking-wide">From price</p>
                </div>
                <div className="flex flex-col items-center justify-center p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all">
                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center mb-3 border border-slate-100">
                    <Bed className="w-5 h-5 text-teal-600" aria-hidden="true" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-none mb-1">{dev.bedrooms ?? '—'}</p>
                  <p className="text-xs sm:text-sm font-medium text-slate-500 uppercase tracking-wide">Bedrooms</p>
                </div>
                <div className="flex flex-col items-center justify-center p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all col-span-2 sm:col-span-1">
                  <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center mb-3 border border-slate-100">
                    <Square className="w-5 h-5 text-teal-600" aria-hidden="true" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums leading-none mb-1">{dev.floorAreaSqm ? `${dev.floorAreaSqm}m²` : '—'}</p>
                  <p className="text-xs sm:text-sm font-medium text-slate-500 uppercase tracking-wide">Floor Area</p>
                </div>
              </div>

              {/* Description */}
              {dev.description && (
                <div className="card p-6 border-slate-200 shadow-sm">
                  <h3 className="text-base font-bold text-slate-900 mb-3">About this development</h3>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">{dev.description}</p>
                </div>
              )}

              {/* Features */}
              {dev.features?.length > 0 && (
                <div className="card p-6 border-slate-200 shadow-sm">
                  <h3 className="text-base font-bold text-slate-900 mb-4">Features & Amenities</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3">
                    {dev.features.map((f: string) => (
                      <div key={f} className="flex items-center gap-3 text-sm sm:text-base text-slate-700">
                        <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0">
                          <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                        </div>
                        <span className="font-medium">{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Availability Box */}
              <div className="card p-6 border-slate-200 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-4">Availability</h3>
                <div className="flex items-start gap-4 p-5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className={`w-3 h-3 rounded-full mt-1.5 flex-shrink-0 ${availability.color.split(' ')[0]}`} />
                  <div>
                    <p className="text-lg font-bold text-slate-900">{availability.label}</p>
                    <p className="text-base text-slate-500 mt-1">{availability.note}</p>
                    <p className="text-sm font-medium text-slate-900 mt-3 bg-white py-1 px-3 rounded-md border border-slate-200 inline-block">
                      From {dev.currency ?? DEFAULT_CURRENCY} {Number(dev.price).toLocaleString()}{dev.bedrooms ? ` · ${dev.bedrooms} bedroom${dev.bedrooms !== 1 ? 's' : ''}` : ''}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Sidebar ── */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="lg:sticky lg:top-8 space-y-6">
                
                {/* Mobile Interest Card (Desktop has it in Hero) */}
                <div className="card p-6 lg:hidden shadow-sm">
                  <h3 className="text-sm font-semibold text-slate-900 mb-3">Register interest</h3>
                  <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                    Be the first to know about availability and pricing updates for this development.
                  </p>
                  {interestSent ? (
                    <div className="alert alert-success text-xs p-3">
                      ✓ We&apos;ll be in touch with updates.
                    </div>
                  ) : (
                    <button onClick={() => setShowModal(true)} className="btn btn-teal btn-lg w-full justify-center">
                      Register interest
                    </button>
                  )}
                </div>

                {/* Development details */}
                <div className="card p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 mb-4">Development details</h3>
                  <div className="space-y-3.5 text-sm">
                    {[
                      { label: 'Developer', value: dev.developer ?? dev.agencyName },
                      { label: 'Completion', value: dev.completionYear ? String(dev.completionYear) : undefined },
                      { label: 'Tenure', value: dev.tenure },
                      { label: 'EPC Rating', value: dev.epcRating },
                    ].filter(i => i.value).map(({ label, value }) => (
                      <div key={label} className="flex justify-between items-center py-1 border-b border-slate-100 last:border-0">
                        <span className="text-slate-500 font-medium">{label}</span>
                        <span className="font-bold text-slate-900">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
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
