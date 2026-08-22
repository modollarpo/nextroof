import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

export interface SaleHistoryPoint {
  date: string;
  price: number;
}

export interface HousePriceRecord {
  id: string;
  address: string;
  postcode: string | null;
  propertyType: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floorAreaSqm: number | null;
  tenure: string | null;
  epcRating: string | null;
  price: number;
  saleDate: string | null;
  previousPrice: number | null;
  previousSaleDate: string | null;
  priceHistory: SaleHistoryPoint[];
  distanceKm: number | null;
  source: 'sale' | 'listing';
}

export interface HousePriceStats {
  averagePrice: number | null;
  medianPrice: number | null;
  transactions: number;
  pricePerSqm: number | null;
  growthPercent: number | null;
}

export interface HousePriceHistoryPoint {
  period: string;
  avgPrice: number;
  transactions: number;
}

export interface HousePriceBands {
  aboveAskingPercent: number | null;
  atAskingPercent: number | null;
  belowAskingPercent: number | null;
  sampleSize: number;
}

export interface HousePricesSearchResult {
  query: string;
  records: HousePriceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: HousePriceStats | null;
  priceHistory: HousePriceHistoryPoint[];
  priceBands: HousePriceBands;
}

const EMPTY_RESULT = (q: string, page: number, limit: number): HousePricesSearchResult => ({
  query: q,
  records: [],
  total: 0,
  page,
  limit,
  totalPages: 0,
  stats: null,
  priceHistory: [],
  priceBands: { aboveAskingPercent: null, atAskingPercent: null, belowAskingPercent: null, sampleSize: 0 },
});

interface GeocodedLocation {
  latitude: number;
  longitude: number;
  postcode: string | null;
}

interface ComparableSaleRow {
  transactionId: string;
  price: string | number;
  transferDate: Date | string;
  postcode: string | null;
  propertyType: string | null;
  tenure: string | null;
  paon: string | null;
  saon: string | null;
  street: string | null;
  locality: string | null;
  town: string | null;
  district: string | null;
  county: string | null;
  recordStatus: string | null;
}

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

@Injectable()
export class HousePricesService {
  private readonly logger = new Logger(HousePricesService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async search(q: string, radiusKm: number, page: number, limit: number): Promise<HousePricesSearchResult> {
    const term = (q || '').trim();
    const safePage = Math.max(1, Math.floor(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit) || 20));

    if (!term) return EMPTY_RESULT(term, safePage, safeLimit);

    // ── 1. Resolve area (postcode outcode) ────────────────────
    const location = await this.geocode(term);
    const outcode = this.extractOutcode(location?.postcode) || this.extractOutcode(term);
    if (!outcode) return EMPTY_RESULT(term, safePage, safeLimit);

    // ── 2. HM Land Registry Price Paid (full UK history) ──────
    const sales = await this.getComparableSales(outcode);
    if (sales.length === 0) return EMPTY_RESULT(term, safePage, safeLimit);

    const saleRecords = sales.map((s) => this.saleToRecord(s));

    // ── 3. Paginate the sold-price dataset ────────────────────
    const total = saleRecords.length;
    const totalPages = Math.ceil(total / safeLimit);
    const offset = (safePage - 1) * safeLimit;
    const records = saleRecords
      .slice(offset, offset + safeLimit)
      .map((r) => this.attachPreviousSale(r, saleRecords));

    // ── 4. Stats, history, bands (from real sold data) ────────
    const stats = this.computeStats(saleRecords);
    const priceHistory = this.buildPriceHistory(saleRecords);
    const priceBands = this.buildPriceBands(saleRecords);

    return {
      query: term,
      records,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      stats,
      priceHistory,
      priceBands,
    };
  }

  // ── Geocoding ───────────────────────────────────────────────
  private async geocode(q: string): Promise<GeocodedLocation | null> {
    try {
      const url =
        `https://nominatim.openstreetmap.org/search` +
        `?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=gb`;
      const res = await fetch(url, { headers: { 'User-Agent': 'NextRoof/1.0' } });
      if (!res.ok) throw new Error(`Nominatim responded ${res.status}`);
      const data = (await res.json()) as Array<{
        lat: string;
        lon: string;
        address?: { postcode?: string };
      }>;
      const hit = data?.[0];
      if (!hit?.lat || !hit?.lon) return null;
      return {
        latitude: parseFloat(hit.lat),
        longitude: parseFloat(hit.lon),
        postcode: hit.address?.postcode ?? null,
      };
    } catch (error) {
      this.logger.warn(`Geocode failed for "${q}": ${(error as Error).message}`);
      return null;
    }
  }

  // ── Comparable sales (HM Land Registry Price Paid, full UK since 1995) ──
  private async getComparableSales(outcode: string | null): Promise<ComparableSaleRow[]> {
    if (!outcode) return [];
    const cacheKey = `house-prices:ppd:${outcode}`;
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached) as ComparableSaleRow[];
    } catch (error) {
      this.logger.warn(`house-prices cache read failed: ${(error as Error).message}`);
    }
    let rows: ComparableSaleRow[] = [];
    try {
      rows = await this.dataSource.query(
        `SELECT transaction_id AS "transactionId", price, transfer_date AS "transferDate",
                postcode, property_type AS "propertyType", tenure, paon, saon,
                street, locality, town, district, county, record_status AS "recordStatus"
         FROM land_registry_price_paid
         WHERE REPLACE(UPPER(postcode), ' ', '') LIKE $1 || '%'
           AND record_status <> 'D'
         ORDER BY transfer_date DESC
         LIMIT 5000`,
        [outcode],
      );
    } catch (error) {
      this.logger.warn(`land_registry_price_paid query failed: ${(error as Error).message}`);
      return [];
    }
    try {
      await this.redis.set(cacheKey, JSON.stringify(rows), 'EX', 86400);
    } catch (error) {
      this.logger.warn(`house-prices cache write failed: ${(error as Error).message}`);
    }
    return rows;
  }

  // ── Mapping helpers ─────────────────────────────────────────
  private saleToRecord(s: ComparableSaleRow): HousePriceRecord {
    const streetPart = [s.paon, s.saon].filter(Boolean).join(' ');
    const address = [streetPart, s.street, s.town || s.locality || s.district || s.county]
      .filter(Boolean)
      .join(', ') || s.postcode || 'Unknown address';
    return {
      id: `sale:${s.transactionId}`,
      address,
      postcode: s.postcode,
      propertyType: this.prettyPropertyType(s.propertyType),
      bedrooms: null,
      bathrooms: null,
      floorAreaSqm: null,
      tenure: s.tenure,
      epcRating: null,
      price: Number(s.price),
      saleDate: this.toIsoDate(s.transferDate),
      distanceKm: null,
      source: 'sale',
      previousPrice: null,
      previousSaleDate: null,
      priceHistory: [],
    };
  }

  private prettyPropertyType(code: string | null): string | null {
    switch ((code ?? '').toUpperCase()) {
      case 'F': return 'Flat';
      case 'T': return 'Town House';
      case 'S': return 'Semi-Detached';
      case 'D': return 'Detached';
      case 'O': return 'Other';
      default: return null;
    }
  }

  private attachPreviousSale(record: HousePriceRecord, sales: HousePriceRecord[]): HousePriceRecord {
    const earlier = sales
      .filter((s) => s.address === record.address && s.saleDate && record.saleDate && new Date(s.saleDate) < new Date(record.saleDate))
      .sort((a, b) => new Date(b.saleDate as string).getTime() - new Date(a.saleDate as string).getTime())[0];
    if (!earlier) return record;
    return {
      ...record,
      previousPrice: earlier.price,
      previousSaleDate: earlier.saleDate,
      priceHistory: [
        { date: earlier.saleDate as string, price: earlier.price },
        ...(record.saleDate ? [{ date: record.saleDate, price: record.price }] : []),
      ],
    };
  }

  // ── Stats ───────────────────────────────────────────────────
  private computeStats(dataset: HousePriceRecord[]): HousePriceStats | null {
    if (dataset.length === 0) return null;
    const prices = dataset.map((r) => r.price).filter((p) => Number.isFinite(p) && p > 0);

    const cutoff = Date.now();
    const recent = dataset.filter((r) => r.saleDate && cutoff - new Date(r.saleDate).getTime() <= YEAR_MS);
    const prior = dataset.filter((r) => {
      if (!r.saleDate) return false;
      const age = cutoff - new Date(r.saleDate).getTime();
      return age > YEAR_MS && age <= 2 * YEAR_MS;
    });

    let growthPercent: number | null = null;
    if (recent.length > 0 && prior.length > 0) {
      const avgRecent = recent.reduce((a, b) => a + b.price, 0) / recent.length;
      const avgPrior = prior.reduce((a, b) => a + b.price, 0) / prior.length;
      if (avgPrior > 0) growthPercent = Math.round(((avgRecent - avgPrior) / avgPrior) * 1000) / 10;
    }

    return {
      averagePrice: prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null,
      medianPrice: this.median(prices),
      transactions: prices.length,
      pricePerSqm: null,
      growthPercent,
    };
  }

  // ── Price history (grouped by quarter) ──────────────────────
  private buildPriceHistory(dataset: HousePriceRecord[]): HousePriceHistoryPoint[] {
    const quarters = new Map<string, number[]>();
    for (const r of dataset) {
      if (!r.saleDate || !Number.isFinite(r.price)) continue;
      const d = new Date(r.saleDate);
      if (Number.isNaN(d.getTime())) continue;
      const period = `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`;
      const bucket = quarters.get(period);
      if (bucket) bucket.push(r.price);
      else quarters.set(period, [r.price]);
    }
    return Array.from(quarters.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([period, prices]) => ({
        period,
        avgPrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
        transactions: prices.length,
      }));
  }

  // ── Price distribution vs area median (±5%) ─────────────────
  private buildPriceBands(sales: HousePriceRecord[]): HousePriceBands {
    const prices = sales
      .map((s) => s.price)
      .filter((p) => Number.isFinite(p) && p > 0);
    if (prices.length === 0) {
      return { aboveAskingPercent: null, atAskingPercent: null, belowAskingPercent: null, sampleSize: 0 };
    }

    const medianPrice = this.median(prices)!;
    let above = 0;
    let at = 0;
    let below = 0;
    for (const p of prices) {
      const deltaPct = ((p - medianPrice) / medianPrice) * 100;
      if (deltaPct > 5) above += 1;
      else if (deltaPct < -5) below += 1;
      else at += 1;
    }

    const pct = (n: number) => Math.round((n / prices.length) * 100);
    return {
      aboveAskingPercent: pct(above),
      atAskingPercent: pct(at),
      belowAskingPercent: pct(below),
      sampleSize: prices.length,
    };
  }

  // ── Utilities ───────────────────────────────────────────────
  private median(values: number[]): number | null {
    if (!values.length) return null;
    const s = [...values].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
  }

  private extractOutcode(postcode: string | null | undefined): string | null {
    if (!postcode) return null;
    const m = postcode.toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)\s*\d?[A-Z]{0,2}$/);
    return m ? m[1] : null;
  }

  private toIsoDate(value: Date | string): string {
    return value instanceof Date ? value.toISOString().substring(0, 10) : String(value).substring(0, 10);
  }
}
