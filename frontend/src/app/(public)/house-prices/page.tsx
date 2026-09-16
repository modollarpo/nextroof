'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  Search, MapPin, PoundSterling, BarChart3, ReceiptText, Ruler,
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  ChevronLeft, ChevronRight, X, Loader2, SearchX,
  BedDouble, Bath, KeyRound, Leaf, CalendarDays,
} from 'lucide-react';
import { api } from '@/lib/api/index';
import { formatCurrency } from '@/lib/currency';
import { Spinner } from '@/components/ui/index';
import { useSeo } from '@/lib/use-seo';

const CURRENCY = 'GBP';
const PAGE_SIZE = 15;
const RADII = [0.25, 0.5, 1, 2, 5, 10, 25];

const QUICK_SEARCHES = ['SW1A 1AA', 'Manchester M1', 'Leeds LS1', 'Birmingham B1'];

type SaleHistoryPoint = { date: string; price: number };

type SaleRecord = {
  id: string;
  address: string;
  postcode?: string | null;
  propertyType?: string | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  floorAreaSqm?: number | null;
  tenure?: string | null;
  epcRating?: string | null;
  price: number;
  saleDate?: string | null;
  previousPrice?: number | null;
  previousSaleDate?: string | null;
  priceHistory?: SaleHistoryPoint[] | null;
};

type HousePricesResponse = {
  query?: string;
  records?: SaleRecord[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
  stats?: {
    averagePrice?: number | null;
    medianPrice?: number | null;
    transactions?: number | null;
    pricePerSqm?: number | null;
    growthPercent?: number | null;
  } | null;
  priceHistory?: { period: string; avgPrice: number; transactions?: number }[] | null;
  priceBands?: {
    aboveAskingPercent?: number | null;
    atAskingPercent?: number | null;
    belowAskingPercent?: number | null;
    sampleSize?: number | null;
  } | null;
};

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function fmtDate(d?: string | null): string {
  if (!d) return '—';
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime())
    ? '—'
    : parsed.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function compactPrice(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `£${(v / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
  return `£${Math.round(v / 1_000)}k`;
}

function prettyType(t?: string | null): string {
  if (!t) return '—';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function priceChangePct(r: SaleRecord): number | null {
  if (!r.previousPrice || r.previousPrice <= 0) return null;
  return ((r.price - r.previousPrice) / r.previousPrice) * 100;
}

function buildRecordHistory(r: SaleRecord): SaleHistoryPoint[] {
  if (r.priceHistory?.length) {
    return [...r.priceHistory].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }
  const points: SaleHistoryPoint[] = [];
  if (r.previousPrice && r.previousSaleDate) {
    points.push({ date: r.previousSaleDate, price: r.previousPrice });
  }
  if (r.saleDate) points.push({ date: r.saleDate, price: r.price });
  return points.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

function epcBadgeClass(rating?: string | null): string {
  switch ((rating ?? '').toUpperCase()) {
    case 'A':
    case 'B':
      return 'bg-emerald-100 text-emerald-700';
    case 'C':
      return 'bg-lime-100 text-lime-700';
    case 'D':
    case 'E':
      return 'bg-amber-100 text-amber-700';
    case 'F':
    case 'G':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

function StatCard({
  icon, label, value, sub, tone = 'default',
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'up' | 'down';
}) {
  const valueColor =
    tone === 'up' ? 'text-teal-600' : tone === 'down' ? 'text-rose-600' : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-1.5 mb-2">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      </div>
      <p className={`text-xl font-bold ${valueColor}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
    </div>
  );
}

export default function HousePricesPage() {
  useSeo({
    title: 'Sold House Prices — Check What Homes Sold For',
    description:
      'Search UK sold house prices by postcode or address. See average sold prices, price per square metre, price history and how homes compared to asking price.',
    path: '/house-prices',
    focusKeyphrase: 'sold house prices',
    keywords: [
      'sold house prices', 'sold prices', 'house price history', 'what did my house sell for',
      'sold prices by postcode', 'uk property prices', 'house price trends',
    ],
  });

  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [radiusKm, setRadiusKm] = useState(1);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SaleRecord | null>(null);

  const { data, isLoading, isFetching, isError, refetch } = useQuery<HousePricesResponse>({
    queryKey: ['house-prices', query, radiusKm, page],
    queryFn: async () => {
      const r = await api.get('/house-prices/search', {
        params: { q: query, radiusKm, page, limit: PAGE_SIZE },
      });
      return r.data;
    },
    enabled: query.trim().length > 0,
    staleTime: 120_000,
    placeholderData: (prev) => prev,
  });

  const records: SaleRecord[] = useMemo(() => data?.records ?? [], [data]);
  const total = data?.total ?? records.length;
  const totalPages =
    data?.totalPages && data.totalPages > 0
      ? data.totalPages
      : Math.max(1, Math.ceil(total / PAGE_SIZE));

  const stats = useMemo(() => {
    const s = data?.stats;
    const prices = records.map((r) => r.price).filter((n) => Number.isFinite(n));
    const sqmValues = records
      .filter((r) => r.floorAreaSqm && r.floorAreaSqm > 0)
      .map((r) => r.price / (r.floorAreaSqm as number));
    return {
      averagePrice: s?.averagePrice ?? mean(prices),
      medianPrice: s?.medianPrice ?? median(prices),
      transactions: s?.transactions ?? total,
      pricePerSqm: s?.pricePerSqm ?? (sqmValues.length ? Math.round(mean(sqmValues) as number) : null),
      growthPercent: s?.growthPercent ?? null,
    };
  }, [data, records, total]);

  const historyData = useMemo(() => {
    const fromApi = data?.priceHistory;
    if (fromApi?.length) {
      return fromApi.map((p) => ({ label: p.period, value: p.avgPrice }));
    }
    const byYear = new Map<number, number[]>();
    for (const r of records) {
      if (!r.saleDate || !Number.isFinite(r.price)) continue;
      const year = new Date(r.saleDate).getFullYear();
      if (Number.isNaN(year)) continue;
      const bucket = byYear.get(year);
      if (bucket) bucket.push(r.price);
      else byYear.set(year, [r.price]);
    }
    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, prices]) => ({
        label: String(year),
        value: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      }));
  }, [data, records]);

  const bands = useMemo(() => {
    const b = data?.priceBands;
    if (b?.sampleSize && b.sampleSize > 0) {
      return {
        below: b.belowAskingPercent ?? 0,
        at: b.atAskingPercent ?? 0,
        above: b.aboveAskingPercent ?? 0,
        hasData: true,
      };
    }
    return { below: 0, at: 0, above: 0, hasData: false };
  }, [data]);

  function runSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setPage(1);
    setQuery(q);
  }

  function changeRadius(value: number) {
    setRadiusKm(value);
    setPage(1);
  }

  function quickSearch(q: string) {
    setInput(q);
    setPage(1);
    setQuery(q);
  }

  const hasSearched = query.trim().length > 0;

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Sold House Prices — NextRoof',
            description:
              'Search HM Land Registry sold house prices by postcode or address. Explore transaction history, price trends and area medians across England & Wales.',
            url: 'https://nextroof.co.uk/house-prices',
            breadcrumb: {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://nextroof.co.uk' },
                { '@type': 'ListItem', position: 2, name: 'Sold House Prices', item: 'https://nextroof.co.uk/house-prices' },
              ],
            },
          }),
        }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[rgb(var(--nr-navy))]">
          {/* Subtle geometric pattern overlay */}
          <div className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: `
                linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)
              `,
              backgroundSize: '60px 60px',
            }}
          />
          {/* Radial glow */}
          <div className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 80% 60% at 50% 50%, rgba(14,116,144,0.3) 0%, transparent 70%)',
            }}
          />
          {/* Animated gradient orbs */}
          <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-20 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #14B8A6, transparent)',
            }}
          />
          <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full opacity-15 blur-3xl animate-pulse"
            style={{
              background: 'radial-gradient(circle, #0E7490, transparent)',
              animationDelay: '2s',
            }}
          />
        </div>
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-400/20 text-teal-300 text-xs font-medium mb-5">
            <BarChart3 className="w-3.5 h-3.5" /> Property market data
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-tight mb-4">
            Sold House Prices
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto mb-8">
            See what homes really sold for near you. Search by postcode or address to explore
            transaction history, price trends and how sales compare to asking price.
          </p>

          <form
            onSubmit={runSearch}
            className="flex flex-col sm:flex-row items-stretch gap-3 max-w-2xl mx-auto"
          >
            <div className="relative flex-1">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 pointer-events-none" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Enter a postcode or address, e.g. SW1A 1AA"
                aria-label="Postcode or address"
                className="w-full h-12 pl-12 pr-4 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 text-sm shadow-lg ring-0 focus:outline-none focus:ring-2 focus:ring-teal-400"
              />
            </div>
            <select
              value={radiusKm}
              onChange={(e) => changeRadius(Number(e.target.value))}
              aria-label="Search radius"
              className="h-12 px-4 rounded-xl bg-white text-slate-900 text-sm shadow-lg cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-400"
            >
              {RADII.map((r) => (
                <option key={r} value={r}>
                  Within {r < 1 ? `${r * 1000} m` : `${r} km`}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!input.trim() || isFetching}
              className="h-12 px-6 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg transition-colors flex items-center justify-center gap-2"
            >
              {isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Search
            </button>
          </form>

          {!hasSearched && (
            <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
              <span className="text-xs text-slate-500">Try:</span>
              {QUICK_SEARCHES.map((q) => (
                <button
                  key={q}
                  onClick={() => quickSearch(q)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs text-slate-200 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Body */}
      <section className="py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Initial empty state */}
          {!hasSearched && (
            <div className="text-center py-10">
              <svg viewBox="0 0 220 150" className="w-64 mx-auto mb-6" fill="none" aria-hidden="true">
                <rect x="40" y="78" width="95" height="55" rx="6" fill="#f1f5f9" />
                <path
                  d="M28 80 L87 34 L146 80"
                  stroke="#94a3b8"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect x="74" y="98" width="26" height="35" rx="3" fill="#5eead4" />
                <rect x="108" y="90" width="16" height="16" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
                <rect x="52" y="90" width="14" height="14" rx="3" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
                <circle cx="168" cy="54" r="24" stroke="#0d9488" strokeWidth="6" fill="#ccfbf1" fillOpacity="0.45" />
                <line x1="186" y1="72" x2="204" y2="90" stroke="#0d9488" strokeWidth="8" strokeLinecap="round" />
                <path d="M158 50 L164 58 L176 42" stroke="#0d9488" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <h2 className="text-xl font-bold text-slate-900 mb-2">Explore sold prices in your area</h2>
              <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                Enter a postcode or street address above to see completed sales, average prices,
                price-per-square-metre and how homes performed against their asking price.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_SEARCHES.map((q) => (
                  <button
                    key={q}
                    onClick={() => quickSearch(q)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-sm font-medium text-teal-700 transition-colors"
                  >
                    <Search className="w-3.5 h-3.5" /> {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasSearched && (
            <>
              {/* Summary line */}
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-900">
                  Sold prices near <span className="text-teal-600">{query}</span>
                </h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Within {radiusKm < 1 ? `${radiusKm * 1000} m` : `${radiusKm} km`} · {total.toLocaleString()}{' '}
                  {total === 1 ? 'transaction' : 'transactions'}
                </p>
              </div>

              {isLoading ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="skeleton h-3 w-20 rounded mb-3" />
                        <div className="skeleton h-6 w-24 rounded" />
                      </div>
                    ))}
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <div className="skeleton h-64 w-full rounded-xl" />
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="skeleton h-10 w-full rounded-lg" />
                    ))}
                  </div>
                </div>
              ) : isError ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
                    <SearchX className="w-6 h-6 text-red-400" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mb-1">Something went wrong</h3>
                  <p className="text-sm text-slate-500 mb-4">We could not load sold price data. Please try again.</p>
                  <button onClick={() => refetch()} className="btn btn-primary btn-sm">
                    Retry
                  </button>
                </div>
              ) : records.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-4">
                    <SearchX className="w-6 h-6 text-slate-500" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 mb-1">No sold properties found</h3>
                  <p className="text-sm text-slate-500 mb-4">
                    We found no completed sales near this search. Try widening the radius or checking the spelling.
                  </p>
                  <button
                    onClick={() => changeRadius(RADII[Math.min(RADII.indexOf(radiusKm) + 1, RADII.length - 1)])}
                    disabled={radiusKm >= RADII[RADII.length - 1]}
                    className="btn btn-secondary btn-sm disabled:opacity-50"
                  >
                    Widen radius
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Stats cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <StatCard
                      icon={<PoundSterling className="w-3.5 h-3.5 text-teal-600" />}
                      label="Avg price"
                      value={stats.averagePrice ? formatCurrency(Math.round(stats.averagePrice), CURRENCY) : '—'}
                      sub="Across recent sales"
                    />
                    <StatCard
                      icon={<BarChart3 className="w-3.5 h-3.5 text-teal-600" />}
                      label="Median"
                      value={stats.medianPrice ? formatCurrency(Math.round(stats.medianPrice), CURRENCY) : '—'}
                      sub="Middle sale price"
                    />
                    <StatCard
                      icon={<ReceiptText className="w-3.5 h-3.5 text-teal-600" />}
                      label="Transactions"
                      value={stats.transactions.toLocaleString()}
                      sub="Completed sales"
                    />
                    <StatCard
                      icon={<Ruler className="w-3.5 h-3.5 text-teal-600" />}
                      label="Price / m²"
                      value={stats.pricePerSqm ? formatCurrency(Math.round(stats.pricePerSqm), CURRENCY) : '—'}
                      sub="Average floor area basis"
                    />
                    {stats.growthPercent == null ? (
                      <StatCard
                        icon={<TrendingUp className="w-3.5 h-3.5 text-teal-600" />}
                        label="12m growth"
                        value="—"
                        sub="Insufficient history"
                      />
                    ) : (
                      <StatCard
                        icon={
                          stats.growthPercent >= 0 ? (
                            <TrendingUp className="w-3.5 h-3.5 text-teal-600" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                          )
                        }
                        label="12m growth"
                        value={`${stats.growthPercent >= 0 ? '+' : ''}${stats.growthPercent.toFixed(1)}%`}
                        sub="vs last 12 months"
                        tone={stats.growthPercent >= 0 ? 'up' : 'down'}
                      />
                    )}
                  </div>

                  {/* Charts */}
                  <div className="grid lg:grid-cols-3 gap-4">
                    {historyData.length > 0 && (
                      <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
                        <h3 className="text-sm font-bold text-slate-900 mb-1">Average sold price over time</h3>
                        <p className="text-xs text-slate-500 mb-4">Mean sale price of completed transactions per period</p>
                        <div className="h-64 sm:h-72 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={historyData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                              <defs>
                                <linearGradient id="soldPriceFill" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#14b8a6" stopOpacity={0.35} />
                                  <stop offset="100%" stopColor="#14b8a6" stopOpacity={0.02} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                              <XAxis
                                dataKey="label"
                                tick={{ fontSize: 12, fill: '#64748b' }}
                                tickLine={false}
                                axisLine={{ stroke: '#e2e8f0' }}
                              />
                              <YAxis
                                tick={{ fontSize: 12, fill: '#64748b' }}
                                tickLine={false}
                                axisLine={false}
                                tickFormatter={(v: number) => compactPrice(v)}
                                width={56}
                              />
                              <Tooltip
                                formatter={(value) => formatCurrency(Number(value), CURRENCY)}
                                labelFormatter={(label) => String(label)}
                                contentStyle={{
                                  borderRadius: 12,
                                  border: '1px solid #e2e8f0',
                                  fontSize: 13,
                                }}
                              />
                              <Area
                                type="monotone"
                                dataKey="value"
                                name="Avg sold price"
                                stroke="#0d9488"
                                strokeWidth={2.5}
                                fill="url(#soldPriceFill)"
                                dot={false}
                                activeDot={{ r: 4 }}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {/* Price bands */}
                    <div className={`rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm ${historyData.length > 0 ? '' : 'lg:col-span-3'}`}>
                      <h3 className="text-sm font-bold text-slate-900 mb-1">Sale price vs area median</h3>
                      <p className="text-xs text-slate-500 mb-5">
                        Share of recent sales above, around and below the local median sold price
                      </p>
                      {bands.hasData ? (
                        <>
                          <div className="flex h-3.5 rounded-full overflow-hidden bg-slate-100" role="img" aria-label="Share of sales above, around and below the area median price">
                            {bands.above > 0 && (
                              <div className="bg-amber-400" style={{ width: `${bands.above}%` }} />
                            )}
                            {bands.at > 0 && <div className="bg-slate-300" style={{ width: `${bands.at}%` }} />}
                            {bands.below > 0 && <div className="bg-teal-500" style={{ width: `${bands.below}%` }} />}
                          </div>
                          <ul className="mt-5 space-y-3">
                            {[
                              { label: 'Sold above median', value: bands.above, dot: 'bg-amber-400' },
                              { label: 'Sold around median', value: bands.at, dot: 'bg-slate-300' },
                              { label: 'Sold below median', value: bands.below, dot: 'bg-teal-500' },
                            ].map((row) => (
                              <li key={row.label} className="flex items-center justify-between text-sm">
                                <span className="flex items-center gap-2 text-slate-600">
                                  <span className={`w-2.5 h-2.5 rounded-full ${row.dot}`} />
                                  {row.label}
                                </span>
                                <span className="font-semibold text-slate-900">{row.value}%</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      ) : (
                        <div className="h-3.5 rounded-full bg-slate-100 mb-5" />
                      )}
                      {!bands.hasData && (
                        <p className="text-xs text-slate-500">Not enough sold-price data for this area yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Results table */}
                  <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-left">
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Address</th>
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Type</th>
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Beds</th>
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Sold price</th>
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Sold date</th>
                            <th className="px-5 py-3 font-semibold text-slate-600 whitespace-nowrap">Price change</th>
                          </tr>
                        </thead>
                        <tbody>
                          {records.map((r) => {
                            const change = priceChangePct(r);
                            return (
                              <tr
                                key={r.id}
                                onClick={() => setSelected(r)}
                                className="border-b border-slate-100 last:border-0 hover:bg-teal-50/50 cursor-pointer transition-colors"
                              >
                                <td className="px-5 py-3.5 font-medium text-slate-900">
                                  {r.address}
                                  {r.postcode && (
                                    <span className="block text-xs font-normal text-slate-500">{r.postcode}</span>
                                  )}
                                </td>
                                <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">{prettyType(r.propertyType)}</td>
                                <td className="px-5 py-3.5 text-slate-600">{r.bedrooms ?? '—'}</td>
                                <td className="px-5 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                                  {formatCurrency(r.price, CURRENCY)}
                                </td>
                                <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">{fmtDate(r.saleDate)}</td>
                                <td className="px-5 py-3.5 whitespace-nowrap">
                                  {change == null ? (
                                    <span className="text-slate-500 text-xs">First sale</span>
                                  ) : (
                                    <span
                                      className={`inline-flex items-center gap-1 font-semibold ${
                                        change >= 0 ? 'text-teal-600' : 'text-rose-600'
                                      }`}
                                    >
                                      {change >= 0 ? (
                                        <ArrowUpRight className="w-3.5 h-3.5" />
                                      ) : (
                                        <ArrowDownRight className="w-3.5 h-3.5" />
                                      )}
                                      {change >= 0 ? '+' : ''}
                                      {change.toFixed(1)}%
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination */}
                    <div className="flex items-center justify-between px-5 py-4 border-t border-slate-200 bg-slate-50/50">
                      <p className="text-xs text-slate-500">
                        Page {page} of {totalPages} · Click a row for full details
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page <= 1 || isFetching}
                          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          disabled={page >= totalPages || isFetching}
                          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Detail panel */}
      {selected && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Property sale details">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setSelected(null)}
          />
          <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl overflow-y-auto">
            <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-slate-200 px-5 py-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 leading-snug break-words">{selected.address}</h3>
                {selected.postcode && <p className="text-xs text-slate-500 mt-0.5">{selected.postcode}</p>}
              </div>
              <button
                onClick={() => setSelected(null)}
                className="p-2 -mr-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-600 transition-colors shrink-0"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-6">
              <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-teal-950 text-white p-5">
                <p className="text-xs text-teal-300 uppercase tracking-wide mb-1">Last sold for</p>
                <p className="text-3xl font-bold">{formatCurrency(selected.price, CURRENCY)}</p>
                <p className="text-sm text-slate-300 mt-1 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5" /> {fmtDate(selected.saleDate)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3">
                {[
                  { icon: <BedDouble className="w-4 h-4" />, label: 'Bedrooms', value: selected.bedrooms ?? '—' },
                  { icon: <Bath className="w-4 h-4" />, label: 'Bathrooms', value: selected.bathrooms ?? '—' },
                  {
                    icon: <Ruler className="w-4 h-4" />,
                    label: 'Floor area',
                    value: selected.floorAreaSqm ? `${selected.floorAreaSqm} m²` : '—',
                  },
                  { icon: <KeyRound className="w-4 h-4" />, label: 'Tenure', value: selected.tenure ? prettyType(selected.tenure) : '—' },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <dt className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                      <span className="text-teal-600">{item.icon}</span> {item.label}
                    </dt>
                    <dd className="text-sm font-bold text-slate-900">{item.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <Leaf className="w-4 h-4 text-teal-600" /> EPC rating
                </span>
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold ${epcBadgeClass(selected.epcRating)}`}>
                  {(selected.epcRating ?? '?').toUpperCase()}
                </span>
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-3">Price history</h4>
                {buildRecordHistory(selected).length > 0 ? (
                  <ol className="relative border-l-2 border-teal-100 ml-2 space-y-4">
                    {buildRecordHistory(selected).map((point, idx) => {
                      const isNew = idx === 0;
                      return (
                        <li key={`${point.date}-${idx}`} className="ml-5 relative">
                          <span
                            className={`absolute -left-[27px] top-1 w-3.5 h-3.5 rounded-full border-2 border-white ${
                              isNew ? 'bg-teal-500' : 'bg-slate-300'
                            }`}
                          />
                          <p className={`text-sm font-bold ${isNew ? 'text-slate-900' : 'text-slate-600'}`}>
                            {formatCurrency(point.price, CURRENCY)}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{fmtDate(point.date)}</p>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="text-sm text-slate-500">No prior sale records available.</p>
                )}
              </div>

              <button onClick={() => setSelected(null)} className="btn btn-secondary w-full">
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
