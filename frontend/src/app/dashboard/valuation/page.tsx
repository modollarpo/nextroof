'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  TrendingUp, MapPin, Home, BedDouble,
  ArrowUpRight, ArrowDownRight, Minus,
  BarChart3, Info,
} from 'lucide-react';
import { DashboardShell } from '@/components/layout/Sidebar';
import { Badge, Button, EmptyState, Spinner } from '@/components/ui/index';
import { ProgressBar } from '@/components/ui/atoms';
import { calculateAVM, getComparables, getMarketTrend } from '@/lib/api/index';
import { toast } from 'react-hot-toast';
import { formatCurrency, getUserCurrency } from '@/lib/currency';
import { useAuthStore } from '@/stores/auth.store';

export default function ValuationPage() {
  const user = useAuthStore(s => s.user);
  const userCurrency = getUserCurrency(user?.regionCode, user?.preferences);
  const [postcode, setPostcode] = useState('');
  const [propertyType, setPropertyType] = useState('flat');
  const [bedrooms, setBedrooms] = useState(2);
  const [sqft, setSqft] = useState('');
  const [searched, setSearched] = useState(false);

  const valuation = useMutation({
    mutationFn: () => calculateAVM({
      postcode,
      propertyType,
      bedrooms,
      squareFootage: sqft ? parseInt(sqft) : undefined,
    }),
    onSuccess: () => setSearched(true),
    onError: () => toast.error('Valuation failed'),
  });

  const { data: comparables } = useQuery({
    queryKey: ['comparables', postcode],
    queryFn: () => getComparables({ postcode, propertyType, bedrooms }),
    enabled: searched && !!postcode,
  });

  const { data: trend } = useQuery({
    queryKey: ['market-trend', postcode],
    queryFn: () => getMarketTrend(postcode),
    enabled: searched && !!postcode,
  });

  const data = valuation.data;

  return (
    <DashboardShell title="Property Valuation" subtitle="AI-powered valuation with comparable sales data">
      <div className="page-container section-gap">

        {/* Search form */}
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 to-blue-500 flex items-center justify-center">
              <TrendingUp className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Calculate Property Value</h3>
              <p className="text-xs text-slate-500">Using HM Land Registry data and comparable sales</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-2">
              <label className="label">Postcode</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="input pl-9"
                  placeholder="e.g. SW1A 1AA"
                  value={postcode}
                  onChange={e => setPostcode(e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div>
              <label className="label">Property Type</label>
              <select className="input" value={propertyType} onChange={e => setPropertyType(e.target.value)}>
                <option value="flat">Flat</option>
                <option value="terraced">Terraced</option>
                <option value="semi-detached">Semi-Detached</option>
                <option value="detached">Detached</option>
                <option value="bungalow">Bungalow</option>
              </select>
            </div>
            <div>
              <label className="label">Bedrooms</label>
              <select className="input" value={bedrooms} onChange={e => setBedrooms(parseInt(e.target.value))}>
                {[1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <Button
                variant="primary"
                className="w-full"
                onClick={() => valuation.mutate()}
                loading={valuation.isPending}
                disabled={!postcode}
              >
                Value
              </Button>
            </div>
          </div>
        </div>

        {/* Valuation result */}
        {data && (
          <div className="space-y-6">
            {/* Main valuation card */}
            <div className="card p-6 bg-gradient-to-br from-slate-900 to-slate-800 text-white">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <p className="text-white/60 text-xs font-medium uppercase tracking-wider">Estimated Value</p>
<p className="text-3xl sm:text-4xl font-bold mt-1">{formatCurrency(data.estimatedValue ?? 0, userCurrency)}</p>
                   <p className="text-white/50 text-sm mt-1">
                     Range: {formatCurrency(data.lowEstimate ?? 0, userCurrency)} – {formatCurrency(data.highEstimate ?? 0, userCurrency)}
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      {data.marketTrend && (
                        <Badge color={data.marketTrend === 'rising' ? 'green' : data.marketTrend === 'falling' ? 'red' : 'amber'}>
                          {data.marketTrend === 'rising' ? '↗ ' : data.marketTrend === 'falling' ? '↘ ' : '→ '}
                          {data.marketTrend} market
                        </Badge>
                      )}
                      <Badge color={data.confidence >= 80 ? 'green' : data.confidence >= 50 ? 'amber' : 'red'}>
                        {data.confidence}% confidence
                      </Badge>
                    </div>
                    {data.leaseAdjusted && (
                      <Badge color="amber">
                        Leasehold ({data.remainingLeaseYears} yrs remaining)
                      </Badge>
                    )}
                  </div>
                  <p className="text-white/50 text-xs mt-2">{data.dataPoints} comparables used</p>
                    {data.pricePerSqft && (
                      <p className="text-white/50 text-xs">{formatCurrency(data.pricePerSqft, userCurrency)}/sq ft</p>
                    )}
                    {data.leaseAdjustmentPct !== undefined && data.leaseAdjustmentPct !== 0 && (
                      <p className="text-amber-500/80 text-xs mt-1">Lease value impact: {(data.leaseAdjustmentPct * 100).toFixed(1)}%</p>
                    )}
                </div>
              </div>

              {/* Confidence bar */}
              <div className="mt-4">
                <ProgressBar value={data.confidence} color="teal" />
              </div>
            </div>

            {/* Market trend */}
            {trend && (
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-slate-900">Market Trend — {postcode}</h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Average Price</p>
                    <p className="text-lg font-bold text-slate-900">{formatCurrency(trend.averagePrice ?? 0, userCurrency)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Monthly Change</p>
                    <div className="flex items-center gap-1">
                      {trend.monthlyChange > 0 ? <ArrowUpRight className="w-4 h-4 text-green-600" /> :
                       trend.monthlyChange < 0 ? <ArrowDownRight className="w-4 h-4 text-red-600" /> :
                       <Minus className="w-4 h-4 text-slate-400" />}
                      <p className={`text-lg font-bold ${trend.monthlyChange > 0 ? 'text-green-600' : trend.monthlyChange < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                        {trend.monthlyChange > 0 ? '+' : ''}{trend.monthlyChange}%
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Annual Change</p>
                    <div className="flex items-center gap-1">
                      {trend.annualChange > 0 ? <ArrowUpRight className="w-4 h-4 text-green-600" /> :
                       trend.annualChange < 0 ? <ArrowDownRight className="w-4 h-4 text-red-600" /> :
                       <Minus className="w-4 h-4 text-slate-400" />}
                      <p className={`text-lg font-bold ${trend.annualChange > 0 ? 'text-green-600' : trend.annualChange < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                        {trend.annualChange > 0 ? '+' : ''}{trend.annualChange}%
                      </p>
                    </div>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Transactions (12mo)</p>
                    <p className="text-lg font-bold text-slate-900">{trend.transactionsLast12Months}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <Badge color={trend.trend === 'rising' ? 'green' : trend.trend === 'falling' ? 'red' : 'blue'}>
                    {trend.trend === 'rising' ? '↑ Rising' : trend.trend === 'falling' ? '↓ Falling' : '→ Stable'}
                  </Badge>
                </div>
              </div>
            )}

            {/* Comparable sales */}
            {comparables && comparables.length > 0 && (
              <div className="card p-5">
                <h3 className="font-bold text-slate-900 mb-4">Recent Sales Nearby</h3>
                <div className="space-y-3">
                  {comparables.slice(0, 10).map((comp: any, i: number) => (
                    <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{comp.address || 'Address not available'}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><BedDouble className="w-3 h-3" /> {comp.bedrooms} bed</span>
                          <span>{comp.propertyType}</span>
                          <span>{comp.date}</span>
                          {comp.distance && <span>{comp.distance.toFixed(1)} mi</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-4">
<p className="text-sm font-bold text-slate-900">{formatCurrency(comp.price ?? 0, userCurrency)}</p>
                         {comp.pricePerSqft && (
                           <p className="text-xs text-slate-400">{formatCurrency(comp.pricePerSqft, userCurrency)}/sqft</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searched && comparables?.length === 0 && (
              <EmptyState icon={<Home className="w-6 h-6" />} title="No comparables found"
                description="Try a different postcode or property type" />
            )}

            {/* AI Reasoning */}
            {data.reasoning && (
              <div className="card p-5 border border-blue-100 bg-blue-50/40">
                <div className="flex items-start gap-3">
                  <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-700 leading-relaxed">{data.reasoning}</p>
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
                    title: 'Price Paid Comparables',
                    body: 'Sourced from HM Land Registry Price Paid data. Filtered to matching type and bedrooms within the same postcode district.',
                  },
                  {
                    step: '02',
                    title: 'HPI Forward-Compounding',
                    body: "Older comparable sales are uplifted to today's market value using monthly ONS House Price Index data for the local district.",
                  },
                  {
                    step: '03',
                    title: 'IQR Outlier Removal',
                    body: 'Distressed or unrepresentative sales are removed using an interquartile range filter before averaging.',
                  },
                  {
                    step: '04',
                    title: 'Leasehold Adjustment',
                    body: 'Leasehold properties receive a RICS-informed decay discount based on remaining lease years (≥125 yrs = 0%, <40 yrs = up to −95%).',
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
              <p className="text-[10px] text-slate-400 mt-4 border-t border-slate-100 pt-3">
                Kiki AVM is an indicative estimate only. It is not a formal RICS valuation and should not be used as the sole basis for financial decisions.
              </p>
            </div>
          </div>
        )}

        {!searched && (
          <EmptyState icon={<TrendingUp className="w-6 h-6" />} title="Enter a postcode to get started"
            description="We'll find comparable sales and calculate an estimated property value using HM Land Registry data" />
        )}
      </div>
    </DashboardShell>
  );
}
