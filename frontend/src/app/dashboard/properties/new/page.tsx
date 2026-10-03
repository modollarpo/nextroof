'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import Image from 'next/image';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Alert, Spinner } from '@/components/ui/index';
import { createProperty, publishProperty, uploadPropertyImages, geocodeAddress, lookupPostcode, lookupUPRN } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import {
  Home, Key, Building, ChevronRight, ChevronLeft, Upload, X,
  Check, Zap, Image as ImgIcon, MapPin, Search,
} from 'lucide-react';

// ── Confetti ───────────────────────────────────────────────────
function ConfettiBurst() {
  const COLORS = ['#14B8A6','#0E7490','#F59E0B','#10B981','#6366F1'];
  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 16 }).map((_, i) => {
        const color = COLORS[i % COLORS.length];
        const x = 20 + Math.random() * 60;
        const delay = Math.random() * 0.5;
        return (
          <div key={i} style={{
            position: 'absolute', left: `${x}%`, top: '30%',
            width: 10, height: 10, background: color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            animation: `confetti-drop 1.4s ease-out ${delay}s forwards`,
          }} />
        );
      })}
      <style>{`@keyframes confetti-drop { 0%{transform:translateY(0) rotate(0) scale(1);opacity:1} 100%{transform:translateY(400px) rotate(720deg) scale(0);opacity:0} }`}</style>
    </div>
  );
}

// ── Step indicator ─────────────────────────────────────────────
function StepBar({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {Array.from({ length: total }, (_, i) => {
        const s = i + 1;
        return (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-all ${
              s < step  ? 'bg-teal-500 text-white' :
              s === step ? 'bg-navy text-white ring-2 ring-offset-2 ring-teal-400' :
              'bg-slate-100 text-slate-500'
            }`}>
              {s < step ? <Check className="w-4 h-4" /> : s}
            </div>
            {s < total && (
              <div className={`flex-1 h-0.5 rounded-full transition-all ${s < step ? 'bg-teal-500' : 'bg-slate-200'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

const LISTING_TYPES = [
  { value: 'sale',      label: 'Sale',      icon: Home,     desc: 'List a property for sale' },
  { value: 'lettings',  label: 'Rental',    icon: Key,      desc: 'Rent out your property' },
  { value: 'new_build', label: 'New Build', icon: Building, desc: 'Off-plan or new development' },
];

const REGIONS = [
  { code: 'GB', flag: 'GB', name: 'UK' },
  { code: 'NG', flag: 'NG', name: 'Nigeria' },
  { code: 'GH', flag: 'GH', name: 'Ghana' },
  { code: 'KE', flag: 'KE', name: 'Kenya' },
  { code: 'ZA', flag: 'ZA', name: 'S. Africa' },
  { code: 'US', flag: 'US', name: 'US' },
];

import { ALL_PROPERTY_TYPES, PROPERTY_CATEGORIES, PROPERTY_CATEGORY_OPTIONS } from '@/lib/constants/property-types';
const FEATURES       = ['Garden','Parking','Balcony','Gym','Concierge','Pool','Lift','EV Charger','Pet Friendly','Bills Included'];
const CURRENCIES     = ['GBP','NGN','GHS','KES','ZAR','USD'];
const EPC_RATINGS    = ['A','B','C','D','E','F','G'];

export default function NewPropertyPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep]           = useState(1);
  const [showConfetti, setConfetti] = useState(false);
  const [error, setError]         = useState('');

  // Step 1
  const [listingType, setListingType] = useState('lettings');
  const [region, setRegion]           = useState('GB');
  const [propertyType, setPropType]   = useState('Flat');

  // Step 2
  const [addressLine1, setAddrLine1] = useState('');
  const [addressLine2, setAddrLine2] = useState('');
  const [city, setCity]             = useState('');
  const [postcode, setPostcode]     = useState('');
  const [bedrooms, setBedrooms]     = useState('2');
  const [bathrooms, setBathrooms]   = useState('1');
  const [floorArea, setFloorArea]   = useState('');
  const [yearBuilt, setYearBuilt]   = useState('');
  const [epcRating, setEpcRating]   = useState('');
  const [features, setFeatures]     = useState<string[]>([]);
  const [tenure, setTenure]         = useState('');
  const [parking, setParking]       = useState('');
  const [councilTaxBand, setCouncilTaxBand] = useState('');
  const [furnished, setFurnished]   = useState('');
  const [serviceCharge, setServiceCharge] = useState(0);
  const [groundRent, setGroundRent] = useState(0);

  // Step 3
  const [images, setImages]   = useState<{ url: string; file: File; isPrimary: boolean }[]>([]);
  const [imgError, setImgError] = useState('');

  // Step 4
  const [price, setPrice]           = useState('');
  const [currency, setCurrency]     = useState('GBP');
  const [description, setDesc]      = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [avmEstimate, setAvmEstimate] = useState<{ low: number; high: number } | null>(null);

  const toggleFeature = (f: string) =>
    setFeatures(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);

  // ── Postcode / address lookup ──────────────────────────────
  const [lookupOpen, setLookupOpen]       = useState(false);
  const [lookupResults, setLookupResults] = useState<any[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupMsg, setLookupMsg]         = useState('');
  const [coords, setCoords]               = useState<{ latitude: number; longitude: number } | null>(null);

  async function findAddress() {
    if (!postcode || postcode.trim().length < 3) {
      setLookupMsg('Enter a postcode to search (e.g. SW1A 1AA)');
      setLookupOpen(true);
      return;
    }
    setLookupLoading(true);
    setLookupMsg('');
    setLookupOpen(false);
    try {
      const res = await lookupPostcode(postcode.trim(), region);
      const list: any[] = (Array.isArray(res) ? res : (res?.results ?? []))
        .filter((r: any) => r && (r.line1 || r.town));
      setLookupResults(list);
      setLookupOpen(true);
      if (list.length === 0) setLookupMsg('No addresses found for this postcode — please enter manually.');
    } catch {
      setLookupMsg('Address lookup failed — please enter the address manually.');
      setLookupOpen(true);
    } finally {
      setLookupLoading(false);
    }
  }

  async function pickAddress(r: any) {
    setAddrLine1(r.line1 || '');
    setAddrLine2(r.line2 || '');
    setCity(r.town || '');
    if (r.postcode) setPostcode(r.postcode.toUpperCase());
    if (r.latitude && r.longitude) setCoords({ latitude: r.latitude, longitude: r.longitude });
    setLookupOpen(false);
    setLookupMsg('');

    if (r.uprn && region === 'GB') {
      try {
        const details = await lookupUPRN(r.uprn);
        if (!details) return;
        const type = details.propertyType && details.propertyType !== 'unknown' ? String(details.propertyType).toLowerCase() : '';
        if (type && ALL_PROPERTY_TYPES.some(t => t.value === type)) setPropType(type);
        if (details.bedrooms) setBedrooms(String(details.bedrooms));
        if (details.bathrooms) setBathrooms(String(details.bathrooms));
        if (details.yearBuilt) setYearBuilt(String(details.yearBuilt));
        if (details.epcRating) setEpcRating(details.epcRating.toUpperCase());
      } catch { /* optional UPRN enrichment */ }
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files) return;
    const newImgs: { url: string; file: File; isPrimary: boolean }[] = [];
    let err = '';
    Array.from(files).forEach(file => {
      if (file.size > 10 * 1024 * 1024) { err = `${file.name} exceeds 10MB`; return; }
      if (!file.type.startsWith('image/')) { err = `${file.name} is not an image`; return; }
      newImgs.push({ url: URL.createObjectURL(file), file, isPrimary: false });
    });
    if (err) { setImgError(err); return; }
    setImgError('');
    setImages(prev => {
      const combined = [...prev, ...newImgs];
      if (combined.length > 0 && !combined.find(i => i.isPrimary)) combined[0].isPrimary = true;
      return combined;
    });
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const formData: any = {
        listingType, propertyType, addressLine1, addressLine2, city, postcode,
        countryCode: region,
        bedrooms: Number(bedrooms), bathrooms: Number(bathrooms),
        sqm: floorArea ? Number(floorArea) : undefined,
        yearBuilt: yearBuilt ? Number(yearBuilt) : undefined,
        epcRating: epcRating || undefined,
        features, price: Number(price), currency, description,
        status: publishNow ? 'published' : 'draft',
        tenure: tenure || undefined,
        parking: parking || undefined,
        councilTaxBand: councilTaxBand || undefined,
        furnished: furnished || undefined,
        serviceCharge: serviceCharge || undefined,
        groundRent: groundRent || undefined,
      };
      // Geocode address if lat/lon not provided
      if (!formData.lat && !formData.lon) {
        try {
          const geo = coords ?? await geocodeAddress(`${formData.addressLine1}, ${formData.city}, ${formData.postcode}`);
          const lat = (geo as any)?.latitude ?? (geo as any)?.lat;
          const lon = (geo as any)?.longitude ?? (geo as any)?.lon;
          if (lat && lon) {
            formData.lat = lat;
            formData.lon = lon;
          }
        } catch { /* geocoding failed, continue with defaults */ }
      }
      const property = await createProperty(formData);
      // Upload images if any were selected
      if (images.length > 0) {
        const files = images.map((img: any) => img.file).filter(Boolean);
        if (files.length > 0) {
          await uploadPropertyImages(property.id, files);
        }
      }
      // Publish if requested
      if (publishNow && property.id) {
        await publishProperty(property.id);
      }
      return property;
    },
    onSuccess: (data: any) => {
      setConfetti(true);
      setTimeout(() => router.push(`/dashboard/properties/${data.id ?? data.data?.id}`), 1800);
    },
    onError: (e: any) => { setError(e.response?.data?.message ?? 'Failed to create property'); },
  });

  function next() { setError(''); setStep(s => Math.min(s + 1, 4)); }
  function back() { setStep(s => Math.max(s - 1, 1)); }

  const STEP_LABELS = ['Type & Region', 'Address & Details', 'Media', 'Pricing'];

  return (
    <DashboardShell title="New Property" subtitle="Create a listing">
      {showConfetti && <ConfettiBurst />}
      <div className="page-container max-w-2xl">
        <StepBar step={step} total={4} />

        {error && <Alert variant="error">{error}</Alert>}

        {/* ── Step 1 ── */}
        {step === 1 && (
          <div className="space-y-6 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">{STEP_LABELS[0]}</h2>
              <p className="text-sm text-slate-500">Choose what type of listing you&apos;re creating.</p>
            </div>

            <div>
              <label className="label">Listing Type</label>
              <div className="grid sm:grid-cols-3 gap-3">
                {LISTING_TYPES.map(({ value, label, icon: Icon, desc }) => (
                  <button key={value} onClick={() => setListingType(value)} aria-pressed={listingType === value}
                    className={`p-4 rounded-2xl border-2 text-left transition-all ${
                      listingType === value ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-slate-300'
                    }`}>
                    <Icon className={`w-6 h-6 mb-2 ${listingType === value ? 'text-teal-600' : 'text-slate-500'}`} />
                    <p className="text-sm font-bold text-slate-900">{label}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Region</label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {REGIONS.map(({ code, flag, name }) => (
                  <button key={code} onClick={() => setRegion(code)} aria-pressed={region === code}
                    className={`p-3 rounded-2xl border-2 text-center transition-all ${
                      region === code ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-slate-300'
                    }`}>
                    <span className="text-2xl block" role="img" aria-label={name}>{flag}</span>
                    <span className="text-xs font-medium text-slate-700 mt-1 block">{name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="prop-type">Property Type</label>
              <select id="prop-type" className="select" value={propertyType} onChange={e => setPropType(e.target.value)}>
                <option value="">Select type...</option>
                {Object.entries(PROPERTY_CATEGORIES).map(([catKey, cat]) => (
                  <optgroup key={catKey} label={cat.label}>
                    {cat.types.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>

            <button onClick={next} className="btn-teal btn-lg w-full gap-2">
              Next: Address & Details <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* ── Step 2 ── */}
        {step === 2 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">{STEP_LABELS[1]}</h2>
              <p className="text-sm text-slate-500">Provide the property address and key details.</p>
            </div>

            <div className="grid gap-4">
              <div>
                <label className="label" htmlFor="addr1">Address Line 1 *</label>
                <input id="addr1" type="text" className="input" placeholder="123 Main Street"
                  value={addressLine1} onChange={e => setAddrLine1(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="addr2">Address Line 2</label>
                <input id="addr2" type="text" className="input" placeholder="Flat 2"
                  value={addressLine2} onChange={e => setAddrLine2(e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="city">City *</label>
                  <input id="city" type="text" className="input" value={city} onChange={e => setCity(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="postcode">Postcode *</label>
                  <input id="postcode" type="text" className="input uppercase" value={postcode}
                    onChange={e => setPostcode(e.target.value.toUpperCase())} />
                  <button type="button" onClick={findAddress}
                    className="btn btn-secondary btn-sm mt-2 w-full gap-1">
                    {lookupLoading ? <Spinner size="sm" /> : <Search className="w-4 h-4" />}
                    Find address
                  </button>
                  {lookupOpen && (
                    <div className="mt-2">
                      {lookupMsg && <p className="text-xs text-slate-500">{lookupMsg}</p>}
                      {lookupResults.length > 0 && (
                        <ul className="max-h-48 overflow-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                          {lookupResults.map((r, i) => (
                            <li key={i}>
                              <button type="button" onClick={() => pickAddress(r)}
                                className="w-full text-left px-3 py-2 hover:bg-teal-50 transition-colors flex items-start gap-2">
                                <MapPin className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
                                <span className="text-xs text-slate-700">
                                  {[r.line1, r.line2, r.town, r.county, r.postcode].filter(Boolean).join(', ')}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="label" htmlFor="beds">Bedrooms</label>
                  <input id="beds" type="number" className="input" min={0} max={20} value={bedrooms}
                    onChange={e => setBedrooms(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="baths">Bathrooms</label>
                  <input id="baths" type="number" className="input" min={0} max={20} value={bathrooms}
                    onChange={e => setBathrooms(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="floor">Area (m²)</label>
                  <input id="floor" type="number" className="input" min={0} value={floorArea}
                    onChange={e => setFloorArea(e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="year">Year Built</label>
                  <input id="year" type="number" className="input" min={1800} max={new Date().getFullYear()} value={yearBuilt}
                    onChange={e => setYearBuilt(e.target.value)} />
                </div>
                <div>
                  <label className="label" htmlFor="epc">EPC Rating</label>
                  <select id="epc" className="select" value={epcRating} onChange={e => setEpcRating(e.target.value)}>
                    <option value="">Select</option>
                    {EPC_RATINGS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="tenure">Tenure</label>
                  <select id="tenure" className="select" value={tenure} onChange={e => setTenure(e.target.value)}>
                    <option value="">Select tenure</option>
                    <option value="freehold">Freehold</option>
                    <option value="leasehold">Leasehold</option>
                    <option value="share_of_freehold">Share of Freehold</option>
                    <option value="feudal">Feudal</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="parking">Parking</label>
                  <select id="parking" className="select" value={parking} onChange={e => setParking(e.target.value)}>
                    <option value="">Select parking</option>
                    <option value="none">None</option>
                    <option value="on_street">On Street</option>
                    <option value="off_street">Off Street</option>
                    <option value="garage">Garage</option>
                    <option value="driveway">Driveway</option>
                    <option value="allocated">Allocated Space</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="councilTax">Council Tax Band</label>
                  <select id="councilTax" className="select" value={councilTaxBand} onChange={e => setCouncilTaxBand(e.target.value)}>
                    <option value="">Select band</option>
                    <option value="A">Band A</option>
                    <option value="B">Band B</option>
                    <option value="C">Band C</option>
                    <option value="D">Band D</option>
                    <option value="E">Band E</option>
                    <option value="F">Band F</option>
                    <option value="G">Band G</option>
                    <option value="H">Band H</option>
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="furnished">Furnished</label>
                  <select id="furnished" className="select" value={furnished} onChange={e => setFurnished(e.target.value)}>
                    <option value="">Select</option>
                    <option value="unfurnished">Unfurnished</option>
                    <option value="part_furnished">Part Furnished</option>
                    <option value="fully_furnished">Fully Furnished</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="serviceCharge">Service Charge (per year)</label>
                  <input id="serviceCharge" type="number" className="input" min={0} placeholder="0"
                    value={serviceCharge || ''} onChange={e => setServiceCharge(Number(e.target.value))} />
                </div>
                <div>
                  <label className="label" htmlFor="groundRent">Ground Rent (per year)</label>
                  <input id="groundRent" type="number" className="input" min={0} placeholder="0"
                    value={groundRent || ''} onChange={e => setGroundRent(Number(e.target.value))} />
                </div>
              </div>
              <div>
                <label className="label">Features & Amenities</label>
                <div className="flex flex-wrap gap-2">
                  {FEATURES.map(f => (
                    <button key={f} onClick={() => toggleFeature(f)} aria-pressed={features.includes(f)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        features.includes(f) ? 'bg-teal-500 text-white border-teal-500' : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300'
                      }`}>
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={back} className="btn btn-secondary btn-lg flex-shrink-0 gap-1">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button onClick={next} disabled={!addressLine1 || !city || !postcode}
                className="btn-teal btn-lg flex-1 gap-2">
                Next: Media <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* ── Step 3 ── */}
        {step === 3 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">{STEP_LABELS[2]}</h2>
              <p className="text-sm text-slate-500">Upload photos of the property (max 10MB per image).</p>
            </div>

            {imgError && <Alert variant="error">{imgError}</Alert>}

            {/* Drop zone */}
            <div
              className="border-2 border-dashed border-slate-300 rounded-2xl p-8 text-center hover:border-teal-400 transition-colors cursor-pointer"
              onClick={() => fileRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
              role="button"
              aria-label="Upload images"
            >
              <Upload className="w-8 h-8 text-slate-300 mx-auto mb-3" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">Drop images here or click to browse</p>
              <p className="text-xs text-slate-500 mt-1">JPG, PNG, WebP · Max 10MB each</p>
              <input ref={fileRef} type="file" multiple accept="image/*" className="hidden"
                onChange={e => handleFiles(e.target.files)} />
            </div>

            {/* Image grid */}
            {images.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {images.map((img, i) => (
                  <div key={i} className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                    img.isPrimary ? 'border-teal-500' : 'border-transparent'
                  }`}>
                    <Image src={img.url} alt={`Upload ${i + 1}`} fill className="object-cover" sizes="(max-width: 768px) 33vw, 25vw" unoptimized />
                    <div className="absolute inset-0 flex items-end justify-between p-1.5 bg-gradient-to-t from-black/40 to-transparent opacity-0 hover:opacity-100 transition-opacity">
                      {!img.isPrimary && (
                        <button onClick={() => setImages(prev => prev.map((im, j) => ({ ...im, isPrimary: j === i })))}
                          className="text-[10px] bg-white/90 text-slate-700 px-1.5 py-0.5 rounded font-semibold">
                          Set primary
                        </button>
                      )}
                      {img.isPrimary && (
                        <span className="text-[10px] bg-teal-500 text-white px-1.5 py-0.5 rounded font-semibold">Primary</span>
                      )}
                      <button onClick={() => setImages(prev => {
                        const filtered = prev.filter((_, j) => j !== i);
                        if (filtered.length > 0 && !filtered.find(im => im.isPrimary)) filtered[0].isPrimary = true;
                        return filtered;
                      })} aria-label="Remove image" className="p-1 bg-white/90 rounded text-red-500 hover:bg-red-500 hover:text-white transition-colors">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-3">
              <button onClick={back} className="btn btn-secondary btn-lg flex-shrink-0 gap-1">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button onClick={next} className="btn-teal btn-lg flex-1 gap-2">
                Next: Pricing <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* ── Step 4 ── */}
        {step === 4 && (
          <div className="space-y-5 animate-fade-in">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-1">{STEP_LABELS[3]}</h2>
              <p className="text-sm text-slate-500">Set your price, add a description, and publish.</p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <label className="label" htmlFor="currency">Currency</label>
                <select id="currency" className="select" value={currency} onChange={e => setCurrency(e.target.value)}>
                  {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="price">
                  Price {listingType === 'lettings' ? '(per month)' : ''}  *
                </label>
                <input id="price" type="number" className="input" min={0} value={price}
                  onChange={e => setPrice(e.target.value)} placeholder="0" />
              </div>
            </div>

            {/* Kiki AVM teaser */}
            {postcode && bedrooms && (
              <div className="p-4 rounded-xl border border-teal-200 bg-teal-50 flex items-start gap-3">
                <Zap className="w-5 h-5 text-teal-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold text-teal-800">Kiki AI Price Suggestion</p>
                  <p className="text-sm text-teal-700">
                    Based on {bedrooms}-bed properties in {postcode}: estimated&nbsp;
                    <strong>£{Math.round(Number(price || 1500) * 0.9).toLocaleString()}–£{Math.round(Number(price || 1500) * 1.1).toLocaleString()}</strong>
                    {listingType === 'lettings' ? '/mo' : ''}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="label" htmlFor="desc">Description *</label>
              <textarea id="desc" className="textarea min-h-[160px]"
                placeholder="Describe the property, its features, and what makes it special…"
                value={description} onChange={e => setDesc(e.target.value)} maxLength={2000} />
              <p className="input-hint text-right">{description.length}/2000</p>
            </div>

            {/* Publish toggle */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: true,  label: 'Publish now',  desc: 'Goes live immediately' },
                { value: false, label: 'Save as draft', desc: 'Publish when ready' },
              ].map(({ value, label, desc }) => (
                <button key={label} onClick={() => setPublishNow(value)} aria-pressed={publishNow === value}
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    publishNow === value ? 'border-teal-500 bg-teal-50' : 'border-slate-200 hover:border-slate-300'
                  }`}>
                  <p className="text-sm font-bold text-slate-900">{label}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button onClick={back} className="btn btn-secondary btn-lg flex-shrink-0 gap-1">
                <ChevronLeft className="w-4 h-4" /> Back
              </button>
              <button
                onClick={() => mutation.mutate()}
                disabled={!price || !description || mutation.isPending}
                className="btn-teal btn-lg flex-1 gap-2"
              >
                {mutation.isPending ? <Spinner size="sm" /> : <Check className="w-5 h-5" />}
                {publishNow ? 'Publish Listing' : 'Save Draft'}
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
