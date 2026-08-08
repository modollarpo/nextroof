'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Copy, Check, Settings, Smartphone,
  Monitor,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button } from '@/components/ui/index';
import { getMe, getWidgetListings } from '@/lib/api/index';
import { SITE_URL } from '@/lib/config';
import { toast } from 'react-hot-toast';

export default function WidgetPage() {
  const [widgetType, setWidgetType] = useState('search');
  const [primaryColor, setPrimaryColor] = useState('#0d9488');
  const [borderRadius, setBorderRadius] = useState('12');
  const [showBranding, setShowBranding] = useState(true);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);
  const [agencyId, setAgencyId] = useState<string | null>(null);

  useEffect(() => {
    getMe()
      .then((m: any) => setAgencyId(m?.agencyId ?? m?.agency?.id ?? null))
      .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });
  }, []);

  const { data: liveListings } = useQuery({
    queryKey: ['widget-live', agencyId],
    queryFn: () => getWidgetListings(agencyId as string, { limit: 3 }),
    enabled: !!agencyId && widgetType === 'listings',
  });

  const origin = typeof window !== 'undefined' ? window.location.origin : SITE_URL;
  const resolvedAgency = agencyId ?? 'YOUR_AGENCY_ID';

  const embedCode = `<iframe src="${origin}/w/${resolvedAgency}?limit=12&theme=${encodeURIComponent(primaryColor)}"
  width="100%" height="600"
  style="border:none;border-radius:${borderRadius}px;"
  title="NextRoof Listings"></iframe>`;

  const reactCode = `export function NextRoofListings() {
  return (
    <iframe
      src="${origin}/w/${resolvedAgency}?limit=12&theme=${encodeURIComponent(primaryColor)}"
      width="100%"
      height="600"
      style={{ border: 'none', borderRadius: ${borderRadius} }}
      title="NextRoof Listings"
    />
  );
}`;

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const WIDGET_TYPES = [
    { value: 'search', label: 'Property Search', desc: 'Embeddable search form' },
    { value: 'listings', label: 'Listings Grid', desc: 'Show available properties' },
    { value: 'valuation', label: 'Valuation Tool', desc: 'Instant property valuation' },
    { value: 'contact', label: 'Contact Form', desc: 'Lead capture form' },
    { value: 'reviews', label: 'Reviews Slider', desc: 'Client testimonials' },
  ];

  return (
    <DashboardShell title="Website Widget" subtitle="Embed property tools on your website">
      <div className="page-container section-gap">

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Configuration */}
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center">
                  <Settings className="w-4.5 h-4.5 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900">Widget Configuration</h3>
                  <p className="text-xs text-slate-500">Customise appearance and behaviour</p>
                </div>
              </div>

              {/* Widget type */}
              <div className="mb-5">
                <label className="label">Widget Type</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WIDGET_TYPES.map(w => (
                    <button key={w.value} onClick={() => setWidgetType(w.value)}
                      className={`p-3 rounded-xl text-left transition-all ${
                        widgetType === w.value
                          ? 'bg-teal-50 border-2 border-teal-500'
                          : 'bg-slate-50 border-2 border-transparent hover:border-slate-200'
                      }`}>
                      <p className={`text-sm font-medium ${widgetType === w.value ? 'text-teal-700' : 'text-slate-900'}`}>{w.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{w.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Colour */}
              <div className="mb-5">
                <label className="label">Primary Colour</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border border-slate-200 cursor-pointer" />
                  <input className="input flex-1" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} />
                </div>
              </div>

              {/* Border radius */}
              <div className="mb-5">
                <label className="label">Border Radius ({borderRadius}px)</label>
                <input type="range" min="0" max="24" value={borderRadius}
                  onChange={e => setBorderRadius(e.target.value)}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer" />
              </div>

              {/* Branding toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900">Show branding</p>
                  <p className="text-xs text-slate-500">Display &quot;Powered by NextRoof&quot;</p>
                </div>
                <button onClick={() => setShowBranding(!showBranding)}
                  className={`w-11 h-6 rounded-full transition-colors ${showBranding ? 'bg-teal-600' : 'bg-slate-300'}`}>
                  <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${showBranding ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>

            {/* Embed code */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900">Embed Code</h3>
                <div className="flex gap-2">
                  <Badge color="blue">HTML</Badge>
                </div>
              </div>
              <div className="relative">
                <pre className="bg-slate-900 text-slate-100 text-xs p-4 rounded-xl overflow-x-auto font-mono whitespace-pre-wrap">
                  {embedCode}
                </pre>
                <button onClick={() => copyCode(embedCode)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                </button>
              </div>
            </div>

            {/* React component */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900">React Component</h3>
                <Badge color="purple">React</Badge>
              </div>
              <div className="relative">
                <pre className="bg-slate-900 text-slate-100 text-xs p-4 rounded-xl overflow-x-auto font-mono whitespace-pre-wrap">
                  {reactCode}
                </pre>
                <button onClick={() => copyCode(reactCode)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-slate-400" />}
                </button>
              </div>
            </div>
          </div>

          {/* Live preview */}
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-900">Live Preview</h3>
                <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
                  <button onClick={() => setPreviewMode('desktop')}
                    className={`p-1.5 rounded-md ${previewMode === 'desktop' ? 'bg-white shadow-sm' : ''}`}>
                    <Monitor className="w-4 h-4 text-slate-600" />
                  </button>
                  <button onClick={() => setPreviewMode('mobile')}
                    className={`p-1.5 rounded-md ${previewMode === 'mobile' ? 'bg-white shadow-sm' : ''}`}>
                    <Smartphone className="w-4 h-4 text-slate-600" />
                  </button>
                </div>
              </div>

              {/* Preview frame */}
              <div className={`mx-auto border-2 border-slate-200 rounded-2xl overflow-hidden bg-white ${
                previewMode === 'mobile' ? 'max-w-[320px]' : 'w-full'
              }`}>
                <div className="bg-slate-100 px-4 py-2 border-b border-slate-200 flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
                  </div>
                  <div className="flex-1 bg-white rounded-md px-3 py-1 text-xs text-slate-400">
                    yourwebsite.co.uk
                  </div>
                </div>

                <div className="p-4" style={{ '--tw-accent': primaryColor } as any}>
                  {widgetType === 'search' && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-3">Find Your Perfect Property</h4>
                      <div className="space-y-2">
                        <input className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" placeholder="Postcode or area" readOnly />
                        <div className="grid grid-cols-2 gap-2">
                          <select className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-500">
                            <option>Property type</option>
                          </select>
                          <select className="px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-500">
                            <option>Bedrooms</option>
                          </select>
                        </div>
                        <button className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
                          style={{ backgroundColor: primaryColor }}>
                          Search Properties
                        </button>
                      </div>
                    </div>
                  )}
                  {widgetType === 'listings' && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-3">Available Properties</h4>
                      <div className="space-y-3">
                        {(liveListings && liveListings.length ? liveListings : [1, 2, 3]).map((l: any, i: number) =>
                          l && l.id ? (
                            <div key={l.id} className="flex gap-3 p-2 rounded-lg bg-slate-50">
                              <div
                                className="w-16 h-16 rounded-lg bg-slate-200 shrink-0"
                                style={l.imageUrl ? { backgroundImage: `url(${l.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-slate-900 truncate">{l.title}</p>
                                <p className="text-xs text-slate-500 truncate">{l.address}</p>
                                <p className="text-xs font-bold mt-1" style={{ color: primaryColor }}>
                                  £{Number(l.price).toLocaleString()}{l.listingType === 'rent' ? '/mo' : ''}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div key={i} className="flex gap-3 p-2 rounded-lg bg-slate-50">
                              <div className="w-16 h-16 rounded-lg bg-slate-200 shrink-0" />
                              <div className="flex-1">
                                <p className="text-xs font-medium text-slate-900">3 Bed Property</p>
                                <p className="text-xs text-slate-500">London</p>
                                <p className="text-xs font-bold mt-1" style={{ color: primaryColor }}>£2,500/mo</p>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                  {widgetType === 'valuation' && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-3">Free Property Valuation</h4>
                      <input className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm mb-2" placeholder="Enter your postcode" readOnly />
                      <button className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
                        style={{ backgroundColor: primaryColor }}>
                        Get Valuation
                      </button>
                    </div>
                  )}
                  {widgetType === 'contact' && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-3">Get in Touch</h4>
                      <div className="space-y-2">
                        <input className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" placeholder="Your name" readOnly />
                        <input className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" placeholder="Email" readOnly />
                        <input className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" placeholder="Phone" readOnly />
                        <button className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
                          style={{ backgroundColor: primaryColor }}>
                          Send Message
                        </button>
                      </div>
                    </div>
                  )}
                  {widgetType === 'reviews' && (
                    <div>
                      <h4 className="font-bold text-slate-900 mb-3">Client Reviews</h4>
                      <div className="p-3 rounded-lg bg-slate-50">
                        <div className="flex gap-1 mb-2">
                          {[1,2,3,4,5].map(s => (
                            <svg key={s} className="w-4 h-4 text-amber-500 fill-amber-500" viewBox="0 0 20 20">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                        <p className="text-xs text-slate-700">&quot;Excellent service! Found tenants within 48 hours.&quot;</p>
                        <p className="text-xs text-slate-500 mt-2">— Sarah M., Landlord</p>
                      </div>
                    </div>
                  )}
                </div>

                {showBranding && (
                  <div className="text-center py-2 border-t border-slate-100">
                    <p className="text-[10px] text-slate-400">Powered by <span className="font-medium" style={{ color: primaryColor }}>NextRoof</span></p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
