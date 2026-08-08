'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Image from 'next/image';
import { MapPin, Calendar, Check } from 'lucide-react';
import { api } from '@/lib/api/index';
import { Spinner, Alert, Badge, Modal } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';
import { DEFAULT_CURRENCY } from '@/lib/currency';

export default function NewHomeDevelopmentPage() {
  const { id } = useParams<{ id: string }>();

  useSeo({
    title: 'New Homes Development',
    description: 'View new-build development details, plots, pricing and availability.',
    path: `/new-homes/${id}`,
  });
  const [interestSent, setInterestSent] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', beds: '' });

  const { data: dev, isLoading, error } = useQuery({
    queryKey: ['development', id],
    queryFn: async () => { const r = await (api as any).get(`/properties/${id}`); return r.data; },
  });

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Spinner size="lg" /></div>;
  if (error || !dev) return <div className="max-w-2xl mx-auto px-4 py-12"><Alert variant="error">Development not found</Alert></div>;

  const primaryPhoto = dev.media?.find((m: any) => m.isPrimary) ?? dev.media?.[0];

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <div className="relative h-72 sm:h-96 bg-slate-200 overflow-hidden">
        {primaryPhoto ? (
          <Image src={primaryPhoto.url} alt={dev.addressLine1} fill className="object-cover" sizes="100vw" unoptimized priority />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-6xl"
            style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)/0.6))' }}>
            
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
          <div className="flex items-center gap-2 mb-2">
            <span className="badge bg-[rgb(var(--nr-teal))] text-white border-transparent">New Build</span>
            {dev.status === 'available' && <span className="badge bg-emerald-500 text-white border-transparent">Available</span>}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">{dev.addressLine1}</h1>
          <p className="text-white/70 flex items-center gap-1.5 mt-1">
            <MapPin className="w-4 h-4" />{dev.city}, {dev.postcode}
          </p>
        </div>
      </div>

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

          {/* Availability calendar placeholder */}
          <div className="card p-6">
            <h3 className="section-title mb-4">Availability</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6].map(unit => (
                <div key={unit} className={`p-3 rounded-xl border text-center ${unit <= 3 ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50 opacity-60'}`}>
                  <p className="text-sm font-semibold text-slate-900">Unit {unit}</p>
                  <p className={`text-xs mt-0.5 ${unit <= 3 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {unit <= 3 ? 'Available' : 'Reserved'}
                  </p>
                </div>
              ))}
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
                { label: 'Developer', value: dev.agencyName ?? 'NextRoof Developments' },
                { label: 'Completion', value: dev.completionYear ?? 'Q4 2025' },
                { label: 'Tenure', value: dev.tenure ?? 'Leasehold' },
                { label: 'EPC Rating', value: dev.epcRating ?? 'B' },
              ].map(({ label, value }) => (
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
          <button onClick={() => { setInterestSent(true); setShowModal(false); }}
            disabled={!form.name || !form.email}
            className="btn btn-teal w-full justify-center">
            Register interest
          </button>
        }>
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
