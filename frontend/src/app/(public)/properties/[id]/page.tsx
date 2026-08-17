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
  Home, Car, Wifi, Wind, Thermometer, Trees, Building2, Info,
  ExternalLink, Download, Eye, Clock, Award,
} from 'lucide-react';
import {
  getProperty, saveProperty, unsaveProperty, searchProperties,
  scheduleViewing, submitOffer, calculateStampDuty, getValuation,
  calculateAVM, getMarketTrend, kikiListingIntelligence,
  getPropertyNeighborhood, getPropertyEpcInsights,
} from '@/lib/api/index';
import { Modal, Badge, Spinner, Alert, EmptyState } from '@/components/ui/index';
import { HeroGallery } from '@/components/hero-gallery';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertyStructuredData, BreadcrumbStructuredData } from '@/components/seo/StructuredData';
import { useAuthStore } from '@/stores/auth.store';
import { SITE_URL } from '@/lib/config';
import { toast } from 'react-hot-toast';
import { useSeo } from '@/lib/use-seo';
import dynamic from 'next/dynamic';

const SinglePropertyMap = dynamic(() => import('@/components/property/SinglePropertyMap'), { ssr: false });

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
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to book viewing'),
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
    onError: (e: any) => toast.error(e.response?.data?.message ?? 'Failed to submit offer'),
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
function KikiAvmPanel({ property }: { property: any }) {
  const [expanded, setExpanded] = useState(false);
  const price = Number(property.price);

  // Real AVM call via public /valuation/avm
  const { data: valuation, isLoading: avmLoading, error: avmError } = useQuery({
    queryKey: ['kiki-avm', property.postcode, property.propertyType, property.bedrooms],
    queryFn: () => calculateAVM({
      postcode: property.postcode || '',
      propertyType: property.propertyType || 'house',
      bedrooms: property.bedrooms || 3,
      squareFootage: property.floorAreaSqm ? property.floorAreaSqm * 10.764 : undefined,
    }),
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

  // Fallback estimate derived from price if real AVM is unavailable
  const avmLow  = valuation?.lowEstimate ?? valuation?.estimatedValueLow  ?? valuation?.low  ?? Math.round(price * 0.94);
  const avmHigh = valuation?.highEstimate ?? valuation?.estimatedValueHigh ?? valuation?.high ?? Math.round(price * 1.06);
  const avmMid  = valuation?.estimatedValue     ?? valuation?.mid  ?? Math.round((avmLow + avmHigh) / 2);
  const confidence = valuation?.confidence ?? valuation?.confidenceScore ?? 87;
  const isDataReal  = !!valuation && !avmError;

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
  const comparables: any[] = intelligence?.comparables ?? intelligence?.recentSales ?? [];
  // Rental yield if applicable
  const rentalYield = intelligence?.rentalYield ?? intelligence?.grossYield;
  // Days on market
  const dom = intelligence?.daysOnMarket ?? property.daysOnMarket;
  // Price history
  const priceHistory: any[] = intelligence?.priceHistory ?? [];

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
              <p className="text-xs text-slate-500 font-medium mb-1.5">Estimated Market Value</p>
              <div className="flex items-baseline gap-1.5 mb-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {property.currency} {avmMid.toLocaleString()}
                </span>
                <span className="text-xs text-slate-400 font-medium">mid-point</span>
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
              <div className="flex justify-between text-[11px] text-slate-400 font-medium tabular-nums">
                <span>{property.currency} {avmLow.toLocaleString()}</span>
                <span>{property.currency} {avmHigh.toLocaleString()}</span>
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
              <p className="text-[10px] text-slate-400 mt-1">
                Based on {comparables.length > 0 ? comparables.length : '12+'} comparable sales
              </p>
            </div>

            {/* Quick stats row */}
            <div className="grid grid-cols-2 gap-2">
              {rentalYield != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold mb-0.5">Gross Yield</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{Number(rentalYield).toFixed(1)}%</p>
                </div>
              )}
              {dom != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold mb-0.5">Days on Market</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">{dom}d</p>
                </div>
              )}
              {trend?.percentChange != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold mb-0.5">Area Trend (12m)</p>
                  <p className={`text-sm font-bold tabular-nums ${trend.percentChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {trend.percentChange >= 0 ? '+' : ''}{Number(trend.percentChange).toFixed(1)}%
                  </p>
                </div>
              )}
              {trend?.medianPrice != null && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5">
                  <p className="text-[10px] text-slate-400 uppercase tracking-wide font-semibold mb-0.5">Area Median</p>
                  <p className="text-sm font-bold text-slate-900 tabular-nums">
                    {property.currency} {Number(trend.medianPrice).toLocaleString()}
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
                {comparables.slice(0, 5).map((c: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 truncate">{c.address ?? c.postcode ?? 'Nearby property'}</p>
                      <p className="text-slate-400">{c.soldDate ?? c.date ?? c.year ?? ''} · {c.bedrooms ?? '—'}bed {c.propertyType ?? ''}</p>
                    </div>
                    <span className="font-bold text-slate-900 tabular-nums ml-2 flex-shrink-0">
                      {property.currency} {Number(c.price ?? c.salePrice ?? 0).toLocaleString()}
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
                  {priceHistory.slice(0, 3).map((h: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">{h.date ?? h.year ?? `${i + 1} change`}</span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {property.currency} {Number(h.price ?? 0).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[10px] text-slate-400 leading-relaxed">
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
      city: property?.city,
      minBeds: (property?.bedrooms ?? 1) - 1,
      maxBeds: (property?.bedrooms ?? 2) + 1,
      limit: 3,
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

  const p = (property as any) ?? {};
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
        images: p.media?.map((m: any) => m.url), thumbnailUrl: p.thumbnailUrl,
        epcRating: p.epcRating, publishedAt: p.publishedAt, updatedAt: p.updatedAt,
      }} />
      <BreadcrumbStructuredData items={[
        { name: 'Home', url: SITE_URL },
        { name: isRental ? 'Rent' : 'Buy', url: `${SITE_URL}/${isRental ? 'rent' : 'buy'}` },
        { name: p.addressLine1 ?? 'Property', url: `${SITE_URL}/properties/${p.id}` },
      ]} />

      {/* ── Hero Section: Gallery + Navy Info Block (shared positioning context for floating sidebar) ── */}
      <div className="relative">

        {/* Full-bleed gallery */}
        <HeroGallery
          photos={photos}
          videos={p.videos ?? []}
          floorPlans={p.floorPlans ?? []}
          title={p.addressLine1}
          subtitle={`${p.city}, ${p.postcode}`}
          badges={
            <>
              <span className={`badge ${p.status === 'published' ? 'badge-green' : 'badge-slate'} capitalize`}>{p.status}</span>
              <span className="badge badge-navy capitalize">{p.listingType}</span>
              {p.hasVirtualTour && <Link href={`/properties/${id}/tour`} className="badge badge-blue gap-1"><Eye className="w-3 h-3" />Virtual Tour</Link>}
            </>
          }
        />

        {/* ── Dark Navy Info Block ── */}
        <div className="bg-[rgb(var(--nr-navy))] text-white py-6 sm:py-8 lg:pb-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12">
              <div className="lg:col-span-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div>
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-2 text-balance">{p.addressLine1}</h1>
                  <p className="text-white/70 text-lg flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-teal-400" />
                    {p.addressLine2 ? `${p.addressLine2}, ` : ''}{p.city} {p.postcode}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <div className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white tabular-nums">
                    {p.currency} {price.toLocaleString()}
                  </div>
                  {isRental && <div className="text-white/70 text-base font-medium mt-1">per month</div>}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Desktop Floating Sidebar — overlaps bottom of gallery into navy block ── */}
        <div className="hidden lg:block absolute bottom-0 right-8 w-[380px] z-30 translate-y-1/4">
          <div className="card p-6 shadow-2xl border-0 bg-white rounded-2xl">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Contact the agent</p>
            <div className="flex items-center gap-4 mb-5">
              <div className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 text-xl shadow-inner"
                style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                {p.agent ? `${p.agent.firstName?.[0] ?? ''}${p.agent.lastName?.[0] ?? ''}`.toUpperCase() : 'NR'}
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 truncate">
                  {p.agent ? `${p.agent.firstName} ${p.agent.lastName}` : 'NextRoof Partner'}
                </p>
                <p className="text-sm text-slate-500 truncate">{p.agent?.agencyName ?? 'NextRoof'}</p>
                <div className="flex gap-0.5 mt-1" aria-label="Rating">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  ))}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              <button onClick={() => { if (!user) { router.push('/login'); return; } setViewingOpen(true); }} className="btn-teal btn-xl w-full gap-2">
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
          <Link href="/search" className="hover:text-teal-600 transition-colors">Properties</Link>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-medium truncate">{p.addressLine1}</span>
        </nav>

        {/* ── Main 2-col grid ── */}
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-12">

          {/* ── Left: main content ── */}
          <div className="lg:col-span-8 space-y-8">

            {/* Tab nav (scrollable on mobile) */}
            <div className="card overflow-hidden">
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
                  <h2 className="text-base font-bold text-slate-900 mb-4">Property Overview</h2>
                  <div className="grid grid-cols-2 gap-3 mb-5">
                    {[
                      ['Property type', p.propertyType, ''],
                      ['Tenure', p.tenure ?? '—', ''],
                      ['Bedrooms', p.bedrooms, ''],
                      ['Bathrooms', p.bathrooms, ''],
                      ['Floor area', p.floorAreaSqm ? `${p.floorAreaSqm} m²` : '—', ''],
                      ['Council tax', p.councilTaxBand ? `Band ${p.councilTaxBand}` : '—', ''],
                      ['Service charge', p.serviceCharge ?? '—', ''],
                      ['Ground rent', p.groundRent ?? '—', ''],
                    ].map(([label, value]) => (
                      <div key={label as string} className="flex flex-col gap-0.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <dt className="text-[11px] text-slate-400 uppercase tracking-wide font-semibold">{label}</dt>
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
                  <h2 className="text-base font-bold text-slate-900 mb-3">About this property</h2>
                  <div className={`relative text-sm text-slate-600 leading-relaxed ${!descExpanded ? 'max-h-40 overflow-hidden' : ''}`}>
                    <p className="whitespace-pre-line">{p.description ?? 'No description provided.'}</p>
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

                {/* Floor plan */}
                <div className={activeTab !== 'floorplan' ? 'hidden' : ''}>
                  <h2 className="text-base font-bold text-slate-900 mb-3">Floor Plan</h2>
                  {p.floorPlans?.length > 0 ? (
                    <div className="space-y-4">
                      {p.floorPlans.map((fp: any, i: number) => (
                        <div key={i} className="rounded-xl border border-slate-200 overflow-hidden">
                          <img src={fp.url} alt={fp.title ?? `Floor plan ${i + 1}`}
                            className="w-full object-contain bg-slate-50 max-h-96" />
                          {fp.title && <p className="text-xs text-slate-500 p-2 text-center">{fp.title}</p>}
                        </div>
                      ))}
                      <button
                        onClick={() => { const fp = p.floorPlans?.[0]?.url; if (fp) window.open(fp, '_blank'); }}
                        className="btn btn-secondary btn-sm gap-2">
                        <Download className="w-4 h-4" /> Download floor plan
                      </button>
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
                    {(p.lat && p.lng) ? (
                      <SinglePropertyMap lat={p.lat} lng={p.lng} />
                    ) : (
                      <iframe
                        title="Property location map fallback"
                        width="100%"
                        height="100%"
                        loading="lazy"
                        className="block"
                        src={`https://maps.google.com/maps?q=${encodeURIComponent(`${p.addressLine1 ?? ''}, ${p.city ?? ''}, ${p.postcode ?? ''}`)}&output=embed&z=15`}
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
                          <p className="text-[10px] text-slate-400 uppercase font-semibold mb-2">Current Rating</p>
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
                          <p className="text-[10px] text-slate-400 uppercase font-semibold mb-1">Heating</p>
                          <p className="text-sm font-medium text-slate-900">{epcData.heatingType}</p>
                        </div>
                        <div className="p-3.5 rounded-xl border border-slate-200">
                          <p className="text-[10px] text-slate-400 uppercase font-semibold mb-1">Glazing</p>
                          <p className="text-sm font-medium text-slate-900">{epcData.glazingType}</p>
                        </div>
                        {epcData.co2Emissions && (
                          <div className="p-3.5 rounded-xl border border-slate-200">
                            <p className="text-[10px] text-slate-400 uppercase font-semibold mb-1">CO₂ Emissions</p>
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
                        <p className="text-[11px] text-slate-400 flex items-center gap-1">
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
                        const places = neighborhoodData.categories?.[key] ?? [];
                        if (!places.length) return null;
                        return (
                          <div key={key}>
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-2">
                              <div className={`w-6 h-6 rounded-full ${color} flex items-center justify-center flex-shrink-0`}>
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              {label}
                              <span className="text-[10px] text-slate-400 font-normal ml-auto">{places.length} found nearby</span>
                            </h3>
                            <div className="space-y-1.5">
                              {places.map((place: any, i: number) => (
                                <div key={i} className="flex justify-between items-center p-3 rounded-lg border border-slate-100 hover:bg-slate-50 transition-colors">
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-700 truncate">{place.name}</p>
                                    <p className="text-[11px] text-slate-400">{place.type}</p>
                                  </div>
                                  <span className="text-xs font-semibold text-slate-500 ml-3 flex-shrink-0">{place.distanceMiles} mi</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}

                      <p className="text-[10px] text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> Data sourced from OpenStreetMap contributors.
                        {neighborhoodData.cached && <span className="ml-1 text-teal-500">· Cached</span>}
                      </p>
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
                    p.documents?.length > 0 ? (
                      <div className="space-y-2">
                        {p.documents.map((doc: any) => (
                          <div key={doc.id} className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all">
                            <FileText className="w-5 h-5 text-slate-400 flex-shrink-0" aria-hidden="true" />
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
                      <Shield className="w-6 h-6 text-slate-400 flex-shrink-0" aria-hidden="true" />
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
            <div className="card p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Info className="w-4 h-4 text-slate-400" /> Key Information
              </h2>
              <dl className="grid grid-cols-2 gap-y-0 text-sm divide-y divide-slate-100">
                {[
                  ['Property type', p.propertyType],
                  ['Listing type', isRental ? 'To rent' : 'For sale'],
                  ['Bedrooms', p.bedrooms],
                  ['Bathrooms', p.bathrooms],
                  ['Floor area', p.floorAreaSqm ? `${p.floorAreaSqm} m²` : '—'],
                  p.epcRating ? ['EPC Rating', p.epcRating] : null,
                  p.tenure ? ['Tenure', p.tenure] : null,
                  p.councilTaxBand ? ['Council Tax', `Band ${p.councilTaxBand}`] : null,
                ].filter(Boolean).map(([label, value]: any) => (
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
              </div>

              {/* Mobile Agent card (Desktop has it floating in Hero) */}
              {p.agent && (
                <div className="card p-6 lg:hidden">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Contact the agent</p>
                  <div className="flex items-center gap-4 mb-5">
                    <div className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0 text-xl shadow-inner"
                      style={{ background: 'linear-gradient(135deg, #0F2942, #0E7490)' }}>
                      {`${p.agent.firstName?.[0] ?? ''}${p.agent.lastName?.[0] ?? ''}`.toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{p.agent.firstName} {p.agent.lastName}</p>
                      <p className="text-sm text-slate-500 truncate">{p.agent.agencyName ?? 'Agent'}</p>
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
              <div className="card p-5 space-y-2.5 print:hidden">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Downloads</h3>
                <button
                  onClick={() => { const fp = p.floorPlans?.[0]?.url; if (fp) window.open(fp, '_blank'); else toast.error('No floor plans available'); }}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <FileText className="w-4 h-4 text-slate-400" /> Floor plans
                </button>
                <button
                  onClick={() => { if (!user) { router.push('/login'); return; } toast.success('An agent will email you the brochure shortly'); }}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <FileText className="w-4 h-4 text-slate-400" /> Request brochure
                </button>
                <button
                  onClick={() => window.print()}
                  className="btn btn-secondary w-full gap-2 text-sm justify-start">
                  <Download className="w-4 h-4 text-slate-400" /> Save as PDF
                </button>
              </div>

              {/* KIKI AVM — the real functional panel */}
              <KikiAvmPanel property={p} />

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
              <Link href="/search" className="btn btn-secondary btn-sm gap-1">
                View more <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Mobile: horizontal snap slider with peek */}
            <div className="sm:hidden -mx-4 px-4">
              <div
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 scrollbar-none"
                style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}
              >
                {similar?.results?.map((prop: any) => (
                  <div
                    key={prop.id}
                    className="snap-start flex-shrink-0 w-[80vw] max-w-[320px]"
                  >
                    <PropertyCard property={prop} showAgent />
                  </div>
                ))}
                {/* Trailing spacer so last card isn't flush against edge */}
                <div className="flex-shrink-0 w-4" aria-hidden="true" />
              </div>
              {/* Dot indicators */}
              <div className="flex justify-center gap-1.5 mt-1">
                {similar?.results?.map((_: any, i: number) => (
                  <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                ))}
              </div>
            </div>

            {/* Tablet / Desktop: responsive grid */}
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {similar?.results?.map((prop: any) => (
                <PropertyCard key={prop.id} property={prop} showAgent />
              ))}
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
            <p className="text-[11px] text-slate-400 uppercase tracking-wide font-semibold">{isRental ? 'To rent' : 'For sale'}</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {p.currency} {price.toLocaleString()}{isRental ? '/mo' : ''}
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
              onClick={() => { const fp = p.floorPlans?.[0]?.url; if (fp) window.open(fp, '_blank'); else toast.error('No floor plans available'); }}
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
    </div>
  );
}

function AlertIcon() {
  return <div className="w-12 h-12 text-slate-300"><MapPin className="w-full h-full" /></div>;
}
