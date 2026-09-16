'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { ArrowLeft, Upload, X, Save, Trash2 } from 'lucide-react';
import { getDashboardProperty, updateProperty, uploadPropertyImages, deletePropertyImage } from '@/lib/api/index';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Spinner, Alert } from '@/components/ui/index';
import { toast } from 'react-hot-toast';

const PROPERTY_TYPES = ['flat', 'house', 'bungalow', 'maisonette', 'studio', 'land', 'commercial', 'new_build'];
const LISTING_TYPES = ['sale', 'lettings', 'rental', 'rent', 'commercial'];
const COUNTRIES = [{ code: 'GB', label: 'UK' }, { code: 'NG', label: 'Nigeria' }, { code: 'GH', label: 'Ghana' }, { code: 'KE', label: 'Kenya' }, { code: 'ZA', label: 'S. Africa' }];
const TENURES = ['freehold', 'leasehold', 'shared_leasehold', 'commonhold'];
const FURNISHED = ['unfurnished', 'part_furnished', 'furnished'];
const PARKING = ['none', 'street', 'driveway', 'garage', 'allocated'];

export default function EditPropertyPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: () => getDashboardProperty(id),
  });

  const [form, setForm] = useState<Record<string, any>>({});
  const set = (k: string) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const setN = (k: string) => (e: React.ChangeEvent<any>) => setForm(f => ({ ...f, [k]: Number(e.target.value) || undefined }));

  useEffect(() => {
    if (property) {
      const meta = property.metadata ?? {};
      setForm({
        listingType: property.listingType ?? 'sale',
        propertyType: property.propertyType ?? 'house',
        bedrooms: property.bedrooms ?? 1,
        bathrooms: property.bathrooms ?? 1,
        receptions: meta.receptions != null ? meta.receptions : null,
        price: property.price ?? 0,
        currency: property.currency ?? '£',
        addressLine1: property.addressLine1 ?? '',
        addressLine2: property.addressLine2 ?? '',
        city: property.city ?? '',
        postcode: property.postcode ?? '',
        countryCode: property.countryCode ?? 'GB',
        sqm: property.sqm ?? null,
        description: property.description ?? '',
        epcRating: property.epcRating ?? '',
        tenure: meta.tenure ?? '',
        councilTaxBand: meta.councilTaxBand ?? '',
        serviceCharge: meta.serviceCharge != null ? meta.serviceCharge : null,
        groundRent: meta.groundRent != null ? meta.groundRent : null,
        deposit: meta.deposit != null ? meta.deposit : null,
        holdingDeposit: meta.holdingDeposit != null ? meta.holdingDeposit : null,
        pricePerWeek: meta.pricePerWeek != null ? meta.pricePerWeek : null,
        parking: meta.parking ?? '',
        furnished: meta.furnished ?? '',
        petFriendly: meta.petFriendly ?? false,
        evCharging: meta.evCharging ?? false,
        availabilityDate: meta.availabilityDate ?? '',
      });
    }
  }, [property]);

  const updateMutation = useMutation({
    mutationFn: () => updateProperty(id, form),
    onSuccess: () => {
      toast.success('Property updated');
      qc.invalidateQueries({ queryKey: ['property', id] });
      qc.invalidateQueries({ queryKey: ['agency-properties'] });
      router.push(`/dashboard/properties/${id}`);
    },
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Update failed'),
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    try {
      await uploadPropertyImages(id, Array.from(files));
      toast.success('Images uploaded');
      qc.invalidateQueries({ queryKey: ['property', id] });
    } catch { toast.error('Upload failed'); }
  };

  const handleDeleteImage = async (mediaId: string) => {
    if (!confirm('Delete this image?')) return;
    try {
      await deletePropertyImage(id, mediaId);
      toast.success('Image removed');
      qc.invalidateQueries({ queryKey: ['property', id] });
    } catch { toast.error('Delete failed'); }
  };

  if (isLoading) return <DashboardShell><div className="flex justify-center p-20"><Spinner size="lg" /></div></DashboardShell>;
  if (!property) return <DashboardShell><Alert variant="error">Property not found</Alert></DashboardShell>;

  return (
    <DashboardShell title="Edit Property">
      <div className="page-container max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => router.back()} className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to property
          </button>
          <button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="btn-primary flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>

        {/* Photo management */}
        <div className="card p-5 mb-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Photos</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {property.media?.map((m) => (
              <div key={m.id} className="relative aspect-square rounded-lg overflow-hidden bg-slate-100 group">
                <Image src={m.url} alt="" fill className="object-cover" sizes="200px" unoptimized />
                <button
                  onClick={() => handleDeleteImage(m.id)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
                {m.isPrimary && <span className="absolute bottom-1.5 left-1.5 text-[10px] font-bold bg-blue-600 text-white px-1.5 py-0.5 rounded">Primary</span>}
              </div>
            ))}
            <label className="aspect-square rounded-lg border-2 border-dashed border-slate-300 hover:border-teal-400 flex flex-col items-center justify-center cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-slate-500 mb-1" />
              <span className="text-[10px] text-slate-500">Add Photos</span>
              <input type="file" multiple accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>
        </div>

        {/* Form grid */}
        <div className="grid md:grid-cols-2 gap-5">
          {/* Left: Core details */}
          <div className="space-y-4">
            <div className="card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-700">Core Details</h3>

              <div>
                <label className="label">Listing Type</label>
                <select className="select" value={form.listingType} onChange={set('listingType')}>
                  {LISTING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div>
                <label className="label">Property Type</label>
                <select className="select" value={form.propertyType} onChange={set('propertyType')}>
                  {PROPERTY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label">Beds</label>
                  <input type="number" className="input" min={0} value={form.bedrooms ?? ''} onChange={setN('bedrooms')} />
                </div>
                <div>
                  <label className="label">Baths</label>
                  <input type="number" className="input" min={0} value={form.bathrooms ?? ''} onChange={setN('bathrooms')} />
                </div>
                <div>
                  <label className="label">Receptions</label>
                  <input type="number" className="input" min={0} value={form.receptions ?? ''} onChange={setN('receptions')} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Price</label>
                  <input type="number" className="input" min={0} value={form.price ?? ''} onChange={setN('price')} />
                </div>
                <div>
                  <label className="label">Currency</label>
                  <input type="text" className="input" value={form.currency ?? ''} onChange={set('currency')} placeholder="£" />
                </div>
              </div>
            </div>

            <div className="card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-700">Location</h3>
              <div>
                <label className="label">Address Line 1</label>
                <input className="input" value={form.addressLine1 ?? ''} onChange={set('addressLine1')} />
              </div>
              <div>
                <label className="label">Address Line 2</label>
                <input className="input" value={form.addressLine2 ?? ''} onChange={set('addressLine2')} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">City</label>
                  <input className="input" value={form.city ?? ''} onChange={set('city')} />
                </div>
                <div>
                  <label className="label">Postcode</label>
                  <input className="input" value={form.postcode ?? ''} onChange={set('postcode')} />
                </div>
              </div>
              <div>
                <label className="label">Country</label>
                <select className="select" value={form.countryCode} onChange={set('countryCode')}>
                  {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Right: Additional details */}
          <div className="space-y-4">
            <div className="card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-700">Property Details</h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Tenure</label>
                  <select className="select" value={form.tenure} onChange={set('tenure')}>
                    <option value="">Select</option>
                    {TENURES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">EPC Rating</label>
                  <input className="input" value={form.epcRating} onChange={set('epcRating')} placeholder="A–G" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Parking</label>
                  <select className="select" value={form.parking} onChange={set('parking')}>
                    <option value="">Select</option>
                    {PARKING.map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Furnished</label>
                  <select className="select" value={form.furnished} onChange={set('furnished')}>
                    <option value="">Select</option>
                    {FURNISHED.map(f => <option key={f} value={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Council Tax Band</label>
                <input className="input" value={form.councilTaxBand} onChange={set('councilTaxBand')} placeholder="e.g. D" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Service Charge (£/yr)</label>
                  <input type="number" className="input" min={0} value={form.serviceCharge ?? ''} onChange={setN('serviceCharge')} />
                </div>
                <div>
                  <label className="label">Ground Rent (£/yr)</label>
                  <input type="number" className="input" min={0} value={form.groundRent ?? ''} onChange={setN('groundRent')} />
                </div>
              </div>
            </div>

            {/* Rental details */}
            {(form.listingType === 'lettings' || form.listingType === 'rental' || form.listingType === 'rent') && (
              <div className="card p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-700">Rental Details</h3>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="label">Deposit (£)</label>
                    <input type="number" className="input" min={0} value={form.deposit ?? ''} onChange={setN('deposit')} />
                  </div>
                  <div>
                    <label className="label">Holding Deposit (£)</label>
                    <input type="number" className="input" min={0} value={form.holdingDeposit ?? ''} onChange={setN('holdingDeposit')} />
                  </div>
                  <div>
                    <label className="label">Price/week (£)</label>
                    <input type="number" className="input" min={0} value={form.pricePerWeek ?? ''} onChange={setN('pricePerWeek')} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="label">Available From</label>
                    <input type="date" className="input" value={form.availabilityDate ?? ''} onChange={set('availabilityDate')} />
                  </div>
                  <div className="flex items-end gap-4">
                    <label className="flex items-center gap-2 cursor-pointer pb-2">
                      <input type="checkbox" className="w-4 h-4 rounded text-teal-600" checked={form.petFriendly ?? false} onChange={e => setForm(f => ({ ...f, petFriendly: e.target.checked }))} />
                      <span className="text-sm text-slate-700">Pets welcome</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer pb-2">
                      <input type="checkbox" className="w-4 h-4 rounded text-teal-600" checked={form.evCharging ?? false} onChange={e => setForm(f => ({ ...f, evCharging: e.target.checked }))} />
                      <span className="text-sm text-slate-700">EV charging</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div className="card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-700">Description</h3>
              <textarea
                className="input min-h-[120px]"
                value={form.description ?? ''}
                onChange={set('description')}
                placeholder="Property description…"
              />
            </div>

            {/* Publish status */}
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Status</p>
                  <p className="text-xs text-slate-500 capitalize">{property.status}</p>
                </div>
                <div className="flex gap-2">
                  {property.status !== 'published' && (
                    <button
                      onClick={() => router.push(`/dashboard/properties/${id}`)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-teal-500 text-white hover:bg-teal-600 transition-colors"
                    >
                      Publish
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Save button (bottom) */}
        <div className="mt-6 flex justify-end">
          <button
            onClick={() => updateMutation.mutate()}
            disabled={updateMutation.isPending}
            className="btn-primary flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {updateMutation.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </DashboardShell>
  );
}
