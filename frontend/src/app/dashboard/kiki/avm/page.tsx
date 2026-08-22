'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Sparkles, Zap, MapPin, BarChart3,
  ArrowUpRight, ArrowDownRight, Minus,
  Home, BedDouble, Info,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { api } from '@/lib/api/index';
import { FieldHelp, InlineHint } from '@/components/ui/HelperText';
import { formatCurrency, getUserCurrency } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from 'react-hot-toast';

type AvmResult = {
  estimatedRent: number;
  lowEnd: number;
  highEnd: number;
  confidence: number;
  comparablesCount: number;
  dataWindowDays: number;
  comparables?: { distance: string; bedrooms: number; type: string; rent: number; address?: string }[];
  marketTrend?: 'rising' | 'stable' | 'falling';
  trendPct?: number;
  reasoning?: string;
};

export default function AvmPage() {
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);

  const [postcode, setPostcode] = useState('');
  const [bedrooms, setBedrooms] = useState('2');
  const [type, setType] = useState('flat');
  const [condition, setCondition] = useState('good');
  const [furnished, setFurnished] = useState('unfurnished');
  const [sqm, setSqm] = useState('');
  const [bathrooms, setBathrooms] = useState('1');
  const [yearBuilt, setYearBuilt] = useState('');
  const [hasParking, setHasParking] = useState(false);
  const [searched, setSearched] = useState(false);

  const avm = useMutation<{ data: AvmResult }, Error>({
    mutationFn: () =>
      api.post('/kiki/avm', {
        postcode: postcode.replace(/\s/g, '').toUpperCase(),
        bedrooms: Number(bedrooms),
        propertyType: type,
        condition,
        furnished,
        sqm: sqm ? Number(sqm) : undefined,
        bathrooms: Number(bathrooms),
        yearBuilt: yearBuilt ? Number(yearBuilt) : undefined,
        hasParking,
      }),
    onSuccess: () => setSearched(true),
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.message || 'Operation failed'),
  });
  const r = (avm.data?.data ?? null) as AvmResult | null;

  return (
    <DashboardShell title="Kiki Rental AVM" subtitle="AI-powered rental valuation with comparable lettings data">
      <div className="page-container section-gap max-w-6xl">

        {/* ─── Search Form ─── */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-blue-500 flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Calculate Rental Value</h3>
              <p className="text-xs text-slate-500">Using comparable lettings data and hedonic regression</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <label className="label">Postcode</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pl-9 font-mono uppercase tracking-widest"
                  placeholder="e.g. SW1A 1AA"
                  value={postcode}
                  onChange={e => setPostcode(e.target.value.toUpperCase())}
                  maxLength={8}
                />
              </div>
              <InlineHint text="UK postcodes only. African & UAE markets: Q3 2025." type="info" />
            </div>
            <div>
              <label className="label">Bedrooms</label>
              <select className="input" value={bedrooms} onChange={e => setBedrooms(e.target.value)}>
                <option value="0">Studio</option>
                {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n} bed</option>)}
              </select>
            </div>
            <div>
              <label className="label">Property Type</label>
              <select className="input" value={type} onChange={e => setType(e.target.value)}>
                <option value="flat">Flat / Apartment</option>
                <option value="terraced">Terraced House</option>
                <option value="semi">Semi-Detached</option>
                <option value="detached">Detached</option>
                <option value="hmo">HMO</option>
                <option value="studio">Studio</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button
                variant="primary"
                className="w-full"
                onClick={() => avm.mutate()}
                loading={avm.isPending}
                disabled={postcode.replace(/\s/g,'').length < 5}
              >
                Get Valuation
              </Button>
            </div>
          </div>

          {/* Advanced fields */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 pt-4 border-t border-slate-100">
            <div>
              <label className="label">Condition</label>
              <select className="input" value={condition} onChange={e => setCondition(e.target.value)}>
                <option value="excellent">Excellent / New</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="poor">Poor / Needs work</option>
              </select>
            </div>
            <div>
              <label className="label">Furnished</label>
              <select className="input" value={furnished} onChange={e => setFurnished(e.target.value)}>
                <option value="furnished">Furnished</option>
                <option value="part_furnished">Part-furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
            <div>
              <label className="label">Bathrooms</label>
              <select className="input" value={bathrooms} onChange={e => setBathrooms(e.target.value)}>
                {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Floor area (m²)</label>
              <input type="number" className="input" value={sqm} onChange={e => setSqm(e.target.value)} placeholder="e.g. 75" min={10} max={1000} />
            </div>
          </div>
        </div>

        {/* ─── Results ─── */}
        {!searched && !avm.isPending && (
          <EmptyState
            icon={<Sparkles className="w-6 h-6" />}
            title="Enter property details to get started"
            description="Kiki will analyse comparable lettings and return an instant rental valuation with confidence score"
          />
        )}

        {avm.isPending && (
          <div className="card p-10 flex flex-col items-center justify-center gap-4">
            <Zap className="w-10 h-10 text-teal-400 animate-pulse" />
            <p className="font-semibold text-slate-700">Kiki is analysing local market data…</p>
          </div>
        )}

        {r && (
          <div className="space-y-6">
            {/* Main valuation card */}
            <div className="card p-6 bg-gradient-to-br from-slate-900 to-slate-800 text-white">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="text-white/60 text-xs font-medium uppercase tracking-wider">Estimated Monthly Rent</p>
                  <p className="text-3xl sm:text-4xl font-bold mt-1">
                    {formatCurrency(r.estimatedRent ?? 0, userCurrency)}<span className="text-lg text-white/50 ml-1">pcm</span>
                  </p>
                  <p className="text-white/50 text-sm mt-1">
                    Range: {formatCurrency(r.lowEnd ?? 0, userCurrency)} – {formatCurrency(r.highEnd ?? 0, userCurrency)} pcm
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      {r.marketTrend && (
                        <Badge color={r.marketTrend === 'rising' ? 'green' : r.marketTrend === 'falling' ? 'red' : 'amber'}>
                          {r.marketTrend === 'rising' ? '↗ ' : r.marketTrend === 'falling' ? '↘ ' : '→ '}
                          {r.marketTrend} market
                        </Badge>
                      )}
                      <Badge color={r.confidence >= 80 ? 'green' : r.confidence >= 60 ? 'amber' : 'red'}>
                        {r.confidence}% confidence
                      </Badge>
                    </div>
                  </div>
                  <p className="text-white/50 text-xs mt-2">{r.comparablesCount} comparables analysed</p>
                </div>
              </div>

              {/* Confidence bar */}
              <div className="mt-4">
                <ProgressBar value={r.confidence} color="teal" />
              </div>
            </div>

            {/* Market Rental Trend */}
            {r.marketTrend && (
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-slate-900">Rental Market Trend — {postcode}</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Average Rent</p>
                    <p className="text-lg font-bold text-slate-900">{formatCurrency(r.estimatedRent ?? 0, userCurrency)}/mo</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Trend</p>
                    <div className="flex items-center gap-1">
                      {r.marketTrend === 'rising' ? <ArrowUpRight className="w-4 h-4 text-green-600" /> :
                       r.marketTrend === 'falling' ? <ArrowDownRight className="w-4 h-4 text-red-600" /> :
                       <Minus className="w-4 h-4 text-slate-400" />}
                      <p className={`text-lg font-bold ${r.marketTrend === 'rising' ? 'text-green-600' : r.marketTrend === 'falling' ? 'text-red-600' : 'text-slate-900'}`}>
                        {r.trendPct ? `${r.trendPct > 0 ? '+' : ''}${r.trendPct}%` : 'Stable'}
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Data Window</p>
                    <p className="text-lg font-bold text-slate-900">{r.dataWindowDays} days</p>
                  </div>
                </div>
                <div className="mt-3">
                  <Badge color={r.marketTrend === 'rising' ? 'green' : r.marketTrend === 'falling' ? 'red' : 'blue'}>
                    {r.marketTrend === 'rising' ? '↑ Rising rents' : r.marketTrend === 'falling' ? '↓ Falling rents' : '→ Stable rents'}
                  </Badge>
                </div>
              </div>
            )}

            {/* Comparable Lettings */}
            {(r.comparables?.length ?? 0) > 0 && (
              <div className="card p-5">
                <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                  Comparable Lettings Nearby
                  <FieldHelp text="Recent lettings within 0.5 miles that Kiki used to build the estimate." />
                </h3>
                <div className="space-y-3">
                  {r.comparables!.slice(0, 8).map((c: any, i: number) => (
                    <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{c.address || `${c.bedrooms || 0} bed ${c.type ?? 'property'}`}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><BedDouble className="w-3 h-3" /> {c.bedrooms} bed</span>
                          <span>{c.type}</span>
                          {c.distance && <span>{c.distance} mi</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-4">
                        <p className="text-sm font-bold text-slate-900">{formatCurrency(c.rent ?? 0, userCurrency)}</p>
                        <p className="text-xs text-slate-400">pcm</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searched && (r.comparables?.length ?? 0) === 0 && (
              <EmptyState icon={<Home className="w-6 h-6" />} title="No comparables found"
                description="Try a different postcode or property type" />
            )}

            {/* AI Reasoning */}
            {r.reasoning && (
              <div className="card p-5 border border-blue-100 bg-blue-50/40">
                <div className="flex items-start gap-3">
                  <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-700 leading-relaxed">{r.reasoning}</p>
                </div>
              </div>
            )}

            {/* Model Metrics (enterprise) */}
            {(r as any).modelMetrics && (r as any).modelMetrics.r2 > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Model Metrics</h3>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.r2}</p>
                    <p className="text-[10px] text-slate-500 font-semibold">R² Score</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.residualSE}</p>
                    <p className="text-[10px] text-slate-500 font-semibold">Residual SE</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50">
                    <p className="text-lg font-black font-mono text-slate-900">{(r as any).modelMetrics.featureCount}</p>
                    <p className="text-[10px] text-slate-500 font-semibold">Features</p>
                  </div>
                </div>
              </div>
            )}

            {/* AVM Methodology */}
            <div className="card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="w-4 h-4 text-slate-400" />
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">How This Valuation Was Calculated</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Comparable Lettings Analysis',
                    body: 'Identifies recent lettings within 0.5 miles matching property type, bedroom count, and condition.',
                  },
                  {
                    step: '02',
                    title: 'Hedonic Regression Model',
                    body: 'A multi-factor model that adjusts for property features, location quality, and local supply/demand dynamics.',
                  },
                  {
                    step: '03',
                    title: 'Market Adjustment Factors',
                    body: 'Accounts for seasonal patterns, rent trends, and current market conditions using live index data.',
                  },
                  {
                    step: '04',
                    title: 'Confidence Scoring',
                    body: 'Based on R² fit, sample size, and spatial proximity of comparables. Below 60%: treat with caution.',
                  },
                ].map(({ step, title, body }) => (
                  <div key={step} className="flex gap-3">
                    <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-slate-400">{step}</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-800 mb-1">{title}</p>
                      <p className="text-xs text-slate-500 leading-relaxed">{body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* RICS Disclaimer */}
            <div className="card p-4 bg-slate-50 border border-slate-200">
              <p className="text-[11px] leading-relaxed text-slate-500">
                <span className="font-semibold text-slate-600">Important:</span> This Automated Valuation Model (AVM) provides an indicative rental estimate based on comparable letting data and hedonic regression analysis. It is <span className="font-semibold">not a formal RICS Red Book valuation</span> and should not be relied upon as the sole basis for rental pricing decisions. Estimates may be affected by data limitations, property condition changes, and local market fluctuations. For high-value decisions, a professional valuation surveyor&apos;s opinion is recommended. NextRoof Ltd is not responsible for any losses arising from reliance on this estimate.
              </p>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
