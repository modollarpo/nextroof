'use client';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Zap, MapPin, BarChart3, Clock } from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { api } from '@/lib/api/index';
import { FieldHelp, InlineHint, SectionGuide } from '@/components/ui/HelperText';
import { toast } from 'react-hot-toast';

type AvmResult = {
  estimatedRent: number;
  lowEnd: number;
  highEnd: number;
  confidence: number;
  comparablesCount: number;
  dataWindowDays: number;
  comparables?: { distance: string; bedrooms: number; type: string; rent: number }[];
  marketTrend?: 'rising' | 'stable' | 'falling';
  trendPct?: number;
};

export default function AvmPage() {
  const [postcode, setPostcode] = useState('');
  const [bedrooms, setBedrooms] = useState('2');
  const [type, setType] = useState('flat');
  const [condition, setCondition] = useState('good');
  const [furnished, setFurnished] = useState('unfurnished');

  const avm = useMutation<{ data: AvmResult }, Error>({
    mutationFn: () =>
      api.post('/kiki/avm', {
        postcode: postcode.replace(/\s/g, '').toUpperCase(),
        bedrooms: Number(bedrooms),
        propertyType: type,
        condition,
        furnished,
      }),
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });
  const r = (avm.data?.data ?? null) as AvmResult | null;

  return (
    <DashboardShell title="Kiki AVM" subtitle="AI-powered rental valuation model">
      <div className="page-container max-w-4xl">
        <SectionGuide
          title="What is Kiki AVM?"
          body="Kiki analyses comparable lettings within 0.5 miles of the postcode to estimate market rental value. It adjusts for property type, condition, furnishing, and local supply/demand. Use this to set competitive asking rents, validate landlord expectations, or benchmark your portfolio."
          storageKey="kiki-avm"
          link={{ href: '/help', label: 'How Kiki calculates valuations' }}
        />

        <div className="grid lg:grid-cols-2 gap-8">
          {/* ─── Input ─── */}
          <div className="card p-6 space-y-5">
            <h2 className="font-bold text-slate-900">Property details</h2>

            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                Postcode
                <FieldHelp
                  text="Full UK postcode. Kiki searches comparables within 0.5 miles. Outer areas may have lower confidence."
                  position="right"
                />
              </label>
              <input
                value={postcode}
                onChange={e => setPostcode(e.target.value.toUpperCase())}
                placeholder="Enter postcode e.g. SW1A 1AA"
                className="input w-full font-mono uppercase tracking-widest"
                maxLength={8}
              />
              <InlineHint text="UK postcodes only. African & UAE markets: Q3 2025." type="info" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                  Bedrooms
                  <FieldHelp text="Studios count as 0. HMO rooms are priced per room." />
                </label>
                <select value={bedrooms} onChange={e => setBedrooms(e.target.value)} className="select w-full">
                  <option value="0">Studio</option>
                  {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n} bed</option>)}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                  Property type
                  <FieldHelp text="HMOs are valued per room. All others are per property." />
                </label>
                <select value={type} onChange={e => setType(e.target.value)} className="select w-full">
                  <option value="flat">Flat / Apartment</option>
                  <option value="terraced">Terraced House</option>
                  <option value="semi">Semi-Detached</option>
                  <option value="detached">Detached</option>
                  <option value="hmo">HMO</option>
                  <option value="studio">Studio</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                  Condition
                  <FieldHelp text="Newly renovated adds 8–15% premium over fair condition in most markets." />
                </label>
                <select value={condition} onChange={e => setCondition(e.target.value)} className="select w-full">
                  <option value="excellent">Excellent / New</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                  <option value="poor">Poor / Needs work</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 mb-1.5">
                  Furnished
                  <FieldHelp text="Furnished adds 5–12% in city centres. Minimal effect in suburban areas." />
                </label>
                <select value={furnished} onChange={e => setFurnished(e.target.value)} className="select w-full">
                  <option value="furnished">Furnished</option>
                  <option value="part_furnished">Part-furnished</option>
                  <option value="unfurnished">Unfurnished</option>
                </select>
              </div>
            </div>

            <button
              onClick={() => avm.mutate()}
              disabled={postcode.replace(/\s/g,'').length < 5 || avm.isPending}
              className="btn-teal w-full gap-2 disabled:opacity-40"
            >
              {avm.isPending
                ? <><span className="spinner w-4 h-4" />Analysing comparable lettings…</>
                : <><Zap className="w-4 h-4" />Get Kiki valuation</>
              }
            </button>

            {avm.isError && (
              <InlineHint text="Valuation failed. The postcode may be invalid or have insufficient data." type="error" />
            )}
          </div>

          {/* ─── Results ─── */}
          <div>
            {!r && !avm.isPending && (
              <div className="card p-10 flex flex-col items-center justify-center text-center gap-4 h-full border-dashed border-slate-200">
                <BarChart3 className="w-12 h-12 text-slate-200" />
                <div>
                  <p className="font-semibold text-slate-500">Enter property details</p>
                  <p className="text-sm text-slate-400 mt-1">
                    Kiki will analyse comparable lettings and return an instant valuation with confidence score
                  </p>
                </div>
              </div>
            )}
            {avm.isPending && (
              <div className="card p-10 flex flex-col items-center justify-center gap-4 h-full">
                <Zap className="w-10 h-10 text-teal-400 animate-pulse" />
                <p className="font-semibold text-slate-700">Kiki is analysing local market data…</p>
              </div>
            )}
            {r && (
              <div className="space-y-4">
                {/* Main estimate */}
                <div className="card p-6 bg-gradient-to-br from-[#0B1F33] to-[#0C3B52] text-white">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="w-4 h-4 text-teal-300" />
                    <span className="text-xs font-bold uppercase tracking-widest text-teal-300">Kiki AVM Estimate</span>
                    <FieldHelp
                      text="This is an AI estimate based on comparable lettings data. It is not a formal RICS valuation."
                      position="bottom"
                    />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-black font-mono tracking-tight">
                      £{r.estimatedRent?.toLocaleString()}
                    </span>
                    <span className="text-slate-300 text-lg">pcm</span>
                  </div>
                  <p className="text-sm text-slate-300 mt-1">
                    Range: £{r.lowEnd?.toLocaleString()} – £{r.highEnd?.toLocaleString()} pcm
                  </p>
                  <div className="flex items-center gap-2 text-xs text-teal-300 mt-4">
                    <Clock className="w-3.5 h-3.5" />
                    {r.comparablesCount} comparable {r.comparablesCount === 1 ? 'property' : 'properties'} analysed
                  </div>
                </div>

                {/* Confidence */}
                <div className="card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                      Data confidence
                      <FieldHelp text="Based on R² fit, sample size, and spatial proximity of comparables. Below 60%: treat estimate with caution." />
                    </span>
                    <span className="font-mono font-bold text-teal-700">{r.confidence}%</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${r.confidence >= 80 ? 'bg-teal-500' : r.confidence >= 60 ? 'bg-amber-400' : 'bg-red-400'}`}
                      style={{ width: `${r.confidence}%` }}
                    />
                  </div>
                  {r.confidence < 60 && (
                    <InlineHint
                      text="Low confidence — hedonic model has limited local data. Consider a formal valuation for high-value decisions."
                      type="warning"
                    />
                  )}
                </div>

                {/* Model Metrics (enterprise) */}
                {(r as any).modelMetrics && (r as any).modelMetrics.r2 > 0 && (
                  <div className="card p-4">
                    <h3 className="text-sm font-bold text-slate-900 mb-2">Model metrics</h3>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.r2}</p>
                        <p className="text-[10px] text-slate-500 font-semibold">R² Score</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.residualSE}</p>
                        <p className="text-[10px] text-slate-500 font-semibold">Residual SE</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50">
                        <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.featureCount}</p>
                        <p className="text-[10px] text-slate-500 font-semibold">Features</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Comparables */}
                {(r.comparables?.length ?? 0) > 0 && (
                  <div className="card p-4">
                    <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                      Top comparables
                      <FieldHelp text="Recent lettings within 0.5 miles that Kiki used to build the estimate." />
                    </h3>
                    <div className="space-y-1">
                      {r.comparables!.slice(0, 5).map((c: any, i: number) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-sm py-2 border-b border-slate-100 last:border-0"
                        >
                          <div className="flex items-center gap-2 text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {c.distance ? `${c.distance}mi · ` : ''}{c.address ? c.address : `${c.bedrooms || 0} bed ${c.type ?? 'property'}`}
                          </div>
                          <span className="font-semibold font-mono text-slate-900">
                            £{c.rent?.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* RICS / Regulatory Disclaimer */}
                <div className="card p-4 bg-slate-50 border border-slate-200">
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    <span className="font-semibold text-slate-600">Important:</span> This Automated Valuation Model (AVM) provides an indicative rental estimate based on comparable letting data and hedonic regression analysis. It is <span className="font-semibold">not a formal RICS Red Book valuation</span> and should not be relied upon as the sole basis for rental pricing decisions. Estimates may be affected by data limitations, property condition changes, and local market fluctuations. For high-value decisions, a professional valuation surveyor&apos;s opinion is recommended. NextRoof Ltd is not responsible for any losses arising from reliance on this estimate. Data sourced from HM Land Registry and internal records.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
