'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Copy, Check, Settings, Smartphone,
  Monitor,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button } from '@/components/ui/index';
import { getMe, getWidgetListings, saveWidgetConfig, getWidgetConfig } from '@/lib/api/index';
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
  const [savedInfo, setSavedInfo] = useState<any>(null);

  useEffect(() => {
    getMe()
      .then((m: any) => setAgencyId(m?.agencyId ?? m?.agency?.id ?? null))
      .catch(e => { console.error('Operation failed:', e); toast.error(e?.response?.data?.message || 'Operation failed'); });

    getWidgetConfig()
      .then((cfg: any) => {
        setSavedInfo(cfg);
        if (cfg?.config) {
          if (cfg.config.widgetType) setWidgetType(cfg.config.widgetType);
          if (cfg.config.primaryColor) setPrimaryColor(cfg.config.primaryColor);
          if (cfg.config.borderRadius != null) setBorderRadius(String(cfg.config.borderRadius));
          if (cfg.config.showBranding != null) setShowBranding(cfg.config.showBranding);
        }
      })
      .catch(() => { /* no saved config yet — fall back to local defaults */ });
  }, []);

  const saveMutation = useMutation({
    mutationFn: () => saveWidgetConfig({
      widgetType,
      primaryColor,
      borderRadius: Number(borderRadius),
      showBranding,
      limit: 12,
      display: 'grid',
      showSearch: true,
      showFilters: true,
      sortBy: 'newest',
    }),
    onSuccess: (data: any) => {
      setSavedInfo(data);
      toast.success('Configuration saved — embed code updated');
    },
    onError: () => toast.error('Failed to save configuration'),
  });

  const { data: liveListings } = useQuery({
    queryKey: ['widget-live', agencyId],
    queryFn: () => getWidgetListings(agencyId as string, { limit: 3 }),
    enabled: !!agencyId && widgetType === 'listings',
  });

  const origin = typeof window !== 'undefined' ? window.location.origin : SITE_URL;
  const resolvedAgency = agencyId ?? 'YOUR_AGENCY_ID';

  const embedCode = savedInfo?.embed?.iframe
    ? savedInfo.embed.iframe
    : `<iframe src="${origin}/w/${resolvedAgency}?limit=12&theme=${encodeURIComponent(primaryColor)}"
  width="100%" height="600"
  style="border:none;border-radius:${borderRadius}px;"
  title="NextRoof Listings"></iframe>`;

  const reactCode = savedInfo?.embed?.react
    ? savedInfo.embed.react
    : `export function NextRoofListings() {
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
                  <h3 className="font-bold text-txt">Widget Configuration</h3>
                  <p className="text-xs text-txt-muted">Customise appearance and behaviour</p>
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
                          : 'bg-surface-muted border-2 border-transparent hover:border-border'
                      }`}>
                      <p className={`text-sm font-medium ${widgetType === w.value ? 'text-teal-700' : 'text-txt'}`}>{w.label}</p>
                      <p className="text-xs text-txt-muted mt-0.5">{w.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Colour */}
              <div className="mb-5">
                <label className="label">Primary Colour</label>
                <div className="flex items-center gap-3">
                  <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
                    className="w-10 h-10 rounded-lg border border-border cursor-pointer" />
                  <input className="input flex-1" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)} />
                </div>
              </div>

              {/* Border radius */}
              <div className="mb-5">
                <label className="label">Border Radius ({borderRadius}px)</label>
                <input type="range" min="0" max="24" value={borderRadius}
                  onChange={e => setBorderRadius(e.target.value)}
                  className="w-full h-2 bg-border rounded-lg appearance-none cursor-pointer" />
              </div>

              {/* Branding toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-txt">Show branding</p>
                  <p className="text-xs text-txt-muted">Display &quot;Powered by NextRoof&quot;</p>
                </div>
                <button onClick={() => setShowBranding(!showBranding)}
                  className={`w-11 h-6 rounded-full transition-colors ${showBranding ? 'bg-teal-600' : 'bg-surface-sunken'}`}>
                  <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform mt-0.5 ${showBranding ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>

            {/* Embed code */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-txt">Embed Code</h3>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    loading={saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    {savedInfo ? 'Update' : 'Save'} Embed
                  </Button>
                  <Badge color="blue">HTML</Badge>
                </div>
              </div>
              {savedInfo?.token && (
                <p className="text-xs text-txt-muted mb-3 flex items-center gap-2">
                  <span className="font-semibold text-teal-600">Saved</span>
                  <span className="font-mono">token: {savedInfo.token}</span>
                </p>
              )}
              <div className="relative">
                <pre className="bg-navy-dark txt-inverse text-xs p-4 rounded-xl overflow-x-auto font-mono whitespace-pre-wrap">
                  {embedCode}
                </pre>
                <button onClick={() => copyCode(embedCode)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-navy-mid hover:bg-navy-mid transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-txt-faint" />}
                </button>
              </div>
            </div>

            {/* React component */}
            <div className="card p-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-txt">React Component</h3>
                <Badge color="purple">React</Badge>
              </div>
              <div className="relative">
                <pre className="bg-navy-dark txt-inverse text-xs p-4 rounded-xl overflow-x-auto font-mono whitespace-pre-wrap">
                  {reactCode}
                </pre>
                <button onClick={() => copyCode(reactCode)}
                  className="absolute top-3 right-3 p-2 rounded-lg bg-navy-mid hover:bg-navy-mid transition-colors">
                  {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-txt-faint" />}
                </button>
              </div>
            </div>
          </div>

          {/* Live preview */}
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-txt">Live Preview</h3>
                <div className="flex gap-1 bg-surface-subtle rounded-lg p-1">
                  <button onClick={() => setPreviewMode('desktop')}
                    className={`p-1.5 rounded-md ${previewMode === 'desktop' ? 'bg-white shadow-sm' : ''}`}>
                    <Monitor className="w-4 h-4 text-txt-muted" />
                  </button>
                  <button onClick={() => setPreviewMode('mobile')}
                    className={`p-1.5 rounded-md ${previewMode === 'mobile' ? 'bg-white shadow-sm' : ''}`}>
                    <Smartphone className="w-4 h-4 text-txt-muted" />
                  </button>
                </div>
              </div>

              {/* Preview frame */}
              <div className={`mx-auto border-2 border-border rounded-2xl overflow-hidden bg-white ${
                previewMode === 'mobile' ? 'max-w-[320px]' : 'w-full'
              }`}>
                <div className="bg-surface-subtle px-4 py-2 border-b border-border flex items-center gap-2">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-400" />
                  </div>
                  <div className="flex-1 bg-white rounded-md px-3 py-1 text-xs text-txt-faint">
                    yourwebsite.co.uk
                  </div>
                </div>

                <div className="p-4" style={{ '--tw-accent': primaryColor } as any}>
                  {widgetType === 'search' && (
                    <div>
                      <h4 className="font-bold text-txt mb-3">Find Your Perfect Property</h4>
                      <div className="space-y-2">
                        <input className="w-full px-3 py-2 rounded-lg border border-border text-sm" placeholder="Postcode or area" readOnly />
                        <div className="grid grid-cols-2 gap-2">
                          <select className="px-3 py-2 rounded-lg border border-border text-sm text-txt-muted">
                            <option>Property type</option>
                          </select>
                          <select className="px-3 py-2 rounded-lg border border-border text-sm text-txt-muted">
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
                      <h4 className="font-bold text-txt mb-3">Available Properties</h4>
                      <div className="space-y-3">
                        {(liveListings && liveListings.length ? liveListings : []).map((l: any) =>
                          l && l.id ? (
                            <div key={l.id} className="flex gap-3 p-2 rounded-lg bg-surface-muted">
                              <div
                                className="w-16 h-16 rounded-lg bg-border shrink-0"
                                style={l.imageUrl ? { backgroundImage: `url(${l.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-txt truncate">{l.title}</p>
                                <p className="text-xs text-txt-muted truncate">{l.address}</p>
                                <p className="text-xs font-bold mt-1" style={{ color: primaryColor }}>
                                  £{Number(l.price).toLocaleString()}{l.listingType === 'rent' ? '/mo' : ''}
                                </p>
                              </div>
                            </div>
                          ) : null
                        )}
                        {!(liveListings && liveListings.length) && (
                          <p className="text-xs text-txt-muted text-center py-6">No live listings yet — publish properties to populate this preview.</p>
                        )}
                      </div>
                    </div>
                  )}
                  {widgetType === 'valuation' && (
                    <div>
                      <h4 className="font-bold text-txt mb-3">Free Property Valuation</h4>
                      <input className="w-full px-3 py-2 rounded-lg border border-border text-sm mb-2" placeholder="Enter your postcode" readOnly />
                      <button className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
                        style={{ backgroundColor: primaryColor }}>
                        Get Valuation
                      </button>
                    </div>
                  )}
                  {widgetType === 'contact' && (
                    <div>
                      <h4 className="font-bold text-txt mb-3">Get in Touch</h4>
                      <div className="space-y-2">
                        <input className="w-full px-3 py-2 rounded-lg border border-border text-sm" placeholder="Your name" readOnly />
                        <input className="w-full px-3 py-2 rounded-lg border border-border text-sm" placeholder="Email" readOnly />
                        <input className="w-full px-3 py-2 rounded-lg border border-border text-sm" placeholder="Phone" readOnly />
                        <button className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
                          style={{ backgroundColor: primaryColor }}>
                          Send Message
                        </button>
                      </div>
                    </div>
                  )}
                  {widgetType === 'reviews' && (
                    <div>
                      <h4 className="font-bold text-txt mb-3">Client Reviews</h4>
                      <div className="p-3 rounded-lg bg-surface-muted">
                        <div className="flex gap-1 mb-2">
                          {[1,2,3,4,5].map(s => (
                            <svg key={s} className="w-4 h-4 text-amber-500 fill-amber-500" viewBox="0 0 20 20">
                              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                            </svg>
                          ))}
                        </div>
                        <p className="text-xs text-txt-secondary">&quot;Excellent service! Found tenants within 48 hours.&quot;</p>
                        <p className="text-xs text-txt-muted mt-2">— Sarah M., Landlord</p>
                      </div>
                    </div>
                  )}
                </div>

                {showBranding && (
                  <div className="text-center py-2 border-t border-surface-muted">
                    <p className="text-[10px] text-txt-faint">Powered by <span className="font-medium" style={{ color: primaryColor }}>NextRoof</span></p>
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
