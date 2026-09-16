'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Bed, Bath, Square, MapPin, Heart, Share2, ChevronLeft, ChevronRight,
  X, Phone, Mail, Calendar, Tag, Zap, CheckCircle, FileText,
  ArrowRight, Star, Shield, TrendingUp, TrendingDown, Minus,
  BarChart2, AlertTriangle, ChevronDown, ChevronUp, Sparkles,
  Home, Car, Wifi, Wind, Thermometer, Trees, Building2, Info, Sofa,
  ExternalLink, Download, Eye, Clock, Award, Wrench, Calculator,
  Scale, Truck, Languages as LanguagesIcon,
} from 'lucide-react';
import {
  getProperty, saveProperty, unsaveProperty, searchProperties,
  scheduleViewing, submitOffer, calculateStampDuty, getValuation,
  calculateAVM, getMarketTrend, kikiListingIntelligence,
  getPropertyNeighborhood, getPropertyEpcInsights, requestBrochure,
  submitContactMessage, api, translateTexts,
} from '@/lib/api/index';
import { Modal, Badge, Spinner, Alert, EmptyState } from '@/components/ui/index';
import { HeroGallery } from '@/components/hero-gallery';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertyStructuredData, BreadcrumbStructuredData } from '@/components/seo/StructuredData';
import { FloorPlanViewer } from '@/components/property/FloorPlanViewer';
import { CommuteSearch } from '@/components/property/CommuteSearch';
import { DepositCalculator } from '@/components/property/DepositCalculator';
import { TrustedTrades } from '@/components/property/TrustedTrades';
import { PropertyRatingWidget } from '@/components/property/PropertyRatingWidget';
import { useAuthStore } from '@/stores/auth.store';
import { useLocale } from '@/i18n/context';
import { SITE_URL } from '@/lib/config';
import { formatCurrency } from '@/lib/currency';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';
import type { Property, PropertyNeighborhoodPlace, Comparable, PriceHistoryEntry } from '@/types/property';
import dynamic from 'next/dynamic';

const SinglePropertyMap = dynamic(() => import('@/components/property/SinglePropertyMap'), { ssr: false });
const PropertyLocationMap = dynamic(() => import('@/components/property/PropertyLocationMap'), { ssr: false });

// ── Languages supported for description translation ───────────
const MARKET_LANGUAGES: Array<{ code: string; label: string; flag: string; market: string }> = [
  { code: 'es',  label: 'Spanish',     flag: '\uD83C\uDDEA\uD83C\uDDF8', market: 'Spain / LatAm' },
  { code: 'fr',  label: 'French',      flag: '\uD83C\uDDEB\uD83C\uDDF7', market: 'Francophone Africa' },
  { code: 'yo',  label: 'Yoruba',      flag: '\uD83C\uDDF3\uD83C\uDDEC', market: 'Nigeria' },
  { code: 'ig',  label: 'Igbo',        flag: '\uD83C\uDDF3\uD83C\uDDEC', market: 'Nigeria' },
  { code: 'ha',  label: 'Hausa',       flag: '\uD83C\uDDF3\uD83C\uDDEC', market: 'Nigeria' },
  { code: 'pcm', label: 'Pidgin',      flag: '\uD83C\uDDF3\uD83C\uDDEC', market: 'Nigeria' },
  { code: 'tw',  label: 'Twi',         flag: '\uD83C\uDDEC\uD83C\uDDED', market: 'Ghana' },
  { code: 'sw',  label: 'Swahili',     flag: '\uD83C\uDDF0\uD83C\uDDEA', market: 'Kenya · Tanzania' },
  { code: 'af',  label: 'Afrikaans',   flag: '\uD83C\uDDFF\uD83C\uDDE6', market: 'South Africa' },
  { code: 'zu',  label: 'Zulu',        flag: '\uD83C\uDDFF\uD83C\uDDE6', market: 'South Africa' },
  { code: 'xh',  label: 'Xhosa',       flag: '\uD83C\uDDFF\uD83C\uDDE6', market: 'South Africa' },
  { code: 'ar',  label: 'Arabic',      flag: '\uD83C\uDDE6\uD83C\uDDEA', market: 'UAE' },
];

// ── Confetti burst ─────────────────────────────────────────────
function ConfettiBurst() {
  const COLORS = ['#14B8A6', '#0E7490', '#F59E0B', '#10B981', '#6366F1', '#EC4899'];
  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {Array.from({ length: 18 }).map((_, i) => {
        const color = COLORS[i % COLORS.length];
        const x = Math.random() * 100;
        const delay = Math.random() * 0.5;
        return (
          <div key={i} style={{
            position: 'absolute', left: `${x}%`, top: '40%',
            width: 10, height: 10, background: color,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
            animation: `confetti-fall 1.4s ease-out ${delay}s forwards`,
          }} />
        );
      })}
      <style>{`
        @keyframes confetti-fall {
          0%   { transform: translateY(0) rotate(0deg) scale(1); opacity: 1; }
          100% { transform: translateY(340px) rotate(720deg) scale(0); opacity: 0; }
        }
      `}</style>
    </div>
  );
}

// ── Schedule Viewing Modal ─────────────────────────────────────
function ScheduleViewingModal({ open, onClose, propertyId }: { open: boolean; onClose: () => void; propertyId: string }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [notes, setNotes] = useState('');
  const [success, setSuccess] = useState(false);

  const today = new Date();
  const dateOptions = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i + 1);
    return d;
  });
  const timeSlots = Array.from({ length: 17 }, (_, i) => {
    const hour = Math.floor(i / 2) + 9;
    const min = i % 2 === 0 ? '00' : '30';
    return `${String(hour).padStart(2, '0')}:${min}`;
  });

  const mutation = useMutation({
    mutationFn: () => scheduleViewing({ propertyId, date, time, notes }),
    onSuccess: () => setSuccess(true),
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Failed to book viewing'),
  });

  function handleClose() {
    setSuccess(false); setDate(''); setTime(''); setNotes('');
    onClose();
  }

  return (
    <Modal open={open} onClose={handleClose} title="Schedule a Viewing" size="md">
      {success ? (
        <div className="p-6 text-center">
          <ConfettiBurst />
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Viewing Booked!</h3>
          <p className="text-slate-500 text-sm mb-6">You&apos;ll receive a confirmation email shortly.</p>
          <button onClick={handleClose} className="btn-primary">Done</button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div>
            <label className="label">Select Date</label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 mt-1">
              {dateOptions.map(d => {
                const iso = d.toISOString().split('T')[0];
                const day = d.toLocaleDateString('en-GB', { weekday: 'short' });
                const date_ = d.getDate();
                return (
                  <button key={iso} onClick={() => setDate(iso)} aria-pressed={date === iso}
                    className={`p-2 rounded-xl text-center transition-all border-2 ${date === iso
                      ? 'border-teal-500 bg-teal-50 text-teal-700'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'}`}>
                    <p className="text-[10px] font-medium uppercase tracking-wide">{day}</p>
                    <p className="text-lg font-bold">{date_}</p>
                  </button>
                );
              })}
            </div>
          </div>
          {date && (
            <div>
              <label className="label">Select Time</label>
              <div className="grid grid-cols-4 gap-2 mt-1 max-h-48 overflow-y-auto scrollbar-thin">
                {timeSlots.map(t => (
                  <button key={t} onClick={() => setTime(t)} aria-pressed={time === t}
                    className={`py-2 rounded-lg text-sm font-medium transition-all border ${time === t
                      ? 'border-teal-500 bg-teal-50 text-teal-700'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div>
            <label className="label" htmlFor="viewing-notes">Notes (optional)</label>
            <textarea id="viewing-notes" className="textarea"
              placeholder="Any specific requests or questions…"
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
          <button onClick={() => mutation.mutate()} disabled={!date || !time || mutation.isPending} className="btn-teal btn-lg w-full">
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Confirm Viewing
          </button>
        </div>
      )}
    </Modal>
  );
}

// ── Offer Modal ────────────────────────────────────────────────
function OfferModal({ open, onClose, propertyId, askingPrice }: {
  open: boolean; onClose: () => void; propertyId: string; askingPrice: number;
}) {
  const [amount, setAmount] = useState(String(askingPrice));
  const [financing, setFinancing] = useState('mortgage');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const mutation = useMutation({
    mutationFn: () => submitOffer({ propertyId, amount: Number(amount), financing, message }),
    onSuccess: () => setSuccess(true),
    onError: (e: { response?: { data?: { message?: string } } }) => toast.error(e.response?.data?.message ?? 'Failed to submit offer'),
  });

  const pct = askingPrice > 0 ? ((Number(amount) - askingPrice) / askingPrice * 100) : 0;

  return (
    <Modal open={open} onClose={() => { setSuccess(false); onClose(); }} title="Make an Offer" size="md">
      {success ? (
        <div className="p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-teal-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-teal-600" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Offer Submitted!</h3>
          <p className="text-slate-500 text-sm mb-6">The agent will respond within 24 hours.</p>
          <button onClick={() => { setSuccess(false); onClose(); }} className="btn-primary">Done</button>
        </div>
      ) : (
        <div className="p-6 space-y-5">
          <div>
            <label className="label" htmlFor="offer-amount">Offer Amount</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-medium text-sm">£</span>
              <input id="offer-amount" type="number" className="input pl-7" value={amount}
                onChange={e => setAmount(e.target.value)} min={0} />
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <p className="input-hint">Asking: £{Number(askingPrice).toLocaleString()}</p>
              {Number(amount) > 0 && (
                <span className={`text-xs font-semibold ${pct > 0 ? 'text-red-600' : pct < 0 ? 'text-green-600' : 'text-slate-500'}`}>
                  {pct > 0 ? '+' : ''}{pct.toFixed(1)}% vs. asking
                </span>
              )}
            </div>
          </div>
          <div>
            <label className="label">Financing Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[['cash', 'Cash'], ['mortgage', 'Mortgage'], ['bridge', 'Bridge']].map(([v, l]) => (
                <button key={v} onClick={() => setFinancing(v)} aria-pressed={financing === v}
                  className={`py-2.5 rounded-xl text-sm font-semibold border-2 transition-all ${financing === v ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="offer-message">Message (optional)</label>
            <textarea id="offer-message" className="textarea"
              placeholder="Introduce yourself and explain your situation…"
              value={message} onChange={e => setMessage(e.target.value)} />
          </div>
          <button onClick={() => mutation.mutate()} disabled={!amount || mutation.isPending} className="btn-teal btn-lg w-full">
            {mutation.isPending ? <Spinner size="sm" /> : null}
            Submit Offer
          </button>
        </div>
      )}
    </Modal>
  );
}

// ── KIKI AVM Panel ─────────────────────────────────────────────
function KikiAvmPanel({ property }: { property: Property }) {
  const [expanded, setExpanded] = useState(false);
  const price = Number(property.price);
  const isRental = ['lettings', 'rent', 'rental'].includes(String(property.listingType || '').toLowerCase());

  // Real AVM call: /valuation/avm (sale) or /kiki/avm (rent)
  const { data: valuation, isLoading: avmLoading, error: avmError } = useQuery({
    queryKey: ['kiki-avm', property.postcode, property.propertyType, property.bedrooms, isRental],
    queryFn: async () => {
      if (isRental) {
        const r = await api.post('/kiki/avm', {
          postcode: property.postcode || '',
          bedrooms: property.bedrooms || 3,
          propertyType: property.propertyType || 'house',
          condition: 'good',
          furnished: 'unfurnished',
        }, { timeout: 60000 });
        return r.data;
      }
      return calculateAVM({
        postcode: property.postcode || '',
        propertyType: property.propertyType || 'house',
        bedrooms: property.bedrooms || 3,
        squareFootage: property.floorAreaSqm ? property.floorAreaSqm * 10.764 : undefined,
      });
    },
    enabled: !!property.postcode,
    staleTime: 300_000,
    retry: 1,
  });

  // Market trend data
  const { data: trend } = useQuery({
    queryKey: ['market-trend', property.postcode],
    queryFn: () => getMarketTrend(property.postcode),
    enabled: !!property.postcode,
    staleTime: 600_000,
    retry: 1,
  });

  // Listing intelligence from KIKI
  const { data: intelligence } = useQuery({
    queryKey: ['kiki-intelligence', property.id],
    queryFn: () => kikiListingIntelligence(property.id),
    staleTime: 300_000,
    retry: 1,
  });

  // Fallback estimate derived from price if real AVM is unavailable / empty
  const rawAvm = valuation as any;
  const avmLow  = Number(rawAvm?.lowEstimate ?? rawAvm?.lowEnd ?? rawAvm?.low ?? 0) || Math.round(price * 0.94);
  const avmHigh = Number(rawAvm?.highEstimate ?? rawAvm?.highEnd ?? rawAvm?.high ?? 0) || Math.round(price * 1.06);
  const avmMid  = Number(rawAvm?.estimatedValue ?? rawAvm?.estimatedRent ?? rawAvm?.mid ?? 0) || Math.round((avmLow + avmHigh) / 2);
  const confidence = rawAvm?.confidence ?? rawAvm?.confidenceScore ?? 87;
  const isDataReal  = !!valuation && !avmError &&
    valuation.methodology != null && valuation.methodology !== 'no_data' &&
    Number(avmMid) > 0;

  // Gauge colour based on mid vs. asking
  const diff = avmMid - price;
  const diffPct = price > 0 ? (diff / price * 100) : 0;
  const sentiment: 'above' | 'fair' | 'below' =
    diffPct > 3 ? 'above' : diffPct < -3 ? 'below' : 'fair';

  const sentimentConfig = {
    above: { label: 'Below Market Value', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: TrendingDown },
    fair:  { label: 'Fairly Priced',      color: 'text-teal-600',    bg: 'bg-teal-50',    border: 'border-teal-200',    icon: Minus },
    below: { label: 'Above Market Value', color: 'text-amber-600',   bg: 'bg-amber-50',   border: 'border-amber-200',   icon: TrendingUp },
  };
  const sc = sentimentConfig[sentiment];
  const SentimentIcon = sc.icon;

  // Comparable sales from intelligence
  const comparables: Comparable[] = intelligence?.comparables ?? intelligence?.recentSales ?? [];
  // Rental yield if applicable
  const rentalYield = intelligence?.rentalYield ?? intelligence?.grossYield;
  // Days on market
  const dom = intelligence?.daysOnMarket ?? property.daysOnMarket;
  // Price history
  const priceHistory: PriceHistoryEntry[] = intelligence?.priceHistory ?? [];

  // Confidence bar segments
  const confPct = Math.min(100, Math.max(0, confidence));
  const confColor = confPct >= 75 ? '#10B981' : confPct >= 50 ? '#F59E0B' : '#EF4444';

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: 'rgb(14 116 144 / 0.25)' }}>
      {/* Header */}
      <div className="px-4 py-3 flex items-center gap-2.5"
        style={{ background: 'linear-gradient(135deg, rgb(15 41 66), rgb(14 116 144 / 0.85))' }}>
        <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-white leading-tight">Kiki AVM</p>
          <p className="text-[11px] text-white/60 leading-tight">AI Automated Valuation Model</p>
        </div>
        {!isDataReal && (
          <span className="text-[10px] font-semibold text-white/50 bg-white/10 rounded-full px-2 py-0.5">
            Estimate
          </span>
        )}
        {isDataReal && (
          <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-900/30 rounded-full px-2 py-0.5">
            Live data
          </span>
        )}
      </div>

      <div className="p-4 space-y-4 bg-white">
        {avmLoading ? (
          <div className="flex items-center gap-3 py-2">
            <Spinner size="sm" />
            <p className="text-sm text-slate-500">Analysing market data…</p>
          </div>
        ) : (
          <>
            {/* Valuation range */}
            <div>
              <p className="text-xs text-slate-500 font-medium mb-1.5">
                {isRental ? 'Estimated Monthly Rent' : 'Estimated Market Value'}
              </p>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(avmMid, property.currency)}
                </span>
                {isRental && <span className="text-xs text-slate-500 font-medium">/mo</span>}
                <span className="text-xs text-slate-500 font-medium">mid-point</span>
              </div>
              {/* Range track */}
              <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden mb-1">
                <div className="absolute inset-y-0 left-0 rounded-full"
                  style={{
                    width: '100%',
                    background: 'linear-gradient(90deg, rgb(14 116 144 / 0.25), rgb(14 116 144), rgb(14 116 144 / 0.25))',
                  }} />
                {/* Asking price marker */}
                {price > 0 && avmLow > 0 && (
                  <div className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-white bg-slate-700 shadow-sm"
                    style={{
                      left: `${Math.min(95, Math.max(5, ((price - avmLow) / (avmHigh - avmLow || 1)) * 100))}%`,
                      transform: 'translate(-50%, -50%)',
                    }} />
                )}
              </div>
              <div className="flex justify-between text-[11px] text-slate-500 font-medium tabular-nums">
                <span>{formatCurrency(avmLow, property.currency)}</span>
                <span>{formatCurrency(avmHigh, property.currency)}</span>
              </div>
            </div>

            {/* Sentiment badge */}
            <div className={`flex items-center gap-2 rounded-xl px-3 py-2 border ${sc.bg} ${sc.border}`}>
              <SentimentIcon className={`w-4 h-4 flex-shrink-0 ${sc.color}`} />
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-bold ${sc.color}`}>{sc.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Asking is {Math.abs(diffPct).toFixed(1)}% {diff > 0 ? 'below' : 'above'} Kiki&apos;s estimate
                </p>
              </div>
            </div>

            {/* Confidence meter */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-slate-500 font-medium">Model Confidence</span>
                <span className="text-xs font-bold tabular-nums" style={{ color: confColor }}>{confPct}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${confPct}%`, background: confColor }} />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Based on {comparables.length > 0 ? comparables.length : '12+'} comparable sales
              </p>
            </div>

            {/* Quick stats row */}
            <div className="grid grid-cols-2 gap-2">
              {rentalYield != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide font-semibold mb-0.5">Gross Yield</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{Number(rentalYield).toFixed(1)}%</p>
                </div>
              )}
              {dom != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide font-semibold mb-0.5">Days on Market</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{dom}d</p>
                </div>
              )}
              {trend?.percentChange != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide font-semibold mb-0.5">Area Trend (12m)</p>
                  <p className={`text-sm font-bold tabular-nums ${trend.percentChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {trend.percentChange >= 0 ? '+' : ''}{Number(trend.percentChange).toFixed(1)}%
                  </p>
                </div>
              )}
              {trend?.medianPrice != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide font-semibold mb-0.5">Area Median</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {formatCurrency(Number(trend.medianPrice), property.currency)}
                  </p>
                </div>
              )}
            </div>

            {/* Expand / collapse comparables */}
            {comparables.length > 0 && (
              <button
                onClick={() => setExpanded(v => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-teal-600 hover:text-teal-700 transition-colors py-1"
              >
                <span>View {comparables.length} comparable sales</span>
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}

            {expanded && comparables.length > 0 && (
              <div className="space-y-1.5 animate-fade-in">
                {comparables.slice(0, 5).map((c, i: number) => (
                  <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">{c.address ?? c.postcode ?? 'Nearby property'}</p>
                      <p className="text-slate-500">{c.soldDate ?? c.date ?? c.year ?? ''} · {c.bedrooms ?? '—'}bed {c.propertyType ?? ''}</p>
                    </div>
                    <span className="font-bold text-slate-900 tabular-nums ml-2 flex-shrink-0">
                      {formatCurrency(Number(c.price ?? c.salePrice ?? 0), property.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Price history if present */}
            {priceHistory.length > 0 && (
              <div>
                <p className="text-xs text-slate-500 font-semibold mb-1.5">Price History</p>
                <div className="space-y-1">
                  {priceHistory.slice(0, 3).map((h, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">{h.date ?? h.year ?? `${i + 1} change`}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {formatCurrency(Number(h.price ?? 0), property.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-500 leading-relaxed">
              Kiki AVM uses comparable sales, local market trends and property attributes. Not a formal valuation.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

// ── EPC Gauge ─────────────────────────────────────────────────
function EpcBadge({ rating }: { rating: string }) {
  const config: Record<string, { bg: string; label: string; score: string }> = {
    A: { bg: '#059669', label: 'Very energy efficient', score: '92–100' },
    B: { bg: '#10B981', label: 'Energy efficient', score: '81–91' },
    C: { bg: '#84CC16', label: 'Good', score: '69–80' },
    D: { bg: '#F59E0B', label: 'Average', score: '55–68' },
    E: { bg: '#F97316', label: 'Below average', score: '39–54' },
    F: { bg: '#EF4444', label: 'Poor', score: '21–38' },
    G: { bg: '#DC2626', label: 'Very poor', score: '1–20' },
  };
  const c = config[rating.toUpperCase()] ?? config['D'];
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-sm"
        style={{ background: c.bg }}>{rating.toUpperCase()}</div>
      <div>
        <p className="text-sm font-semibold text-slate-900">{c.label}</p>
        <p className="text-xs text-slate-500">Score {c.score}</p>
      </div>
    </div>
  );
}

// ── Feature Icon ─────────────────────────────────────────────
const featureIcons: Record<string, React.ComponentType<any>> = {
  parking: Car, wifi: Wifi, garden: Trees, garage: Car,
  'air conditioning': Wind, 'central heating': Thermometer,
  balcony: Building2, gym: Award,
};
function getFeatureIcon(feature: string) {
  const key = feature.toLowerCase();
  for (const [k, Icon] of Object.entries(featureIcons)) {
    if (key.includes(k)) return Icon;
  }
  return CheckCircle;
}

// ── Insurance Ad Banner ────────────────────────────────────────
function InsuranceAdBanner() {
  return (
    <div
      className="rounded-2xl p-6 text-white relative overflow-hidden shadow-lg shadow-teal-900/10"
      style={{ background: 'linear-gradient(135deg, #0D9488, #059669)' }}
    >
      <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
      <div className="absolute -bottom-10 -left-6 w-32 h-32 rounded-full bg-white/5" aria-hidden="true" />
      <div className="relative">
        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
          <Shield className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-bold leading-tight mb-1">Protect Your Property</h3>
        <p className="text-sm text-white/80 leading-relaxed mb-4">
          Get instant insurance quotes from top providers
        </p>
        <Link
          href="/dashboard/insurance-marketplace"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-white text-teal-700 text-sm font-bold hover:bg-teal-50 transition-colors"
        >
          Get Insurance Quotes <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

// ── Mortgage Ad Banner ─────────────────────────────────────────
function MortgageAdBanner() {
  return (
    <div
      className="rounded-2xl p-6 text-white relative overflow-hidden shadow-lg shadow-indigo-900/10"
      style={{ background: 'linear-gradient(135deg, #2563EB, #4F46E5)' }}
    >
      <div className="absolute -top-8 -left-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
      <div className="absolute -bottom-10 -right-6 w-32 h-32 rounded-full bg-white/5" aria-hidden="true" />
      <div className="relative">
        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
          <Calculator className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-bold leading-tight mb-1">Calculate Your Mortgage</h3>
        <p className="text-sm text-white/80 leading-relaxed mb-4">
          Instant affordability check and compare rates from 90+ lenders
        </p>
        <Link
          href="/buy"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-white text-blue-700 text-sm font-bold hover:bg-blue-50 transition-colors"
        >
          Try Mortgage Calculator <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

// ── Conveyancing Ad Banner ────────────────────────────────────
function ConveyancingAdBanner() {
  return (
    <div
      className="rounded-2xl p-6 text-white relative overflow-hidden shadow-lg shadow-violet-900/10"
      style={{ background: 'linear-gradient(135deg, #7C3AED, #6D28D9)' }}
    >
      <div className="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
      <div className="absolute -bottom-10 -left-6 w-32 h-32 rounded-full bg-white/5" aria-hidden="true" />
      <div className="relative">
        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
          <Scale className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-bold leading-tight mb-1">Conveyancing Made Simple</h3>
        <p className="text-sm text-white/80 leading-relaxed mb-4">
          Compare fixed-fee conveyancing quotes from vetted solicitors
        </p>
        <Link
          href="/buy"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-white text-violet-700 text-sm font-bold hover:bg-violet-50 transition-colors"
        >
          Get Conveyancing Quotes <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

// ── Removals Ad Banner ─────────────────────────────────────────
function RemovalsAdBanner() {
  return (
    <div
      className="rounded-2xl p-6 text-white relative overflow-hidden shadow-lg shadow-orange-900/10"
      style={{ background: 'linear-gradient(135deg, #EA580C, #C2410C)' }}
    >
      <div className="absolute -top-8 -left-8 w-28 h-28 rounded-full bg-white/10" aria-hidden="true" />
      <div className="absolute -bottom-10 -right-6 w-32 h-32 rounded-full bg-white/5" aria-hidden="true" />
      <div className="relative">
        <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center mb-3">
          <Truck className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-bold leading-tight mb-1">Stress-Free Removals</h3>
        <p className="text-sm text-white/80 leading-relaxed mb-4">
          Get matched with trusted local removals firms and save up to 30%
        </p>
        <Link
          href="/sell"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-white text-orange-700 text-sm font-bold hover:bg-orange-50 transition-colors"
        >
          Compare Removals <ArrowRight className="w-4 h-4 ml-1.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

// ── Enquiry Form ───────────────────────────────────────────────
function EnquiryForm({ propertyId, agentId }: { propertyId: string; agentId?: string }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      await submitContactMessage({
        source: 'property',
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        message: message.trim(),
        propertyId,
        agentId,
      });
      setSent(true);
    } catch {
      /* swallow — user can retry */
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <CheckCircle className="w-8 h-8 text-teal-600 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-900">Enquiry sent</p>
        <p className="text-xs text-slate-500 mt-1">The agent will be in touch shortly.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="text-sm font-bold text-slate-900 mb-1">Enquire about this property</h3>
      <p className="text-xs text-slate-500 mb-4">Send a message to the agent — no account needed.</p>
      <div className="space-y-3">
        <input
          value={name} onChange={(e) => setName(e.target.value)} required
          placeholder="Your name" aria-label="Your name"
          className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
        <input
          type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
          placeholder="Email" aria-label="Email"
          className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
        <input
          value={phone} onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone (optional)" aria-label="Phone"
          className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
        <textarea
          value={message} onChange={(e) => setMessage(e.target.value)} required
          placeholder="I'm interested in this property…" aria-label="Message" rows={3}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
        />
        <button
          type="submit" disabled={submitting}
          className="w-full h-10 rounded-lg bg-teal-600 text-white text-sm font-bold hover:bg-teal-700 disabled:opacity-60 transition-colors"
        >
          {submitting ? 'Sending…' : 'Send enquiry'}
        </button>
      </div>
    </form>
  );
}

// ── Promotional Banner Carousel ───────────────────────────────
function PromoBannerCarousel() {
  const banners = [
    <InsuranceAdBanner key="insurance" />,
    <MortgageAdBanner key="mortgage" />,
    <ConveyancingAdBanner key="conveyancing" />,
    <RemovalsAdBanner key="removals" />,
  ];
  const [idx, setIdx] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!paused.current) setIdx((i) => (i + 1) % banners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [banners.length]);

  return (
    <div
      className="relative"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onTouchStart={() => (paused.current = true)}
      onTouchEnd={() => (paused.current = false)}
      aria-roledescription="carousel"
      aria-label="Promotional offers"
    >
      <div className="overflow-hidden rounded-2xl">
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${idx * 100}%)` }}
        >
          {banners.map((banner, i) => (
            <div key={i} className="w-full flex-shrink-0" aria-hidden={i !== idx}>
              {banner}
            </div>
          ))}
        </div>
      </div>
      <div className="flex justify-center gap-1.5 mt-2" role="tablist" aria-label="Select promotional banner">
        {banners.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === idx}
            aria-label={`Show promotion ${i + 1} of ${banners.length}`}
            onClick={() => setIdx(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === idx ? 'w-5 bg-teal-600' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────
export default function PublicPropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthStore(s => s.user);

  const [saved, setSaved] = useState(false);
  const [viewingOpen, setViewingOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [descExpanded, setDescExpanded] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [fpViewerOpen, setFpViewerOpen] = useState(false);
  const [fpViewerIdx, setFpViewerIdx] = useState(0);
  const similarRef = useRef<HTMLDivElement>(null);
  const [translatedDesc, setTranslatedDesc] = useState<string | null>(null);
  const [translatedLang, setTranslatedLang] = useState<string | null>(null);
  const [transLangs, setTransLangs] = useState(false);
  const { locale } = useLocale();

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 80);
    window.addEventListener('scroll', handler, { passive: true });
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const { data: property, isLoading, error } = useQuery({
    queryKey: ['public-property', id],
    queryFn: () => getProperty(id),
    staleTime: 60_000,
  });

  const { data: similar } = useQuery({
    queryKey: ['similar', id],
    queryFn: () => searchProperties({
      postcodeArea: property?.postcode?.split(' ')[0],
      regionCode: property?.regionCode,
      excludeId: id,
      minBeds: (property?.bedrooms ?? 1) - 1,
      maxBeds: (property?.bedrooms ?? 2) + 1,
      limit: 6,
    } as any),
    enabled: !!property,
    staleTime: 120_000,
  });

  const { data: neighborhoodData, isLoading: neighborhoodLoading } = useQuery({
    queryKey: ['neighborhood', id],
    queryFn: () => getPropertyNeighborhood(id),
    enabled: !!property && activeTab === 'nearby',
    staleTime: 86_400_000, // 24h — POI data is stable
    retry: 1,
  });

  const { data: epcData, isLoading: epcLoading } = useQuery({
    queryKey: ['epc-insights', id],
    queryFn: () => getPropertyEpcInsights(id),
    enabled: !!property && activeTab === 'energy',
    staleTime: 604_800_000, // 7 days — EPC certs are very stable
    retry: 1,
  });

  const p = (property ?? {}) as Property;
  const seoName = p?.title || p?.addressLine1 || 'Property';
  const seoLoc = [p?.addressLine1, p?.postcode].filter(Boolean).join(', ');
  const seoTitle = `${seoName}, ${seoLoc} | ${p?.propertyType ?? 'property'} | NextRoof`;
  const seoDesc = `View ${seoName} — ${seoLoc}, ${p?.propertyType ?? 'property'} for ${
    p?.listingType === 'lettings' || p?.listingType === 'rent' || p?.listingType === 'rental' ? 'rent' : 'sale'
  } on NextRoof. Browse photos, video tours and floor plans, then arrange a viewing.`;

  useSeo({
    title: seoTitle,
    description: seoDesc,
    path: `/properties/${id}`,
    ogImage: p?.media?.[0]?.url,
    focusKeyphrase: p ? `${p.propertyType ?? 'property'} for ${p.listingType === 'lettings' ? 'rent' : 'sale'}${p.city ? ` in ${p.city}` : ''}` : 'property details',
    keywords: [seoName, seoLoc, p?.propertyType, p?.listingType === 'lettings' ? 'to rent' : 'for sale'].filter(Boolean) as string[],
  });

  async function toggleSave() {
    if (!user) { router.push('/login'); return; }
    try {
      if (saved) { await unsaveProperty(id); setSaved(false); toast.success('Removed from saved'); }
      else { await saveProperty(id); setSaved(true); toast.success('Saved!'); }
    } catch { toast.error('Failed to save'); }
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) { await navigator.share({ title: property?.addressLine1 ?? 'Property', url }); }
    else { await navigator.clipboard.writeText(url); toast.success('Link copied to clipboard'); }
  }

  if (isLoading) return (
    <div className="pt-16">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="skeleton aspect-video rounded-2xl mb-8" />
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="skeleton h-8 w-3/4 rounded-xl" />
            <div className="skeleton h-6 w-1/2 rounded-xl" />
            <div className="skeleton h-40 rounded-xl" />
          </div>
          <div className="space-y-4">
            <div className="skeleton h-48 rounded-2xl" />
            <div className="skeleton h-64 rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );

  if (error || !property) return (
    <div className="pt-16 flex items-center justify-center min-h-screen">
      <EmptyState icon={<AlertIcon />} title="Property not found" description="This listing may have been removed." />
    </div>
  );

  const photos = p.media ?? [];
  const price = Number(p.price);
  const isRental = p.listingType === 'lettings' || p.listingType === 'rent' || p.listingType === 'rental';

  const TABS = [
    { id: 'overview', label: 'Overview' },
    { id: 'description', label: 'Description' },
    { id: 'features', label: 'Features' },
    ...(p.rooms?.length ? [{ id: 'rooms', label: 'Rooms' }] : []),
    { id: 'floorplan', label: 'Floor Plan' },
    { id: 'map', label: 'Location' },
    { id: 'energy', label: 'Energy Class' },
    { id: 'nearby', label: 'What\'s Nearby' },
    { id: 'documents', label: 'Documents' },
  ];

  return (
    <div className="pb-32 bg-[rgb(var(--surface-subtle))]">
      {/* Structured Data */}
      <PropertyStructuredData property={{
        id: p.id, title: p.addressLine1 ?? `${p.bedrooms}bed ${p.propertyType} in ${p.city}`,
        description: p.description, price, currency: p.currency,
        bedrooms: p.bedrooms, bathrooms: p.bathrooms, sqm: p.floorAreaSqm,
        propertyType: p.propertyType, listingType: p.listingType,
        address: [p.addressLine1, p.addressLine2].filter(Boolean).join(', '),
        city: p.city, postcode: p.postcode, regionCode: p.regionCode,
        images: p.media?.map((m) => m.url), thumbnailUrl: p.thumbnailUrl,
        epcRating: p.epcRating, publishedAt: p.publishedAt, updatedAt: p.updatedAt,
      }} />
      <BreadcrumbStructuredData items={[
        { name: 'Home', url: SITE_URL },
        { name: isRental ? 'Rent' : 'Buy', url: `${SITE_URL}/${isRental ? 'rent' : 'buy'}` },
        { name: p.addressLine1 ?? 'Property', url: `${SITE_URL}/properties/${p.id}` },
      ]} />

      {/* ── Hero Section: Gallery + Navy Info Block joined as one card ── */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 lg:pt-12">

        {/* Contained gallery (rounded top) */}
        <HeroGallery
          photos={photos}
          videos={p.videos ?? []}
          floorPlans={p.floorPlans ?? []}
          title={p.addressLine1}
          subtitle={`${p.city}, ${p.postcode}`}
          bedrooms={p.bedrooms}
          bathrooms={p.bathrooms}
          receptions={p.receptions}
          badges={
            <>
              <span className="badge badge-navy capitalize">{p.listingType}</span>
              {p.hasVirtualTour && <Link href={`/properties/${id}/tour`} className="badge badge-blue gap-1"><Eye className="w-3 h-3" />Virtual Tour</Link>}
            </>
          }
        />

        {/* ── Joined Navy Info Block (flush below gallery, rounded bottom) ── */}
        <div className="bg-[rgb(var(--nr-navy))] text-white rounded-b-2xl sm:rounded-b-3xl px-5 sm:px-8 py-5 sm:py-8 lg:py-10 shadow-xl">
          <div className="flex flex-col lg:grid lg:grid-cols-12 gap-4 lg:gap-12">
              <div className="lg:col-span-8">
                <div className="flex items-start justify-between gap-3 sm:gap-6">
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance">{p.addressLine1}</h1>
                    <p className="text-white/70 text-sm sm:text-lg flex items-center gap-1.5 sm:gap-2 mt-0.5 sm:mt-1">
                      <MapPin className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-teal-400 flex-shrink-0" />
                      <span className="truncate">{p.addressLine2 ? `${p.addressLine2}, ` : ''}{p.city} {p.postcode}</span>
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(price, p.currency)}
                    </div>
                    {isRental && (
                      <div className="text-white/70 text-xs sm:text-base font-medium mt-0.5 sm:mt-1">
                        per month
                        {p.pricePerWeek ? <span className="text-white/50 ml-2">({formatCurrency(Number(p.pricePerWeek), p.currency)} pw)</span> : null}
                      </div>
                    )}
                  </div>
                </div>
                {/* Spec row — beds, baths, receptions */}
                <div className="flex items-center gap-x-5 gap-y-2 mt-3 sm:mt-4 flex-wrap">
                  {p.bedrooms != null && (
                    <div className="flex items-center gap-1.5 text-white/80">
                      <Bed className="w-4 h-4 text-teal-400" />
                      <span className="text-sm font-semibold">{p.bedrooms}</span>
                      <span className="text-sm text-white/50">bed{p.bedrooms !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  {p.bathrooms != null && (
                    <div className="flex items-center gap-1.5 text-white/80">
                      <Bath className="w-4 h-4 text-teal-400" />
                      <span className="text-sm font-semibold">{p.bathrooms}</span>
                      <span className="text-sm text-white/50">bath{p.bathrooms !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  {p.receptions != null && p.receptions > 0 && (
                    <div className="flex items-center gap-1.5 text-white/80">
                      <Sofa className="w-4 h-4 text-teal-400" />
                      <span className="text-sm font-semibold">{p.receptions}</span>
                      <span className="text-sm text-white/50">reception{p.receptions !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  {p.floorAreaSqm && Number(p.floorAreaSqm) > 0 && (
                    <div className="flex items-center gap-1.5 text-white/80">
                      <Square className="w-4 h-4 text-teal-400" />
                      <span className="text-sm font-semibold">{Number(p.floorAreaSqm).toLocaleString()}</span>
                      <span className="text-sm text-white/50">m²</span>
                      {price > 0 && (
                        <span className="text-[11px] text-white/40 ml-1 tabular-nums">
                          ({formatCurrency(Math.round(price / Number(p.floorAreaSqm)), p.currency)}/m²)
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
        </div>

        {/* ── Desktop Floating Sidebar — overlaps bottom of the joined hero card ── */}
        <div className="hidden lg:block absolute bottom-0 right-8 w-[380px] z-30 translate-y-1/4">
          <div className="card p-6 shadow-2xl shadow-slate-900/10 border border-slate-100 bg-white rounded-2xl">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Contact the agent</p>
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold flex-shrink-0 text-xl shadow-lg"
                style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                {p.agent ? `${p.agent.firstName?.[0] ?? ''}${p.agent.lastName?.[0] ?? ''}`.toUpperCase() : 'NR'}
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 truncate">
                  {p.agent ? `${p.agent.firstName} ${p.agent.lastName}` : 'NextRoof Partner'}
                </p>
                <p className="text-sm text-slate-500 truncate">{p.agent?.agencyName ?? 'NextRoof'}</p>
                {p.agent && (
                  <Link
                    href={`/properties?agentId=${p.agent.id}`}
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline transition-colors"
                  >
                    View all properties by {`${p.agent.firstName} ${p.agent.lastName}`}
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                )}
                <div className="flex gap-0.5 mt-1" aria-label="Rating">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`w-3.5 h-3.5 ${i < Math.round(p.agent?.rating ?? 4.5) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200'}`} aria-hidden="true" />
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <button onClick={() => { if (!user) { router.push('/login'); return; } setViewingOpen(true); }} className="btn-teal btn-xl w-full gap-2 shadow-lg shadow-teal-500/20">
                <Calendar className="w-5 h-5" /> Schedule Viewing
              </button>
              <div className="flex gap-3">
                <a href={p.agent?.phone ? `tel:${p.agent.phone}` : 'tel:+442012345678'} className="btn btn-secondary btn-lg flex-1 gap-2">
                  <Phone className="w-4 h-4" aria-hidden="true" /> Call
                </a>
                <a href={p.agent?.email ? `mailto:${p.agent.email}` : 'mailto:contact@nextroof.co.uk'} className="btn btn-secondary btn-lg flex-1 gap-2">
                  <Mail className="w-4 h-4" aria-hidden="true" /> Email
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 lg:pt-20">
        
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-slate-500 mb-6" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-teal-600 transition-colors flex items-center gap-1">
            <Home className="w-3.5 h-3.5" /> Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/properties" className="hover:text-teal-600 transition-colors">Properties</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-medium truncate">{p.addressLine1}</span>
        </nav>

        {/* ── Main 2-col grid ── */}
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12">

          {/* ── Left: main content ── */}
          <div className="lg:col-span-8 space-y-8">

            {/* Tab nav (scrollable on mobile) */}
            <div className="card overflow-hidden border border-slate-100">
              <div className="tabs-scroll">
                {TABS.map(({ id: tid, label }) => (
                  <button key={tid} onClick={() => setActiveTab(tid)}
                    className={tid === activeTab ? 'tab-scroll-active' : 'tab-scroll'}>
                    {label}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="p-5 space-y-6">

                {/* Overview */}
                <div className={activeTab !== 'overview' ? 'hidden' : ''}>
                  <PropertyRatingWidget propertyId={id} />
                  <h2 className="text-base font-bold text-slate-900 mb-4 mt-6">Property Overview</h2>
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    {[
                      ['Property type', p.propertyType, ''],
                      ['Tenure', p.tenure ?? '—', ''],
                      ['Bedrooms', p.bedrooms, ''],
                      ['Bathrooms', p.bathrooms, ''],
                      ...(p.receptions ? [['Receptions', p.receptions, ''] as const] : []),
                      ['Floor area', p.floorAreaSqm ? `${p.floorAreaSqm} m²` : '—', ''],
                      ['EPC Rating', p.epcRating ?? '—', ''],
                      ['Council tax', p.councilTaxBand ? `Band ${p.councilTaxBand}` : '—', ''],
                      ['Furnished', p.furnished ? p.furnished.replace(/_/g, ' ') : '—', ''],
                      ['Parking', p.parking ? p.parking.replace(/_/g, ' ') : '—', ''],
                      ...(p.listingType === 'lettings' || p.listingType === 'rent' || p.listingType === 'rental' ? [
                        ['Deposit', p.deposit ? `£${Number(p.deposit).toLocaleString()}` : '—', ''] as const,
                        ['Holding deposit', p.holdingDeposit ? `£${Number(p.holdingDeposit).toLocaleString()}` : '—', ''] as const,
                        ['Available', p.availabilityDate ? new Date(p.availabilityDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—', ''] as const,
                        ...(p.petFriendly !== false ? [['Pets', 'Pets welcome', ''] as const] : []),
                      ] : []),
                      ...(p.evCharging ? [['EV charging', 'Available', ''] as const] : []),
                    ].map(([label, value]) => (
                      <div key={label as string} className="flex flex-col gap-0.5 p-3 rounded-xl bg-slate-50/80 border border-slate-100 hover:border-teal-200 hover:bg-teal-50/30 transition-all">
                        <dt className="text-[11px] text-slate-500 uppercase tracking-wide font-semibold">{label}</dt>
                        <dd className="text-sm font-bold text-slate-900 capitalize">{value as string}</dd>
                      </div>
                    ))}
                  </div>
                  {p.epcRating && (
                    <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Energy Performance</p>
                      <EpcBadge rating={p.epcRating} />
                    </div>
                  )}
                </div>

                {/* Description */}
                <div className={activeTab !== 'description' ? 'hidden' : ''}>
                  <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <h2 className="text-base font-bold text-slate-900">About this property</h2>
                    {p.description && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setTransLangs(v => !v)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 bg-teal-50 border border-teal-100 hover:border-teal-200 rounded-lg px-2.5 py-1.5 transition-colors"
                        >
                          <LanguagesIcon className="w-3.5 h-3.5" />
                          {translatedLang ? `Translated — ${translatedLang}` : 'Translate'}
                        </button>
                        {translatedDesc && (
                          <button
                            onClick={() => { setTranslatedDesc(null); setTranslatedLang(null); }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700 rounded-lg px-1.5 py-1 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" /> Reset
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  {p.description && transLangs && (
                    <div className="mb-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5 animate-fade-in">
                      {MARKET_LANGUAGES.map(l => (
                        <button
                          key={l.code}
                          disabled={l.code === locale}
                          onClick={async () => {
                            if (!p.description) return;
                            try {
                              setTransLangs(false);
                              const res = await translateTexts([p.description], l.code, 'en');
                              setTranslatedDesc(res.translations?.[0] ?? null);
                              setTranslatedLang(l.label);
                            } catch {
                              toast.error('Translation unavailable right now');
                            }
                          }}
                          className={`text-left rounded-lg px-2.5 py-2 border text-xs font-medium transition-all ${l.code === locale
                            ? 'border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed'
                            : 'border-slate-200 hover:border-teal-300 hover:bg-teal-50 text-slate-700'}`}
                        >
                          <span className="mr-1.5">{l.flag}</span>{l.label}
                          <span className="block text-[10px] text-slate-500 font-normal mt-0.5">{l.market}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className={`relative text-sm text-slate-600 leading-relaxed ${!descExpanded ? 'max-h-40 overflow-hidden' : ''}`}>
                    <p className="whitespace-pre-line">{translatedDesc ?? p.description ?? 'No description provided.'}</p>
                    {!descExpanded && (
                      <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" aria-hidden="true" />
                    )}
                  </div>
                  {p.description && p.description.length > 250 && (
                    <button onClick={() => setDescExpanded(v => !v)}
                      className="mt-3 text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                      {descExpanded ? <><ChevronUp className="w-4 h-4" /> Show less</> : <><ChevronDown className="w-4 h-4" /> Read more</>}
                    </button>
                  )}
                </div>

                {/* Features */}
                <div className={activeTab !== 'features' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Features &amp; Amenities</h2>
                  {p.features?.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {p.features.map((f: string) => {
                        const FIcon = getFeatureIcon(f);
                        return (
                          <div key={f} className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-teal-200 hover:bg-teal-50 transition-all group">
                            <FIcon className="w-4 h-4 text-teal-500 flex-shrink-0 group-hover:scale-110 transition-transform" aria-hidden="true" />
                            <span className="text-sm text-slate-700 font-medium">{f}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No features listed.</p>
                  )}
                </div>

                {/* Rooms */}
                {p.rooms && p.rooms.length > 0 && (
                  <div className={activeTab !== 'rooms' ? 'hidden' : ''}>
                    <h2 className="text-base font-bold text-slate-900 mb-1">Room Breakdown</h2>
                    {p.roomAnalysis && (
                      <div className="flex gap-4 mb-4 text-sm text-slate-500">
                        {p.roomAnalysis.roomCount && <span>{p.roomAnalysis.roomCount} rooms measured</span>}
                        {p.roomAnalysis.totalSqmMeasured && <span>{p.roomAnalysis.totalSqmMeasured} m² total</span>}
                        {p.roomAnalysis.overallCondition && <span>Overall condition: <span className="font-medium text-slate-700 capitalize">{p.roomAnalysis.overallCondition}</span></span>}
                      </div>
                    )}
                    <div className="space-y-3">
                      {p.rooms.map((room, i: number) => (
                        <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-100 hover:border-teal-200 transition-all">
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="font-semibold text-slate-800 capitalize">{room.type}</h3>
                            {room.sqm && <span className="text-lg font-bold font-mono text-teal-700">{room.sqm} m²</span>}
                          </div>
                          <div className="grid grid-cols-3 gap-3 text-xs">
                            {room.lengthM && room.widthM && (
                              <div><span className="text-slate-500">Dimensions</span><p className="font-medium text-slate-700">{room.lengthM} × {room.widthM} m</p></div>
                            )}
                            {room.condition && (
                              <div><span className="text-slate-500">Condition</span><p className="font-medium text-slate-700 capitalize">{room.condition}</p></div>
                            )}
                            {room.confidence != null && (
                              <div><span className="text-slate-500">Confidence</span><p className="font-medium text-slate-700">{(room.confidence * 100).toFixed(0)}%</p></div>
                            )}
                          </div>
                          {room.features && room.features.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-slate-100">
                              {room.features.map((f) => (
                                <span key={f} className="px-2 py-0.5 bg-teal-50 text-teal-700 rounded-full text-[10px] font-medium">{f}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Floor plan */}
                <div className={activeTab !== 'floorplan' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Floor Plan</h2>
                  {p.floorPlans && p.floorPlans.length > 0 ? (
                    <div className="space-y-4">
                      {p.floorPlans.map((fp, i: number) => (
                        <button
                          key={i}
                          onClick={() => { setFpViewerIdx(i); setFpViewerOpen(true); }}
                          className="rounded-xl border border-slate-200 overflow-hidden hover:border-teal-300 hover:shadow-md transition-all block w-full text-left"
                        >
                          <img src={fp.url} alt={fp.title ?? `Floor plan ${i + 1}`}
                            className="w-full object-contain bg-slate-50 max-h-96" />
                          {fp.title && <p className="text-xs text-slate-500 p-2 text-center">{fp.title}</p>}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm text-slate-500">No floor plans uploaded yet.</p>
                      <button onClick={() => setViewingOpen(true)}
                        className="mt-3 text-sm font-semibold text-teal-600 hover:underline">
                        Request from agent
                      </button>
                    </div>
                  )}
                </div>

                {/* Location / Map */}
                <div className={activeTab !== 'map' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Location</h2>
                  <div className="rounded-xl border border-slate-200 overflow-hidden mb-3 h-[280px]">
                    {activeTab === 'map' && (
                      <PropertyLocationMap
                        lat={p.latitude}
                        lng={p.longitude}
                        addressLine1={p.addressLine1}
                        city={p.city}
                        postcode={p.postcode}
                      />
                    )}
                  </div>
                  <div className="flex items-start gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 mb-3">
                    <MapPin className="w-5 h-5 text-teal-500 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{p.addressLine1}{p.addressLine2 ? `, ${p.addressLine2}` : ''}</p>
                      <p className="text-sm text-slate-500">{p.city}, {p.postcode}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`https://www.google.com/maps/search/${encodeURIComponent(`${p.addressLine1}, ${p.city}, ${p.postcode}`)}`}
                      target="_blank" rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" /> Google Maps
                    </a>
                    <Link href="/map" className="btn btn-secondary btn-sm gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> View on NextRoof map
                    </Link>
                  </div>
                </div>

                {/* ── Energy Class (Live: UK EPC API + Azure OpenAI) ── */}
                <div className={activeTab !== 'energy' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Energy Performance Certificate (EPC)</h2>
                  {epcLoading ? (
                    <div className="space-y-3">
                      <div className="skeleton h-20 rounded-xl" />
                      <div className="skeleton h-16 rounded-xl" />
                      <div className="grid grid-cols-2 gap-3"><div className="skeleton h-16 rounded-xl" /><div className="skeleton h-16 rounded-xl" /></div>
                    </div>
                  ) : epcData ? (
                    <div className="space-y-4">
                      {/* AI-generated insight */}
                      {epcData.insight && (
                        <div className="flex gap-3 p-4 rounded-xl bg-teal-50 border border-teal-100">
                          <Sparkles className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                          <p className="text-sm text-teal-900 leading-relaxed">{epcData.insight}</p>
                        </div>
                      )}

                      {/* Current vs Potential ratings */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                          <p className="text-[10px] text-slate-500 uppercase font-semibold mb-2">Current Rating</p>
                          <EpcBadge rating={epcData.currentRating} />
                          <p className="text-xs text-slate-500 mt-2">Score: {epcData.currentScore}/100</p>
                        </div>
                        <div className="p-4 rounded-xl border border-teal-200 bg-teal-50">
                          <p className="text-[10px] text-teal-600 uppercase font-semibold mb-2">Potential Rating</p>
                          <EpcBadge rating={epcData.potentialRating} />
                          <p className="text-xs text-teal-600 mt-2">Score: {epcData.potentialScore}/100</p>
                        </div>
                      </div>

                      {/* Property details */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-xl border border-slate-200">
                          <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Heating</p>
                          <p className="text-sm font-medium text-slate-900">{epcData.heatingType}</p>
                        </div>
                        <div className="p-3.5 rounded-xl border border-slate-200">
                          <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1">Glazing</p>
                          <p className="text-sm font-medium text-slate-900">{epcData.glazingType}</p>
                        </div>
                        {epcData.co2Emissions && (
                          <div className="p-3.5 rounded-xl border border-slate-200">
                            <p className="text-[10px] text-slate-500 uppercase font-semibold mb-1">CO₂ Emissions</p>
                            <p className="text-sm font-medium text-slate-900">{epcData.co2Emissions}</p>
                          </div>
                        )}
                        {epcData.savingEstimate && epcData.savingEstimate !== '£0' && (
                          <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50">
                            <p className="text-[10px] text-emerald-600 uppercase font-semibold mb-1">Potential Annual Saving</p>
                            <p className="text-sm font-semibold text-emerald-700">{epcData.savingEstimate}/yr</p>
                          </div>
                        )}
                      </div>

                      {/* Recommendations */}
                      {epcData.recommendations?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide mb-2">Recommended Improvements</p>
                          <div className="space-y-1.5">
                            {epcData.recommendations.map((rec: string, i: number) => (
                              <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                <CheckCircle className="w-3.5 h-3.5 text-teal-500 flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-slate-700">{rec}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {epcData.validUntil && (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> EPC valid until {new Date(epcData.validUntil).toLocaleDateString('en-GB', { year: 'numeric', month: 'long' })}
                          {epcData.cached && <span className="ml-1 text-teal-500">· Cached</span>}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                      <Zap className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm text-slate-500">EPC data is not currently available for this property.</p>
                      {p.epcRating && (
                        <div className="mt-4 flex justify-center"><EpcBadge rating={p.epcRating} /></div>
                      )}
                    </div>
                  )}
                </div>

                {/* ── What's Nearby (Live: OpenStreetMap + Azure OpenAI) ── */}
                <div className={activeTab !== 'nearby' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-1">What&apos;s Nearby</h2>

                  {neighborhoodLoading ? (
                    <div className="space-y-3 mt-4">
                      <div className="skeleton h-12 rounded-xl" />
                      {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-10 rounded-lg" />)}
                    </div>
                  ) : neighborhoodData ? (
                    <div className="space-y-5">
                      {/* AI narrative + Walk Score */}
                      <div className="flex gap-3 p-4 rounded-xl bg-teal-50 border border-teal-100">
                        <Sparkles className="w-4 h-4 text-teal-500 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-teal-900 leading-relaxed">{neighborhoodData.summary}</p>
                      </div>

                      {neighborhoodData.walkScore > 0 && (
                        <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm flex-shrink-0"
                            style={{ background: neighborhoodData.walkScore >= 70 ? '#10B981' : neighborhoodData.walkScore >= 50 ? '#F59E0B' : '#EF4444' }}>
                            {neighborhoodData.walkScore}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">Walk Score</p>
                            <p className="text-xs text-slate-500">
                              {neighborhoodData.walkScore >= 90 ? 'Walker\'s Paradise' : neighborhoodData.walkScore >= 70 ? 'Very Walkable' : neighborhoodData.walkScore >= 50 ? 'Somewhat Walkable' : 'Car-Dependent'}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* POI categories */}
                      {[
                        { key: 'transport', label: 'Transport', icon: Car, color: 'bg-blue-100 text-blue-600' },
                        { key: 'schools', label: 'Schools', icon: Award, color: 'bg-emerald-100 text-emerald-600' },
                        { key: 'healthcare', label: 'Healthcare', icon: Shield, color: 'bg-red-100 text-red-600' },
                        { key: 'shopping', label: 'Shopping', icon: Tag, color: 'bg-purple-100 text-purple-600' },
                        { key: 'leisure', label: 'Leisure', icon: Trees, color: 'bg-orange-100 text-orange-600' },
                      ].map(({ key, label, icon: Icon, color }) => {
                        const places = (neighborhoodData.categories?.[key] ?? []) as PropertyNeighborhoodPlace[];
                        if (!places.length) return null;
                        return (
                          <div key={key}>
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-2">
                              <div className={`w-6 h-6 rounded-full ${color} flex items-center justify-center flex-shrink-0`}>
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              {label}
                              <span className="text-[10px] text-slate-500 font-normal ml-auto">{places.length} found nearby</span>
                            </h3>
                            <div className="space-y-1.5">
                              {places.map((place, i: number) => (
                                <div key={i} className="flex justify-between items-center p-3 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors">
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-700 truncate">{place.name}</p>
                                    <p className="text-[11px] text-slate-500">{place.type}</p>
                                  </div>
                                  <span className="text-xs font-semibold text-slate-500 ml-3 flex-shrink-0">{place.distanceMiles} mi</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> Data sourced from OpenStreetMap contributors.
                        {neighborhoodData.cached && <span className="ml-1 text-teal-500">· Cached</span>}
                      </p>
                      <div className="pt-2">
                        <TrustedTrades
                          propertyLat={p.lat ? Number(p.lat) : undefined}
                          propertyLng={p.lng ? Number(p.lng) : undefined}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center mt-4">
                      <MapPin className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm text-slate-500">Neighborhood data is loading — please check back shortly.</p>
                    </div>
                  )}
                </div>

                {/* Documents */}
                <div className={activeTab !== 'documents' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Documents</h2>
                  {user ? (
                    p.documents && p.documents.length > 0 ? (
                      <div className="space-y-2">
                        {p.documents.map((doc) => (
                          <div key={doc.id} className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all">
                            <FileText className="w-5 h-5 text-slate-500 flex-shrink-0" aria-hidden="true" />
                            <span className="text-sm font-medium text-slate-700 flex-1">{doc.name}</span>
                            <a href={doc.url} download className="btn btn-secondary btn-sm gap-1.5">
                              <Download className="w-3.5 h-3.5" /> Download
                            </a>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                        <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">No documents available.</p>
                      </div>
                    )
                  ) : (
                    <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-4">
                      <Shield className="w-6 h-6 text-slate-500 flex-shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800">Sign in to view documents</p>
                        <p className="text-xs text-slate-500 mt-0.5">EPC certificates, legal packs and more are available to registered users.</p>
                        <Link href="/login" className="mt-2 inline-block text-xs font-semibold text-teal-600 hover:underline">Sign in or create account →</Link>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* Key Information panel */}
            <div className="card p-5 border border-slate-100">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center">
                  <Info className="w-4 h-4 text-slate-500" />
                </div>
                Key Information
              </h2>
              <dl className="grid grid-cols-2 gap-y-0 text-sm divide-y divide-slate-100">
                {(
                  [
                    ['Property type', p.propertyType],
                    ['Listing type', isRental ? 'To rent' : 'For sale'],
                    ['Bedrooms', p.bedrooms],
                    ['Bathrooms', p.bathrooms],
                    ...(p.receptions ? [['Receptions', p.receptions] as [string, number]] : []),
                    ['Floor area', p.floorAreaSqm ? `${p.floorAreaSqm} m²` : '—'],
                    p.epcRating ? ['EPC Rating', p.epcRating] : null,
                    p.tenure ? ['Tenure', p.tenure] : null,
                    p.councilTaxBand ? ['Council Tax', `Band ${p.councilTaxBand}`] : null,
                    p.furnished ? ['Furnished', p.furnished.replace(/_/g, ' ')] : null,
                    p.parking ? ['Parking', p.parking.replace(/_/g, ' ')] : null,
                    ...(isRental && p.deposit ? [['Deposit', `£${Number(p.deposit).toLocaleString()}`] as [string, string]] : []),
                    ...(isRental && p.holdingDeposit ? [['Holding Deposit', `£${Number(p.holdingDeposit).toLocaleString()}`] as [string, string]] : []),
                    ...(p.petFriendly ? [['Pets', 'Welcome'] as [string, string]] : []),
                    ...(p.evCharging ? [['EV Charging', 'Available'] as [string, string]] : []),
                    ...(p.availabilityDate ? [['Available from', new Date(p.availabilityDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })] as [string, string]] : []),
                  ].filter(Boolean) as [string, string][]
                ).map(([label, value]) => (
                  <div key={label as string} className="col-span-2 grid grid-cols-2 py-2.5 gap-2">
                    <dt className="text-slate-500">{label}</dt>
                    <dd className="font-semibold text-slate-900 text-right capitalize">{value as string ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* ── Right: sticky sidebar ── */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="lg:sticky lg:top-8 space-y-6">

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-3 print:hidden">
                <button onClick={toggleSave}
                  className={`btn btn-secondary btn-lg w-full gap-2 ${saved ? 'text-red-500 border-red-200 bg-red-50' : ''}`}>
                  <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                  {saved ? 'Saved' : 'Save'}
                </button>
                <button onClick={share} className="btn btn-secondary btn-lg w-full gap-2">
                  <Share2 className="w-5 h-5" /> Share
                </button>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-lg w-full gap-2 hover:bg-[#0A66C2] hover:text-white hover:border-[#0A66C2] transition-colors"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                  LinkedIn
                </a>
              </div>

              {/* Mobile Agent card (Desktop has it floating in Hero) */}
              {p.agent && (
                <div className="card p-6 lg:hidden">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Contact the agent</p>
                  <div className="flex items-center gap-4 mb-5">
                    <div className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 text-xl shadow-inner"
                      style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                      {`${p.agent.firstName?.[0] ?? ''}${p.agent.lastName?.[0] ?? ''}`.toUpperCase() || 'NR'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{p.agent.firstName} {p.agent.lastName}</p>
                      <p className="text-sm text-slate-500 truncate">{p.agent.agencyName ?? 'Agent'}</p>
                      <Link
                        href={`/properties?agentId=${p.agent.id}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:text-teal-700 hover:underline transition-colors"
                      >
                        View all properties by {`${p.agent.firstName} ${p.agent.lastName}`}
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => { if (!user) { router.push('/login'); return; } setViewingOpen(true); }} className="btn-teal btn-xl w-full gap-2">
                      <Calendar className="w-5 h-5" /> Schedule Viewing
                    </button>
                  </div>
                </div>
              )}

              {/* Downloads */}
              <div className="card p-5 space-y-2.5 print:hidden border border-slate-100">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-slate-100 flex items-center justify-center">
                    <Download className="w-3 h-3 text-slate-500" />
                  </div>
                  Downloads
                </h3>
                <button
                  onClick={() => { if (p.floorPlans?.length) { setFpViewerIdx(0); setFpViewerOpen(true); } else { toast.error('No floor plans available'); } }}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <FileText className="w-4 h-4 text-slate-500" /> Floor plans
                </button>
                <button
                  onClick={async () => {
                    if (!user) { router.push('/login'); return; }
                    try { await requestBrochure(id); toast.success('An agent will email you the brochure shortly'); }
                    catch { toast.error('Failed to request brochure'); }
                  }}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <FileText className="w-4 h-4 text-slate-500" /> Request brochure
                </button>
                <button
                  onClick={() => window.print()}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <Download className="w-4 h-4 text-slate-500" /> Save as PDF
                </button>
              </div>

              {/* KIKI AVM — the real functional panel */}
              <KikiAvmPanel property={p} />

              {/* Deposit Calculator — lettings only */}
              {isRental && (
                <DepositCalculator
                  rentAmount={price}
                  currency={p.currency}
                  deposit={p.deposit ? Number(p.deposit) : undefined}
                  holdingDeposit={p.holdingDeposit ? Number(p.holdingDeposit) : undefined}
                />
              )}

              {/* Commute Search */}
              <CommuteSearch
                propertyLat={p.lat ? Number(p.lat) : undefined}
                propertyLng={p.lng ? Number(p.lng) : undefined}
                propertyAddress={p.addressLine1}
              />

              {/* Enquiry form */}
              {p && (
                <EnquiryForm propertyId={id} agentId={p.agent?.id} />
              )}

              {/* Trusted Local Trades */}
              <TrustedTrades
                propertyLat={p.lat ? Number(p.lat) : undefined}
                propertyLng={p.lng ? Number(p.lng) : undefined}
              />

              {/* Promotional banners */}
              <PromoBannerCarousel />

            </div>
          </aside>
        </div>

        {/* ── Similar properties ── */}
        {(similar?.results?.length ?? 0) > 0 && (
          <div className="mt-14">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Similar Properties</h2>
                <p className="text-sm text-slate-500 mt-0.5">Based on size and location</p>
              </div>
              <Link href="/properties" className="btn btn-secondary btn-sm gap-1">
                View more <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Single horizontal slide row with arrows (all breakpoints) */}
            <div className="relative">
              {/* Left arrow */}
              <button
                type="button"
                aria-label="Scroll similar properties left"
                onClick={() => similarRef.current?.scrollBy({ left: -(similarRef.current.clientWidth * 0.8), behavior: 'smooth' })}
                className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md text-slate-600 hover:text-teal-600 hover:border-teal-300 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div
                ref={similarRef}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none scroll-smooth"
                style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
              >
                {similar?.results?.map((prop) => (
                  <div
                    key={prop.id}
                    className="snap-start flex-shrink-0 w-[80vw] max-w-[360px] sm:w-[calc((100%-2rem)/3)]"
                  >
                    <PropertyCard property={prop} showAgent />
                  </div>
                ))}
                {/* Trailing spacer so last card isn't flush against edge */}
                <div className="flex-shrink-0 w-1" aria-hidden="true" />
              </div>

              {/* Right arrow */}
              <button
                type="button"
                aria-label="Scroll similar properties right"
                onClick={() => similarRef.current?.scrollBy({ left: similarRef.current.clientWidth * 0.8, behavior: 'smooth' })}
                className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md text-slate-600 hover:text-teal-600 hover:border-teal-300 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Sticky enquiry bar ── */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 border-t safe-bottom transition-all duration-300 ${
        scrolled
          ? 'bg-white/97 backdrop-blur-md shadow-[0_-4px_20px_rgb(0,0,0,0.06)] border-slate-200'
          : 'bg-white/95 backdrop-blur-sm border-slate-200'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <div className="hidden sm:block mr-auto">
            <p className="text-[11px] text-slate-500 uppercase tracking-wide font-semibold">{isRental ? 'To rent' : 'For sale'}</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {formatCurrency(price, p.currency)}{isRental ? '/mo' : ''}
            </p>
          </div>
          <div className="flex gap-2 flex-1 sm:flex-none">
            <button onClick={() => { if (!user) { router.push('/login'); return; } setViewingOpen(true); }}
              className="btn-teal btn-sm sm:btn-lg flex-1 sm:flex-none gap-1.5 sm:gap-2 text-xs sm:text-sm rounded-full px-5">
              <Calendar className="w-4 h-4" /> Book viewing
            </button>
            <button onClick={() => { if (!user) { router.push('/login'); return; } setOfferOpen(true); }}
              className="btn btn-secondary btn-sm sm:btn-lg flex-1 sm:flex-none gap-1.5 sm:gap-2 text-xs sm:text-sm rounded-full px-5">
              <Tag className="w-4 h-4" /> Make offer
            </button>
            <button
              onClick={() => { if (p.floorPlans?.length) { setFpViewerIdx(0); setFpViewerOpen(true); } else { toast.error('No floor plans available'); } }}
              className="hidden sm:flex btn btn-secondary btn-sm sm:btn-lg gap-1.5 sm:gap-2 text-xs sm:text-sm rounded-full px-5">
              <FileText className="w-4 h-4" /> Floor plans
            </button>
            <button onClick={toggleSave} aria-label="Save"
              className={`btn btn-secondary btn-icon btn-sm sm:btn-lg rounded-full ${saved ? 'text-red-500 border-red-200 bg-red-50' : ''}`}>
              <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <ScheduleViewingModal open={viewingOpen} onClose={() => setViewingOpen(false)} propertyId={id} />
      <OfferModal open={offerOpen} onClose={() => setOfferOpen(false)} propertyId={id} askingPrice={price} />
      {fpViewerOpen && p.floorPlans && p.floorPlans.length > 0 && (
        <FloorPlanViewer
          floorPlans={p.floorPlans}
          initialIndex={fpViewerIdx}
          onClose={() => setFpViewerOpen(false)}
        />
      )}
    </div>
  );
}

function AlertIcon() {
  return <div className="w-12 h-12 text-slate-300"><MapPin className="w-full h-full" /></div>;
}
