import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import axios from 'axios';
import { HpiService } from '@nextroof/valuation-shared';

// ─── Sources ────────────────────────────────────────────────────────────────
// House Prices: HM Land Registry UK House Price Index (UKHPI) — monthly,
// jointly produced with ONS, available as stable public CSVs on
// publicdata.landregistry.gov.uk and ingested into the `hpi` table by
// backend/scripts/load-hpi.js. Falls back to ONS beta API LA medians if the
// table is empty.
//
// Rents / CPIH: ONS beta data API (https://api.beta.ons.gov.uk/v1), queried
// via the Cantabular-style `/datasets/{id}/editions/time-series/versions/{v}`
// endpoint. The latest published version is discovered at runtime (so the
// panel stays current as ONS publishes) and falls back to pinned versions.

export interface HousePriceIndex {
  region: string;
  periodLabel: string;
  averagePrice: number;
  annualChange: number;
  monthlyChange: number;
  indexValue: number;
  detachedAvg: number;
  semiDetachedAvg: number;
  terracedAvg: number;
  flatAvg: number;
}

export interface RentalIndex {
  region: string;
  periodLabel: string;
  annualChange: number;
  indexValue: number;
}

export interface InflationData {
  periodLabel: string;
  cpi: number | null;
  cpih: number | null;
}

export interface MarketIntelligence {
  hpi: HousePriceIndex | null;
  rental: RentalIndex | null;
  inflation: InflationData | null;
  fetchedAt: string;
  source: string;
}

interface NormalizedObs {
  id: string;
  value: number;
}

@Injectable()
export class MarketIntelligenceService {
  private readonly logger = new Logger(MarketIntelligenceService.name);
  private readonly baseUrl = 'https://api.beta.ons.gov.uk/v1';
  private readonly CACHE_TTL = 43200; // 12-hour cache (ONS data updates monthly)

  // Pinned fallback versions (used only when version discovery fails).
  private readonly RENTAL_DATASET = 'index-private-housing-rental-prices';
  private readonly RENTAL_VERSION = 41;
  private readonly CPIH_DATASET = 'cpih01';
  private readonly CPIH_VERSION = 1;

  // Representative mix of English local authorities (region spread) used to
  // derive an England-level house price from ONS (fallback when hpi empty).
  private readonly SAMPLE_LAS = [
    'E09000033', // Westminster   (London)
    'E09000012', // Hackney       (London)
    'E08000003', // Manchester    (North West)
    'E08000012', // Liverpool     (North West)
    'E08000025', // Birmingham    (West Midlands)
    'E08000035', // Leeds         (Yorkshire & The Humber)
    'E06000014', // York          (Yorkshire & The Humber)
    'E06000023', // Bristol       (South West)
    'E08000021', // Newcastle     (North East)
    'E06000001', // Hartlepool    (North East)
    'E06000042', // Wokingham     (South East)
    'E06000041', // Milton Keynes (South East)
    'E06000033', // Southend-on-Sea (East of England)
    'E07000008', // Cambridge     (East of England)
  ];

  // Geographies supported by the rental index dataset.
  private readonly RENTAL_GEOGRAPHIES = new Set([
    'K02000001', 'K03000001', 'E92000001', 'W92000004', 'S92000003',
    'N92000002', 'E12000001', 'E12000002', 'E12000003', 'E12000004',
    'E12000005', 'E12000006', 'E12000007', 'E12000008', 'E12000009',
  ]);

  private readonly MONTH_INDEX: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly hpiService: HpiService,
  ) {}

  /**
   * UK market intelligence (House Prices from HMLR UKHPI, Rental Inflation and
   * CPIH from ONS). Each metric degrades independently to null if its source
   * is unavailable, so the UI can render whatever is genuinely available.
   */
  async getMarketIntelligence(regionCode = 'E92000001'): Promise<MarketIntelligence> {
    const cacheKey = `ons:market:${regionCode}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const [hpi, rental, inflation] = await Promise.allSettled([
      this.fetchHPI(),
      this.fetchRentalIndex(regionCode),
      this.fetchInflation(),
    ]);

    const result: MarketIntelligence = {
      hpi: hpi.status === 'fulfilled' ? hpi.value : null,
      rental: rental.status === 'fulfilled' ? rental.value : null,
      inflation: inflation.status === 'fulfilled' ? inflation.value : null,
      fetchedAt: new Date().toISOString(),
      source: 'HM Land Registry UK House Price Index & Office for National Statistics (ONS)',
    };

    try {
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(result));
    } catch (err) {
      this.logger.warn(`Market intelligence cache write failed: ${err.message}`);
    }
    return result;
  }

  /**
   * England house price snapshot from the `hpi` table (HMLR UKHPI, monthly,
   * current — includes per-property-type averages and the ONS/HMLR 12-month %
   * change). Falls back to the ONS LA-sample derivation when the table is
   * empty or unavailable.
   */
  private async fetchHPI(): Promise<HousePriceIndex | null> {
    try {
      const all = await this.hpiService.getAreaIndex('England', 'All');
      if (all?.averagePrice) {
        const [detached, semiDetached, terraced, flat] = await Promise.all([
          this.hpiService.getAreaIndex('England', 'Detached'),
          this.hpiService.getAreaIndex('England', 'Semi-Detached'),
          this.hpiService.getAreaIndex('England', 'Terraced'),
          this.hpiService.getAreaIndex('England', 'Flat'),
        ]);
        return {
          region: 'England',
          periodLabel: this.formatPeriod(all.date),
          averagePrice: Math.round(all.averagePrice),
          annualChange: all.percentageChangeYear ?? 0,
          monthlyChange: all.monthlyChange ?? 0,
          indexValue: all.indexValue ? Math.round(all.indexValue) : 0,
          detachedAvg: Math.round(detached?.averagePrice ?? 0),
          semiDetachedAvg: Math.round(semiDetached?.averagePrice ?? 0),
          terracedAvg: Math.round(terraced?.averagePrice ?? 0),
          flatAvg: Math.round(flat?.averagePrice ?? 0),
        };
      }
    } catch (err) {
      this.logger.warn(`HPI table unavailable: ${err.message}`);
    }
    return this.fetchHpiOmsFallback();
  }

  /**
   * ONS fallback: England house price derived from the median of local-
   * authority median prices (HPSSA). Legacy source and year-stale, so this
   * should only be used before the hpi table is populated.
   */
  private async fetchHpiOmsFallback(): Promise<HousePriceIndex | null> {
    const HPI_DATASET = 'datasets/house-prices-local-authority/editions/time-series/versions/10';
    for (const [latestYear, prevYear] of [[2021, 2020], [2020, 2019]] as const) {
      const [latest, prev] = await Promise.all([
        this.fetchYearMedians(latestYear, HPI_DATASET),
        this.fetchYearMedians(prevYear, HPI_DATASET),
      ]);
      const a = latest.filter((v): v is number => v !== null);
      const b = prev.filter((v): v is number => v !== null);
      if (a.length >= 6 && b.length >= 6) {
        const latestMedian = this.median(a);
        const prevMedian = this.median(b);
        return {
          region: 'England (median of local authority medians)',
          periodLabel: `Dec ${latestYear}`,
          averagePrice: Math.round(latestMedian),
          annualChange: prevMedian > 0
            ? this.round1(((latestMedian - prevMedian) / prevMedian) * 100)
            : 0,
          monthlyChange: 0,
          indexValue: 0,
          detachedAvg: 0,
          semiDetachedAvg: 0,
          terracedAvg: 0,
          flatAvg: 0,
        };
      }
    }
    this.logger.warn('ONS HPI: insufficient LA data for England derivation');
    return null;
  }

  /**
   * Latest published version for an ONS dataset (so the panel tracks current
   * releases). Returns null on failure -> callers fall back to pinned versions.
   */
  private async resolveLatestVersion(datasetId: string): Promise<number | null> {
    try {
      const { data } = await axios.get(`${this.baseUrl}/datasets/${datasetId}`, {
        headers: { Accept: 'application/json' },
        timeout: 8000,
      });
      // ONS exposes the latest version as { links: { latest_version: { id } } }
      // on the dataset resource; the editions list only exists on older routes.
      const linkVersion = Number(data?.links?.latest_version?.id);
      if (Number.isFinite(linkVersion) && linkVersion > 0) return linkVersion;
      const editions = data?.result?.editions ?? [];
      let latest: number | null = null;
      for (const e of editions) {
        for (const v of e?.versions ?? []) {
          const n = Number(v?.version ?? v?.id);
          if (Number.isFinite(n) && (latest === null || n > latest)) latest = n;
        }
      }
      return latest;
    } catch (err) {
      this.logger.warn(`ONS version discovery failed for ${datasetId}: ${err.message}`);
      return null;
    }
  }

  private async fetchYearMedians(year: number, dataset: string): Promise<(number | null)[]> {
    const results = await Promise.allSettled(
      this.SAMPLE_LAS.map((la) =>
        axios
          .get(`${this.baseUrl}/${dataset}/observations`, {
            params: {
              buildstatus: 'all',
              housesalesandprices: 'median',
              propertytype: 'all',
              geography: la,
              time: String(year),
              month: 'dec',
            },
            headers: { Accept: 'application/json' },
            timeout: 8000,
          })
          .then((res) => this.firstObservationValue(res.data)),
      ),
    );
    return results.map((r) => (r.status === 'fulfilled' ? r.value : null));
  }

  /**
   * UK Private Rental Price Index (IPHRP) — annual % change, ONS.
   */
  private async fetchRentalIndex(regionCode: string): Promise<RentalIndex | null> {
    const geography = this.RENTAL_GEOGRAPHIES.has(regionCode) ? regionCode : 'E92000001';
    const version = (await this.resolveLatestVersion(this.RENTAL_DATASET)) ?? this.RENTAL_VERSION;
    const { data } = await axios.get(
      `${this.baseUrl}/datasets/${this.RENTAL_DATASET}/editions/time-series/versions/${version}/observations`,
      {
        params: {
          indexandyearchange: 'year-on-year-change',
          geography,
          time: '*',
        },
        headers: { Accept: 'application/json' },
        timeout: 10000,
      },
    );

    const obs = this.normalizeObs(data, 'Time');
    if (obs.length === 0) return null;
    const latest = obs[obs.length - 1];
    return {
      region: geography === 'E92000001' ? 'England' : geography,
      periodLabel: latest.id,
      annualChange: this.round1(latest.value),
      indexValue: 0,
    };
  }

  /**
   * CPIH (UK) — YoY % from the ONS overall index. Newer dataset versions use
   * the aggregate code `CP00` (Overall Index); older ones used `cpih1dim1A0`,
   * so both are tried in order. Recent months are requested explicitly: the
   * `time=*` wildcard on current versions returns a stale, capped series.
   */
  private async fetchInflation(): Promise<InflationData | null> {
    const version = (await this.resolveLatestVersion(this.CPIH_DATASET)) ?? this.CPIH_VERSION;
    const base = `${this.baseUrl}/datasets/${this.CPIH_DATASET}/editions/time-series/versions/${version}`;
    try {
      const { data } = await axios.get(`${base}/dimensions/time/options`, {
        headers: { Accept: 'application/json' },
        timeout: 10000,
      });
      const months = (data?.items ?? [])
        .map((o) => o?.id ?? o?.option ?? o?.label)
        .filter((m): m is string => typeof m === 'string' && /^[a-z]{3}-\d{2}$/i.test(m));

      for (const aggregate of ['CP00', 'cpih1dim1A0']) {
        for (const periodId of months) {
          const obs = await this.fetchCpiObs(base, aggregate, periodId);
          const latest = obs[0];
          if (!latest) continue;
          const prevId = this.periodPriorYear(periodId);
          let cpih: number | null = null;
          if (prevId) {
            const prev = (await this.fetchCpiObs(base, aggregate, prevId))[0];
            if (prev && prev.value > 0) {
              cpih = this.round1(((latest.value - prev.value) / prev.value) * 100);
            }
          }
          if (cpih !== null) return { periodLabel: periodId, cpi: null, cpih };
        }
      }
      this.logger.warn(`CPIH: no usable observations for version ${version}`);
      return null;
    } catch (err) {
      this.logger.warn(`CPIH inflation fetch failed: ${err.message}`);
      return null;
    }
  }

  private async fetchCpiObs(base: string, aggregate: string, time: string): Promise<NormalizedObs[]> {
    const { data } = await axios.get(`${base}/observations`, {
      params: { aggregate, geography: 'K02000001', time },
      headers: { Accept: 'application/json' },
      timeout: 10000,
    });
    // Single-time responses omit the dimensions object, so the requested
    // period is the only sensible id for each observation value.
    const raw = Array.isArray(data?.observations) ? data.observations : [];
    const out: NormalizedObs[] = [];
    for (const o of raw) {
      const v = Number(o?.observation);
      if (Number.isFinite(v)) out.push({ id: o?.dimensions?.Time?.id ?? time, value: v });
    }
    return out;
  }

  private periodPriorYear(id: string): string | null {
    const m = /^([a-z]{3})-(\d{2})$/i.exec(id.trim());
    if (!m) return null;
    const yy = parseInt(m[2], 10);
    const full = yy <= 40 ? 2000 + yy : 1900 + yy;
    return `${m[1]}-${String((full - 1) % 100).padStart(2, '0')}`;
  }

  /**
   * Get market intelligence keyed by UK postcode sector (first 3-4 chars).
   * House prices use the England UKHPI series (no postcode-level HPI exists);
   * rents/CPIH are country-level.
   */
  async getMarketForPostcode(_postcode: string): Promise<MarketIntelligence> {
    return this.getMarketIntelligence('E92000001');
  }

  // ─── helpers ────────────────────────────────────────────────────────────

  private formatPeriod(date: string): string {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return String(date).substring(0, 7);
    const m = d.toLocaleString('en-GB', { month: 'short' });
    return `${m} ${d.getFullYear()}`;
  }

  private firstObservationValue(data: any): number | null {
    const first = data?.observations?.[0];
    if (!first) return null;
    const v = Number(first.observation);
    return Number.isFinite(v) && v > 0 ? v : null;
  }

  private normalizeObs(data: any, timeDim: string): NormalizedObs[] {
    const raw = Array.isArray(data?.observations) ? data.observations : [];
    const out: NormalizedObs[] = [];
    for (const o of raw) {
      const id = o?.dimensions?.[timeDim]?.id;
      const v = Number(o?.observation);
      if (typeof id === 'string' && Number.isFinite(v)) {
        out.push({ id, value: v });
      }
    }
    return out.sort((x, y) => {
      const a = this.parsePeriod(x.id);
      const b = this.parsePeriod(y.id);
      if (!a || !b) return 0;
      return a.y - b.y || a.m - b.m;
    });
  }

  private parsePeriod(id: string): { m: number; y: number } | null {
    const m = /^([a-z]{3})-(\d{2})$/i.exec(id.trim());
    if (!m) return null;
    const mm = this.MONTH_INDEX[m[1].toLowerCase()];
    if (!mm) return null;
    const yy = parseInt(m[2], 10);
    return { m: mm, y: yy <= 40 ? 2000 + yy : 1900 + yy };
  }

  private median(values: number[]): number {
    const sorted = [...values].sort((x, y) => x - y);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  private round1(n: number): number {
    return Math.round(n * 10) / 10;
  }
}