import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { chromium, Browser } from 'playwright';

export interface PortalListing {
  id: string;
  portal: string;
  title: string;
  address: string;
  postcode: string;
  price: number;
  priceFrequency: 'pw' | 'pm' | '';
  bedrooms: number;
  bathrooms: number;
  receptions: number;
  propertyType: string;
  description: string;
  images: string[];
  floorPlans?: string[];
  agentName: string;
  agentPhone: string;
  agentCompany?: string;
  agentEmail?: string;
  url: string;
  dateAdded: string;
  features: string[];
  epc?: string;
  councilTaxBand?: string;
  floorplan?: string;
  tenure?: string;
  parking?: string;
  furnished?: string;
  serviceCharge?: number;
  groundRent?: number;
  deposit?: number;
  holdingDeposit?: number;
  availabilityDate?: string;
  petFriendly?: boolean;
  evCharging?: boolean;
  garden?: boolean;
}

interface ScrapeOptions {
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  propertyType?: string;
  listingType?: 'rent' | 'sale';
  maxResults?: number;
  agencyId?: string;
  /** Restrict scraping to these portal keys only. When omitted, all portals run. */
  portals?: string[];
}

@Injectable()
export class PortalScraperAdapter {
  private readonly logger = new Logger(PortalScraperAdapter.name);
  private proxyCursor = 0;
  private proxies: string[] = [];
  private readonly CACHE_TTL = 3600;
  private readonly HEADERS = {
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-GB,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Cache-Control': 'max-age=0',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'Upgrade-Insecure-Requests': '1',
  };
  private readonly USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  ];

  constructor(
    @InjectRedis() private redis: Redis,
    private readonly config: ConfigService,
    @InjectDataSource() private readonly dataSource?: DataSource,
  ) {
    const proxyRaw = this.config.get<string>('SCRAPER_PROXY_URLS');
    this.proxies = proxyRaw
      ? proxyRaw
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .filter((p) => this.VALID_PROXY_SCHEMES.includes((this.parseProxy(p)?.protocol || '').toLowerCase()))
      : [];
    // Best-effort: top up with free proxy lists (datacenter IPs get blocked by portals).
    this.refreshProxies().catch((e) => this.logger.warn(`Free proxy refresh failed: ${e?.message}`));
  }

  private pick<T>(arr: T[]): T | undefined {
    return arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined;
  }

  private parseProxy(raw?: string): any {
    if (!raw) return undefined;
    try {
      const u = new URL(raw);
      return {
        protocol: u.protocol.replace(':', '') || 'http',
        host: u.hostname,
        port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
        auth: u.username ? `${u.username}:${u.password}` : undefined,
      };
    } catch {
      return undefined;
    }
  }

  async searchAllPortals(postcode: string, options?: ScrapeOptions): Promise<Record<string, any>> {
    const normalised = postcode.replace(/\s+/g, '').toUpperCase();
    const cacheKey = `portal:search:${normalised}:${JSON.stringify(options || {})}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for portal search: ${normalised}`);
      return JSON.parse(cached);
    }

    // Each scraper launches an isolated headless Chromium browser, so running all
    // portals at once blows past the pod's memory limit (OOMKilled). When a subset
    // is requested only those run, and the rest run with bounded concurrency.
    //
    // Default search surface = the core UK residential portals. The commercial and
    // rooms (SpareRoom) sources plus the region-specific (NG/SA/UAE/Kenya) scrapers
    // are OPT-IN ONLY: they never run on a default residential search. Commercial is
    // selected explicitly by choosing a commercial portal key; SpareRoom is driven
    // under the NextRoof brand and is surfaced through the same opt-in key.
    const all: Array<[string, () => Promise<any>]> = [
      ['rightmove', () => this.scrapeRightmove(postcode, options)],
      ['zoopla', () => this.scrapeZoopla(postcode, options)],
      ['onthemarket', () => this.scrapeOnTheMarket(postcode, options)],
      ['primelocation', () => this.scrapePrimeLocation(postcode, options)],
      ['openrent', () => this.scrapeOpenRent(postcode, options)],
      ['savills', () => this.scrapeSavills(postcode, options)],
      ['reedsrains', () => this.scrapeReedsRains(postcode, options)],
      ['yourmove', () => this.scrapeYourMove(postcode, options)],
      ['purplebricks', () => this.scrapePurplebricks(postcode, options)],
    ];

    const optIn: Array<[string, () => Promise<any>]> = [
      ['rightmove-commercial', () => this.scrapeRightmoveCommercial(postcode, options)],
      ['onthemarket-commercial', () => this.scrapeOnTheMarketCommercial(postcode, options)],
      ['primelocation-commercial', () => this.scrapePrimeLocationCommercial(postcode, options)],
      ['savills-commercial', () => this.scrapeSavillsCommercial(postcode, options)],
      ['knightfrank-commercial', () => this.scrapeKnightFrankCommercial(postcode, options)],
      ['spareroom', () => this.scrapeSpareRoom(postcode, options)],
    ];

    const filter = options?.portals && options.portals.length
      ? options.portals.map((p) => String(p).toLowerCase())
      : [];
    let wanted = all;
    if (filter.length) {
      wanted = all.filter(([key]) => filter.includes(key.toLowerCase()))
        .concat(optIn.filter(([key]) => filter.includes(key.toLowerCase())));
    }

    const settled: Record<string, { status: 'fulfilled' | 'rejected'; value?: any; reason?: any }> = {};
    const CONCURRENCY = 3;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, wanted.length) }, async () => {
      while (cursor < wanted.length) {
        const i = cursor++;
        const [key, fn] = wanted[i];
        try {
          settled[key] = { status: 'fulfilled', value: await fn() };
        } catch (error: any) {
          settled[key] = { status: 'rejected', reason: error };
        }
      }
    });
    await Promise.all(workers);

    const results: Record<string, any> = {};
    for (const [key] of wanted) {
      const r = settled[key];
      results[key] = r?.status === 'fulfilled'
        ? r.value
        : { success: false, error: r?.reason?.message || 'Failed' };
    }

    // ── DEDUP VISIBILITY: flag listings this agency already imported ──
    if (options?.agencyId && this.dataSource) {
      try {
        const urls: string[] = [];
        const refs: string[] = [];
        for (const key of Object.keys(results)) {
          const r: any = results[key];
          if (r?.success && Array.isArray(r.data)) {
            for (const l of r.data) {
              if (!l.url) continue;
              urls.push(String(l.url).split('?')[0]);
              const ref = (String(l.url).match(/-id-([a-z0-9]+)(?:[/?]|$)/i) || [])[1];
              if (ref) refs.push(ref);
            }
          }
        }
        if (urls.length) {
          const rows = await this.dataSource.query(
            `SELECT DISTINCT metadata->>'portalUrl' AS url, metadata->>'portalRef' AS ref FROM crm.properties
             WHERE "agencyId" = $1 AND "deletedAt" IS NULL
               AND ((metadata->>'portalUrl' = ANY($2)) OR (NULLIF(metadata->>'portalRef','') = ANY($3)))`,
            [options.agencyId, urls, refs],
          );
          const urlSet = new Set(rows.map((r: any) => String(r.url || '').split('?')[0]));
          const refSet = new Set(rows.map((r: any) => String(r.ref || '')));
          for (const key of Object.keys(results)) {
            const r: any = results[key];
            if (r?.success && Array.isArray(r.data)) {
              for (const l of r.data) {
                const ref = (String(l.url || '').match(/-id-([a-z0-9]+)(?:[/?]|$)/i) || [])[1] || '';
                l.imported = refSet.has(ref) || urlSet.has(String(l.url || '').split('?')[0]);
              }
            }
          }
        }
      } catch (e: any) {
        this.logger.warn(`Imported-flag lookup failed: ${e?.message}`);
      }
    }

    await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(results));
    return results;
  }

  async importFromUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    const normalised = url.toLowerCase();
    try {
      if (normalised.includes('rightmove.co.uk')) return await this.scrapeRightmoveUrl(url);
      if (normalised.includes('zoopla.co.uk')) return await this.scrapeZooplaUrl(url);
      if (normalised.includes('onthemarket.com')) return await this.scrapeOnTheMarketUrl(url);
      if (normalised.includes('primelocation.com')) return await this.scrapePrimeLocationUrl(url);
      if (normalised.includes('openrent.com')) return await this.scrapeOpenRentUrl(url);
      if (normalised.includes('foxtons.co.uk')) return await this.scrapeFoxtonsUrl(url);
      if (normalised.includes('winkworth.co.uk')) return await this.scrapeWinkworthUrl(url);
      if (normalised.includes('purplebricks.co.uk')) return await this.scrapePurplebricksUrl(url);
      if (normalised.includes('knightfrank.co.uk') || normalised.includes('knightfrank.com')) return await this.scrapeKnightFrankUrl(url);
      if (normalised.includes('hamptons.co.uk')) return await this.scrapeHamptonsUrl(url);
      if (normalised.includes('reedsrains.co.uk') || normalised.includes('your-move.co.uk')) {
        const rich = await this.enrichAgencyListing(url);
        if (rich.success && rich.listing) return { success: true, data: rich.listing };
        return { success: false, error: 'Could not scrape agency listing detail page' };
      }
      if (normalised.includes('commercial-property-') && normalised.includes('rightmove.co.uk')) return await this.scrapeRightmoveCommercialUrl(url);
      if (normalised.includes('commercial') && normalised.includes('onthemarket.com')) return await this.scrapeOnTheMarketCommercialUrl(url);
      if (normalised.includes('spareroom.co.uk')) return await this.scrapeSpareRoomUrl(url);
      return { success: false, error: 'Unsupported portal. Supported: Rightmove, Zoopla, OnTheMarket, PrimeLocation, OpenRent, SpareRoom' };
    } catch (error: any) {
      this.logger.error(`URL import failed: ${error.message}`);
      return { success: false, error: `Failed to scrape listing: ${error.message}` };
    }
  }

  private readonly VALID_PROXY_SCHEMES = ['http', 'https', 'socks5'];

  private async refreshProxies(): Promise<void> {
    const sources = [
      'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies.json',
      'https://api.proxyscrape.com/v4/free-proxy-list/get?request=get_proxies&proxy_format=protocolipport&format=text&timeout=5000',
    ];
    for (const src of sources) {
      try {
        const res = await (globalThis as any).fetch(src, { headers: { 'User-Agent': 'nextroof-scraper' } } as any);
        const txt = await res.text();
        let list: string[] = [];
        if (src.includes('proxies.json')) {
          const arr = JSON.parse(txt);
          list = (Array.isArray(arr) ? arr : [])
            .map((p: any) => `${p.type}://${p.host}:${p.port}`)
            .filter(Boolean);
        } else {
          list = txt
            .split('\n')
            .map((s: string) => s.trim())
            .filter(Boolean)
            .map((s) => (/^https?:\/\//i.test(s) ? s : `http://${s}`));
        }
        const valid = list.filter((p) => {
          const scheme = p.split('://')[0]?.toLowerCase();
          return this.VALID_PROXY_SCHEMES.includes(scheme);
        });
        if (valid.length) {
          this.proxies = this.proxies.concat(valid);
          this.logger.log(`Loaded ${valid.length} usable free proxies (total ${this.proxies.length})`);
          return;
        }
      } catch (e: any) {
        this.logger.warn(`Free proxy source ${src} failed: ${e?.message}`);
      }
    }
  }

  private pickProxy(): string | undefined {
    if (!this.proxies.length) return undefined;
    const p = this.proxies[this.proxyCursor % this.proxies.length];
    this.proxyCursor++;
    return p;
  }

  private toPlaywrightProxy(raw?: string): any {
    if (!raw) return undefined;
    const parsed = this.parseProxy(raw);
    if (!parsed) return undefined;
    if (!this.VALID_PROXY_SCHEMES.includes((parsed.protocol || '').toLowerCase())) return undefined;
    const cfg: any = { server: `${parsed.protocol}://${parsed.host}:${parsed.port}` };
    if (parsed.auth) {
      const [u, pw] = parsed.auth.split(':');
      cfg.username = u;
      cfg.password = pw;
    }
    return cfg;
  }

  private async launchBrowser(useProxy = true): Promise<Browser> {
    const proxy = useProxy ? this.toPlaywrightProxy(this.pickProxy()) : undefined;
    return chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
      proxy,
    });
  }

  private async withPage(url: string, attempts: number, fn: (page: any) => Promise<any>, useProxy = true): Promise<any> {
    let lastError: any;
    for (let i = 0; i < attempts; i++) {
      let browser: Browser | undefined;
      try {
        browser = await this.launchBrowser(useProxy);
        const context = await browser.newContext({
          userAgent:
            this.pick(this.USER_AGENTS) ||
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          viewport: { width: 1366, height: 768 },
          extraHTTPHeaders: { 'Accept-Language': 'en-GB,en;q=0.9' },
        });
        const page = await context.newPage();
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.waitForTimeout(5000);
          const html = await page.content();
          if (/Just a moment|checking your browser|Attention Required|enable JavaScript and cookies|Human Verification|Are you a human/i.test(html)) {
            await page.waitForTimeout(7000);
          }
          return await fn(page);
        } finally {
          await page.close();
          await context.close();
        }
      } catch (error: any) {
        lastError = error;
        this.logger.warn(`Fetch ${url} via ${this.pickProxy() || 'direct'} failed (attempt ${i + 1}/${attempts}): ${error?.message}`);
      } finally {
        if (browser) await browser.close().catch(() => {});
      }
    }
    throw lastError;
  }

  private async extractListingsFromPage(page: any): Promise<any[]> {
    return page.evaluate(() => {
      const out: any[] = [];
      const links = Array.from(document.querySelectorAll('a[href]'));
      for (const a of links as any[]) {
        const h = a.href || '';
        if (!/\/property\//i.test(h) || h.indexOf('#') > -1) continue;
        let node: any = a;
        let txt = '';
        for (let i = 0; i < 5 && node; i++) {
          txt = node.textContent || '';
          if (/[\u00A3]\s?[\d,]+/.test(txt)) break;
          node = node.parentElement;
        }
        const pm = txt.match(/[\u00A3]\s?[\d,]+/);
        if (!pm) continue;
        const img = node ? node.querySelector('img') : null;
        const beds = txt.match(/(\d+)\s*bed/i);
        const baths = txt.match(/(\d+)\s*bath/i);
        const recv = txt.match(/(\d+)\s*rece/i);
        const title =
          a.getAttribute('title') ||
          a.getAttribute('aria-label') ||
          (node ? (node.querySelector('h2,h3')?.textContent || '') : '') ||
          (a.textContent || '').trim();
        // Agent info: branch name + phone (most portals hide email behind contact forms)
        const telEl = node ? node.querySelector('a[href^="tel:"]') : null;
        const agentEl = node
          ? node.querySelector('.agent-name, .branch-name, .agency, [class*="agent"], [class*="branch"]')
          : null;
        out.push({
          url: h,
          price: pm[0],
          title: title.slice(0, 160),
          image: img ? img.getAttribute('src') || img.getAttribute('data-src') : null,
          beds: beds ? +beds[1] : 0,
          baths: baths ? +baths[1] : 0,
          receptions: recv ? +recv[1] : 0,
          agentPhone: telEl ? telEl.getAttribute('href').replace(/^tel:/, '').replace(/\s+/g, '') : '',
          agentName: agentEl ? agentEl.textContent.trim().slice(0, 120) : '',
        });
      }
      const seen = new Set();
      return out.filter((o: any) => {
        if (seen.has(o.url)) return false;
        seen.add(o.url);
        return true;
      });
    });
  }

  private async fetchListings(url: string, attempts = 4, useProxy = false): Promise<any[]> {
    // Agency-direct sources (ReedsRains, YourMove, Savills) serve datacenter IPs directly.
    return this.withPage(url, attempts, (page) => this.extractListingsFromPage(page), useProxy);
  }

  private async fetchHtmlRaw(url: string, attempts = 4, useProxy = true): Promise<string> {
    // Giants (Rightmove/Zoopla/OTM/etc.) require proxies to bypass bot challenges.
    return this.withPage(url, attempts, (page) => page.content(), useProxy);
  }

  private async fetchHtml(url: string): Promise<string> {
    // Headless Chromium is required to defeat portal bot challenges (Cloudflare, WAF).
    return this.fetchHtmlRaw(url);
  }

  private parsePrice(raw: string | number): number {
    if (typeof raw === 'number') return raw;
    if (!raw) return 0;
    const cleaned = String(raw).replace(/[^\d.]/g, '');
    return Math.round(Number(cleaned)) || 0;
  }

  private detectFrequency(raw: string): 'pw' | 'pm' | '' {
    if (!raw) return '';
    const lower = raw.toLowerCase();
    if (lower.includes('/week') || lower.includes('pw') || lower.includes('pcm')) return 'pw';
    if (lower.includes('/month') || lower.includes('pm')) return 'pm';
    return '';
  }

  private extractJsonFromHtml(html: string, patterns: RegExp[]): any {
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        try { return JSON.parse(match[1]); } catch { continue; }
      }
    }
    return null;
  }

  // === RIGHTMOVE ===

  async scrapeRightmove(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const params = new URLSearchParams({
      locationIdentifier: postcode,
      radius: '0.0',
      minPrice: String(options?.minPrice || 0),
      maxPrice: String(options?.maxPrice || 999999),
      minBedrooms: String(options?.bedrooms || 0),
      maxResults: String(options?.maxResults || 25),
    });
    const url = lt === 'rent'
      ? `https://www.rightmove.co.uk/property-to-rent/find.html?${params}`
      : `https://www.rightmove.co.uk/properties-for-sale/find.html?${params}`;
    try {
      const html = await this.fetchHtml(url);
      const model = this.extractJsonFromHtml(html, [
        /window\.jsonModel\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!model) return { success: false, data: [], error: 'Could not extract Rightmove data' };
      const properties = (model.properties || []).slice(0, options?.maxResults || 25);
      return { success: true, data: properties.map((p: any) => this.mapRightmoveProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`Rightmove scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeRightmoveUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const model = this.extractJsonFromHtml(html, [
        /window\.jsonModel\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!model) return { success: false, error: 'Could not extract Rightmove listing data' };
      const p = model.properties?.[0] || model.propertyData;
      if (!p) return { success: false, error: 'No property data found on page' };
      const listing = this.mapRightmoveProperty(p, 'rent');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private mapRightmoveProperty(p: any, listingType: string): PortalListing {
    const imgUrls: string[] = [];
    if (p.image?.url) imgUrls.push(p.image.url);
    if (p.image?.url2) imgUrls.push(p.image.url2);
    if (p.image?.url3) imgUrls.push(p.image.url3);
    if (p.image?.url4) imgUrls.push(p.image.url4);
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        const u = typeof img === 'string' ? img : img?.srcUrl || img?.url;
        if (u && !imgUrls.includes(u)) imgUrls.push(u);
      }
    }
    const priceRaw = p.price?.amount || p.price || 0;
    const freqRaw = p.price?.frequency || p.price?.period || '';
    return {
      id: `rightmove-${p.id || randomUUID().slice(0, 8)}`,
      portal: 'rightmove',
      title: p.displayAddress || p.address?.displayAddress || '',
      address: p.displayAddress || p.address?.displayAddress || '',
      postcode: p.address?.postcode || '',
      price: this.parsePrice(priceRaw),
      priceFrequency: freqRaw.includes('week') || freqRaw.includes('pw') ? 'pw' : freqRaw.includes('month') || freqRaw.includes('pm') ? 'pm' : listingType === 'rent' ? 'pm' : '',
      bedrooms: Number(p.bedrooms || 0),
      bathrooms: Number(p.bathrooms || 0),
      receptions: Number(p.receptions || 0),
      propertyType: p.propertySubType || p.propertyType || '',
      description: p.listings?.[0]?.customerBannerText || '',
      images: imgUrls.filter(Boolean),
      agentName: p.customer?.branchDisplayName || p.customer?.name || '',
      agentPhone: p.customer?.branchTelephone || '',
      url: p.propertyUrl ? `https://www.rightmove.co.uk${p.propertyUrl}` : '',
      dateAdded: p.listings?.[0]?.listedSince || '',
      features: [],
      epc: p.epc?.graphUrl ? 'available' : undefined,
    };
  }

  // === ZOOPLA ===

  async scrapeZoopla(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const params = new URLSearchParams({
      postcode,
      radius: '0.5',
      min_price: String(options?.minPrice || 0),
      max_price: String(options?.maxPrice || 999999),
      beds_min: String(options?.bedrooms || 0),
      page_size: String(options?.maxResults || 25),
    });
    const url = lt === 'rent'
      ? `https://www.zoopla.co.uk/to-rent/properties/?${params}`
      : `https://www.zoopla.co.uk/for-sale/properties/?${params}`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
        /window\.__NEXT_DATA__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!data) return { success: false, data: [], error: 'Could not extract Zoopla data' };
      const results = data?.props?.pageProps?.searchResult?.results
        || data?.props?.pageProps?.results?.listing
        || data?.props?.pageProps?.results
        || [];
      const items = Array.isArray(results) ? results : results?.regular || results?.featured || [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapZooplaProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`Zoopla scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeZooplaUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
      ]);
      if (!data) return { success: false, error: 'Could not extract Zoopla listing data' };
      const p = data?.props?.pageProps?.listing || data?.props?.pageProps?.initialData?.listing;
      if (!p) return { success: false, error: 'No property data found' };
      const listing = this.mapZooplaProperty(p, 'rent');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private mapZooplaProperty(p: any, listingType: string): PortalListing {
    const imgUrls: string[] = [];
    if (p.image_url) imgUrls.push(p.image_url);
    if (Array.isArray(p.image_urls)) imgUrls.push(...p.image_urls);
    if (p.media?.[0]?.image_url) imgUrls.push(p.media[0].image_url);
    if (Array.isArray(p.media)) {
      for (const m of p.media) { if (m.image_url && !imgUrls.includes(m.image_url)) imgUrls.push(m.image_url); }
    }
    const priceStr = p.price || p.rental_prices?.pcm || p.rental_prices?.pw || '';
    return {
      id: `zoopla-${p.listing_id || p.id || randomUUID().slice(0, 8)}`,
      portal: 'zoopla',
      title: p.title || p.display_address || '',
      address: p.display_address || p.address || '',
      postcode: p.postcode || '',
      price: this.parsePrice(priceStr),
      priceFrequency: listingType === 'rent'
        ? (p.rental_prices?.pw ? 'pw' : 'pm')
        : '',
      bedrooms: Number(p.bedrooms || 0),
      bathrooms: Number(p.bathrooms || 0),
      receptions: Number(p.reception_rooms || 0),
      propertyType: p.property_type || p.property_sub_type || '',
      description: p.description || '',
      images: imgUrls.filter(Boolean),
      agentName: p.agent_name || p.brand_name || '',
      agentPhone: p.agent_phone || '',
      url: p.detail_url ? `https://www.zoopla.co.uk${p.detail_url}` : '',
      dateAdded: p.listing_update_date || p.first_published_date || '',
      features: p.features || [],
      epc: p.epc_graph_url ? 'available' : undefined,
    };
  }

  // === ONTHEMARKET ===

  async scrapeOnTheMarket(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const params = new URLSearchParams({
      location: postcode,
      radius: '0.5',
      minPrice: String(options?.minPrice || 0),
      maxPrice: String(options?.maxPrice || 999999),
      minBedrooms: String(options?.bedrooms || 0),
    });
    const url = lt === 'rent'
      ? `https://www.onthemarket.com/to-rent/properties/?${params}`
      : `https://www.onthemarket.com/for-sale/properties/?${params}`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /<script[^>]*>\s*window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!data) return { success: false, data: [], error: 'Could not extract OnTheMarket data' };
      const results = data?.props?.pageProps?.searchResults?.properties
        || data?.props?.pageProps?.results
        || data?.properties
        || [];
      const items = Array.isArray(results) ? results : [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapOnTheMarketProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`OnTheMarket scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeOnTheMarketUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!data) return { success: false, error: 'Could not extract OnTheMarket listing data' };
      const p = data?.props?.pageProps?.listing || data?.props?.pageProps?.initialData?.listing;
      if (!p) return { success: false, error: 'No property data found' };
      const listing = this.mapOnTheMarketProperty(p, 'rent');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private mapOnTheMarketProperty(p: any, listingType: string): PortalListing {
    const imgUrls: string[] = [];
    if (p.image) imgUrls.push(p.image);
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        const u = typeof img === 'string' ? img : img?.url || img?.src;
        if (u && !imgUrls.includes(u)) imgUrls.push(u);
      }
    }
    if (p.media?.images) {
      for (const img of p.media.images) { if (img?.src && !imgUrls.includes(img.src)) imgUrls.push(img.src); }
    }
    const priceRaw = p.price || p.askingPrice || 0;
    return {
      id: `onthemarket-${p.id || p.propertyId || randomUUID().slice(0, 8)}`,
      portal: 'onthemarket',
      title: p.title || p.address?.label || '',
      address: p.address?.label || p.displayAddress || '',
      postcode: p.address?.postcode || '',
      price: this.parsePrice(priceRaw),
      priceFrequency: listingType === 'rent' ? 'pm' : '',
      bedrooms: Number(p.bedrooms || p.numBedrooms || 0),
      bathrooms: Number(p.bathrooms || p.numBathrooms || 0),
      receptions: Number(p.receptions || p.numReceptions || 0),
      propertyType: p.propertyType || p.propertySubType || '',
      description: p.summary || p.description || '',
      images: imgUrls.filter(Boolean),
      agentName: p.agent?.name || p.branchName || '',
      agentPhone: p.agent?.telephone || '',
      url: p.url ? (p.url.startsWith('http') ? p.url : `https://www.onthemarket.com${p.url}`) : '',
      dateAdded: p.addedOrReduced || '',
      features: p.features || [],
      epc: p.epc?.graphUrl ? 'available' : undefined,
    };
  }

  // === PRIMELOCATION ===

  async scrapePrimeLocation(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const searchType = lt === 'rent' ? 'residential-to-rent' : 'residential-for-sale';
    const url = `https://www.primelocation.com/property-for-sale/${encodeURIComponent(postcode)}?searchType=${searchType}&beds_min=${options?.bedrooms || 0}`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /"listings"\s*:\s*(\[[\s\S]*?\])\s*[,}]/,
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      ]);
      const items = Array.isArray(data) ? data : data?.listings || data?.results || [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapPrimeLocationProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`PrimeLocation scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapePrimeLocationUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      ]);
      if (!data) return { success: false, error: 'Could not extract PrimeLocation listing data' };
      const p = data?.property || data?.listing || data;
      if (!p) return { success: false, error: 'No property data found' };
      const listing = this.mapPrimeLocationProperty(p, 'sale');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private mapPrimeLocationProperty(p: any, listingType: string): PortalListing {
    const imgUrls: string[] = [];
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        const u = typeof img === 'string' ? img : img?.url || img?.src || img?.large;
        if (u && !imgUrls.includes(u)) imgUrls.push(u);
      }
    }
    if (p.media?.images) {
      for (const img of p.media.images) { if (img?.src && !imgUrls.includes(img.src)) imgUrls.push(img.src); }
    }
    return {
      id: `primelocation-${p.id || randomUUID().slice(0, 8)}`,
      portal: 'primelocation',
      title: p.title || p.displayAddress || '',
      address: p.displayAddress || p.address || '',
      postcode: p.postcode || '',
      price: this.parsePrice(p.price || p.askingPrice || 0),
      priceFrequency: listingType === 'rent' ? 'pm' : '',
      bedrooms: Number(p.bedrooms || p.numBedrooms || 0),
      bathrooms: Number(p.bathrooms || p.numBathrooms || 0),
      receptions: Number(p.receptions || p.numReceptions || 0),
      propertyType: p.propertyType || p.type || '',
      description: p.description || p.summary || '',
      images: imgUrls.filter(Boolean),
      agentName: p.agent?.name || p.branchName || '',
      agentPhone: p.agent?.telephone || '',
      url: p.url || '',
      dateAdded: p.listedAt || p.addedAt || '',
      features: p.features || [],
    };
  }

  // === OPENRENT ===

  async scrapeOpenRent(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const url = `https://www.openrent.com/properties-to-rent/${encodeURIComponent(postcode.replace(/\s+/g, '-'))}?bedrooms=${options?.bedrooms || 0}&prices_min=${options?.minPrice || 0}&prices_max=${options?.maxPrice || 999999}`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /window\.__NEXT_DATA__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /"properties"\s*:\s*(\[[\s\S]*?\])\s*[,}]/,
        /"listings"\s*:\s*(\[[\s\S]*?\])\s*[,}]/,
      ]);
      const items = Array.isArray(data) ? data : data?.properties || data?.listings || [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapOpenRentProperty(p)) };
    } catch (error: any) {
      this.logger.warn(`OpenRent scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeOpenRentUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /window\.__NEXT_DATA__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      ]);
      if (!data) return { success: false, error: 'Could not extract OpenRent listing data' };
      const p = data?.property || data?.listing || data?.props?.pageProps?.property || data;
      if (!p) return { success: false, error: 'No property data found' };
      const listing = this.mapOpenRentProperty(p);
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  private mapOpenRentProperty(p: any): PortalListing {
    const imgUrls: string[] = [];
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        const u = typeof img === 'string' ? img : img?.url || img?.src;
        if (u && !imgUrls.includes(u)) imgUrls.push(u);
      }
    }
    if (p.photos) {
      for (const img of p.photos) { if (img?.url && !imgUrls.includes(img.url)) imgUrls.push(img.url); }
    }
    return {
      id: `openrent-${p.id || randomUUID().slice(0, 8)}`,
      portal: 'openrent',
      title: p.title || '',
      address: p.address || p.displayAddress || '',
      postcode: p.postcode || '',
      price: this.parsePrice(p.price || p.rent || 0),
      priceFrequency: 'pm',
      bedrooms: Number(p.bedrooms || 0),
      bathrooms: Number(p.bathrooms || 0),
      receptions: Number(p.receptions || 0),
      propertyType: p.propertyType || p.type || '',
      description: p.description || p.summary || '',
      images: imgUrls.filter(Boolean),
      floorPlans: [
        ...(p.floorplan ? [p.floorplan] : []),
        ...imgUrls.filter((u: string) => /floor-?plan/i.test(u)),
      ].filter(Boolean),
      agentName: p.landlord?.name || p.agentName || '',
      agentPhone: p.landlord?.phone || p.phone || '',
      url: p.url || '',
      dateAdded: p.listedAt || p.created || '',
      features: p.features || [],
    };
  }

  // === RIGHTMOVE COMMERCIAL ===
  async scrapeRightmoveCommercial(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'sale';
    const params = new URLSearchParams({
      locationIdentifier: postcode,
      radius: '0.0',
      minPrice: String(options?.minPrice || 0),
      maxPrice: String(options?.maxPrice || 999999),
      maxResults: String(options?.maxResults || 25),
    });
    const url = lt === 'rent'
      ? `https://www.rightmove.co.uk/commercial-property-to-let/find.html?${params}`
      : `https://www.rightmove.co.uk/commercial-property-for-sale/find.html?${params}`;
    try {
      const html = await this.fetchHtml(url);
      const model = this.extractJsonFromHtml(html, [
        /window\.jsonModel\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!model) return { success: false, data: [], error: 'Could not extract Rightmove Commercial data' };
      const properties = (model.properties || []).slice(0, options?.maxResults || 25);
      return { success: true, data: properties.map((p: any) => this.mapRightmoveProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`Rightmove Commercial scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeRightmoveCommercialUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const model = this.extractJsonFromHtml(html, [
        /window\.jsonModel\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!model) return { success: false, error: 'Could not extract Rightmove Commercial listing data' };
      const p = model.properties?.[0] || model.propertyData;
      if (!p) return { success: false, error: 'No property data found on page' };
      const listing = this.mapRightmoveProperty(p, 'sale');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // === ONTHEMARKET COMMERCIAL ===
  async scrapeOnTheMarketCommercial(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'sale';
    const params = new URLSearchParams({
      location: postcode,
      radius: '0.5',
      minPrice: String(options?.minPrice || 0),
      maxPrice: String(options?.maxPrice || 999999),
    });
    const url = lt === 'rent'
      ? `https://www.onthemarket.com/commercial-property-to-let/properties/?${params}`
      : `https://www.onthemarket.com/commercial-property-for-sale/properties/?${params}`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!data) return { success: false, data: [], error: 'Could not extract OnTheMarket Commercial data' };
      const results = data?.props?.pageProps?.searchResults?.properties
        || data?.props?.pageProps?.results
        || data?.properties
        || [];
      const items = Array.isArray(results) ? results : [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapOnTheMarketProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`OnTheMarket Commercial scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  async scrapeOnTheMarketCommercialUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/,
        /window\.__PRELOADED_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
      ]);
      if (!data) return { success: false, error: 'Could not extract OnTheMarket Commercial listing data' };
      const p = data?.props?.pageProps?.listing || data?.props?.pageProps?.initialData?.listing;
      if (!p) return { success: false, error: 'No property data found' };
      const listing = this.mapOnTheMarketProperty(p, 'sale');
      listing.url = url;
      return { success: true, data: listing };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  // === PRIMELOCATION COMMERCIAL ===
  async scrapePrimeLocationCommercial(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'sale';
    const searchType = lt === 'rent' ? 'commercial-to-let' : 'commercial-for-sale';
    const outcode = String(postcode || '').replace(/\s+/g, '').toUpperCase();
    const url = `https://www.primelocation.com/${searchType}/${encodeURIComponent(outcode)}?beds_min=0`;
    try {
      const html = await this.fetchHtml(url);
      const data = this.extractJsonFromHtml(html, [
        /window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\});\s*<\/script>/,
        /"listings"\s*:\s*(\[[\s\S]*?\])\s*[,}]/,
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      ]);
      const items = Array.isArray(data) ? data : data?.listings || data?.results || [];
      return { success: true, data: items.slice(0, options?.maxResults || 25).map((p: any) => this.mapPrimeLocationProperty(p, lt)) };
    } catch (error: any) {
      this.logger.warn(`PrimeLocation Commercial scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }

  // === SAVILLS COMMERCIAL (agency-direct fallback) ===
  async scrapeSavillsCommercial(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'sale';
    const outcode = String(postcode || '').split(/\s+/)[0].toUpperCase();
    const tenure = lt === 'rent' ? 'GRS_T_B' : 'GRS_T_S';
    const url = `https://search.savills.com/list?SearchList=Id_46001+Category_RegionCountyCountry&Tenure=${tenure}&SortOrder=SO_PCDD&Currency=GBP&Category=GRS_CAT_COM&Shapes=${encodeURIComponent(outcode)}`;
    return this.scrapeGenericAgency('savills-commercial', 'Savills Commercial', /\/properties\//i, [url], lt, options?.maxResults);
  }

  // === KNIGHT FRANK COMMERCIAL (agency-direct fallback) ===
  async scrapeKnightFrankCommercial(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'sale';
    const outcode = String(postcode || '').replace(/\s+/g, '').toUpperCase();
    const path = lt === 'rent' ? 'commercial-property/lettings' : 'commercial-property/sales';
    const url = `https://www.knightfrank.co.uk/${path}/${encodeURIComponent(outcode)}`;
    const url2 = `https://www.knightfrank.co.uk/commercial/search/${encodeURIComponent(outcode)}`;
    return this.scrapeGenericAgency('knightfrank-commercial', 'Knight Frank Commercial', /\/properties\//i, [url, url2], lt, options?.maxResults);
  }

  // === SPAREROOM (rooms / flat-shares) ===
  /**
   * SpareRoom is a rooms & flat-shares portal. Listing detail (exact address,
   * landlord contact) is gated behind a free login, so we only capture the
   * public search-card level: rent, room type, availability, area (outcode)
   * and the original listing URL. NextRoof persists the original URL so an
   * admin can open it for the full detail. Area-based (like agency-direct
   * sources), so we resolve the postcode to its town/district first.
   */
  async scrapeSpareRoom(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    if (lt !== 'rent') return { success: false, data: [], error: 'SpareRoom only exposes rooms to rent' };
    const area = String(postcode || '').trim();
    // SpareRoom routes by town/area slug, NOT postcode. Resolve the postcode to
    // a town/district first (the design intent in the comment) so "M1" actually
    // hits /flatshare/manchester instead of the invalid /flatshare/m1.
    const townSlug = await this.spareRoomSlug(area);
    const areaSlug = area.toLowerCase().replace(/\s+/g, '-');
    const candidates: string[] = [];
    if (townSlug) {
      candidates.push(`https://www.spareroom.co.uk/flatshare/${encodeURIComponent(townSlug)}`);
      candidates.push(`https://www.spareroom.co.uk/flatshare/${encodeURIComponent(townSlug)}?max=25`);
    }
    if (areaSlug && areaSlug !== townSlug) {
      candidates.push(`https://www.spareroom.co.uk/flatshare/${encodeURIComponent(areaSlug)}`);
    }
    // Legacy search with free text terms
    candidates.push(`https://www.spareroom.co.uk/flatshare/search.pl?search_term=${encodeURIComponent(area)}&max=25`);

    for (const url of candidates) {
      try {
        const raw = await this.withPage(url, 2, (page) => this.extractSpareRoomLinks(page), false);
        if (raw.length) return { success: true, data: this.mapSpareRoomItems(raw, lt).slice(0, options?.maxResults || 25) };
      } catch (error: any) {
        this.logger.warn(`SpareRoom scrape failed (${url}): ${error.message}`);
      }
    }
    return { success: false, data: [], error: 'SpareRoom returned no public search results for this area (details are login-gated)' };
  }

  /** Resolve a UK postcode/outcode (or named area) to a SpareRoom town slug. */
  private async spareRoomSlug(input: string): Promise<string | null> {
    const raw = String(input || '').trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    // Direct named town/city
    if (/^[a-z.' -]+$/.test(lower) && !/\d/.test(raw)) {
      const t = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (t.length >= 3) return t;
    }
    // Resolve the postcode/outcode to a town/district via Postcodes.io
    try {
      const geo = await this.geocodePostcode(raw);
      const cand = String(geo.town || geo.district || '').split(',')[0].trim();
      if (cand && cand.length >= 3) {
        return cand.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      }
    } catch { /* fall through to the outcode map */ }
    // Outcode prefix → town map (mirrors the Purplebricks slug resolution)
    const out = raw.replace(/\s+/g, '').match(/^([a-z]{1,2})/i);
    const prefix = (out ? out[1] : lower).toLowerCase();
    const townMap: Record<string, string> = {
      m: 'manchester', cv: 'coventry', b: 'birmingham', ls: 'leeds', l: 'liverpool',
      bs: 'bristol', s: 'sheffield', g: 'glasgow', eh: 'edinburgh', ne: 'newcastle-upon-tyne',
      ng: 'nottingham', le: 'leicester', bn: 'brighton-and-hove', cf: 'cardiff',
      bd: 'bradford', hd: 'huddersfield', tf: 'telford', wa: 'warrington', sl: 'slough',
      n: 'london', sw: 'london', w: 'london', se: 'london', ec: 'london', e: 'london',
      cr: 'london', tw: 'london', en: 'london', ha: 'london', br: 'london', da: 'london',
      kt: 'london', sm: 'london', ig: 'london', rm: 'london',
    };
    return townMap[prefix] || null;
  }

  /** Extract room search-card anchors (SpareRoom cards anchor to /flatshare/... /rooms/...). */
  private async extractSpareRoomLinks(page: any): Promise<any[]> {
    return page.evaluate(() => {
      const out: any[] = [];
      const seen = new Set<string>();
      const links = Array.from(document.querySelectorAll('a[href]')) as HTMLAnchorElement[];
      // SpareRoom room URLs are /flatshare/{region}/{area}/{id} (e.g.
      // /flatshare/greater_manchester/rusholme/15609399). The id is the trailing
      // all-numeric path segment. Area/pagination links (no trailing numeric id)
      // are correctly skipped. Mirrors the newer markup, not the old
      // "/flatshare/{slug}-{id}" format.
      const roomRe = /\/(?:flatshare|rooms)\/(?!search|browse|notifications|messaging|login|register|account|help)(?:[a-z0-9_]+)(?:\/[a-z0-9_]+)*\/(\d+)(?:\/|$)/i;
      for (const a of links) {
        const h = (a.href || '').split('#')[0].split('?')[0];
        const m = h.match(roomRe);
        if (!m) continue;
        const id = m[1];
        const card = a.closest('li, article, div[class*="listing"], div[class*="result"]') || a;
        const txt = (card.textContent || '').replace(/\s+/g, ' ').trim();
        const priceM = txt.match(/£\s?([\d,.]+)/);
        if (!priceM) continue;
        const freqM = txt.match(/(per week|weekly|pw|per month|monthly|pcm|pppw|pppm)/i);
        const img = card.querySelector('img');
        const imgSrc = img ? (img.getAttribute('src') || img.getAttribute('data-src') || '') : '';
        const title = (card.querySelector('h2, h3, [class*="title"]')?.textContent || a.getAttribute('aria-label') || txt).replace(/\s+/g, ' ').trim().slice(0, 160);
        const pcM = txt.match(/\b([A-Z]{1,2}\d[A-Z\d]?)\b/);
        const perMonth = /per month|monthly|pcm|pppm/i.test(freqM ? freqM[1] : '');
        const perWeek = /per week|weekly|pw|pppw/i.test(freqM ? freqM[1] : '');
        if (seen.has(h)) continue;
        seen.add(h);
        out.push({
          url: h,
          id,
          price: priceM ? parseInt(priceM[1].replace(/,/g, ''), 10) || 0 : 0,
          priceText: `£${priceM ? priceM[1] : ''} /${perWeek ? 'week' : perMonth ? 'month' : ''}`,
          postcode: pcM ? pcM[1].toUpperCase() : '',
          address: title,
          title,
          image: imgSrc,
          description: txt.slice(0, 240),
          perWeek,
        });
      }
      return out.slice(0, 80);
    });
  }

  private mapSpareRoomItems(items: any[], listingType: string): PortalListing[] {
    return items.map((it: any) => ({
      id: `spareroom-${it.id || randomUUID().slice(0, 10)}`,
      portal: 'spareroom',
      title: it.title || 'Room to rent',
      address: it.address || it.title || '',
      postcode: it.postcode || '',
      price: it.price || 0,
      priceFrequency: it.perWeek ? 'pw' : 'pm',
      bedrooms: 1,
      bathrooms: 1,
      receptions: 0,
      propertyType: 'room',
      description: it.description || '',
      images: it.image ? [it.image] : [],
      floorPlans: [],
      agentName: '',
      agentPhone: '',
      agentCompany: 'SpareRoom',
      agentEmail: '',
      url: it.url,
      dateAdded: '',
      features: ['Shared accommodation'],
    }));
  }

  async scrapeSpareRoomUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const data = await this.withPage(url, 2, (page) =>
        page.evaluate(() => {
          const body = (document.body?.textContent || '').replace(/\s+/g, ' ').trim();
          const h1 = (document.querySelector('h1')?.textContent || '').trim();
          const priceM = body.match(/£\s?([\d,.]+)/);
          const freqM = body.match(/(per week|weekly|pw|per month|monthly|pcm|pppw|pppm)/i);
          const imgs = Array.from(document.querySelectorAll('img[src], img[data-src]'))
            .map((i: any) => i.getAttribute('src') || i.getAttribute('data-src') || '')
            .filter((s: string) => /^https?:/.test(s));
          const perWeek = /per week|weekly|pw|pppw/i.test(freqM ? freqM[1] : '');
          return {
            title: h1 || 'Room to rent',
            address: h1 || '',
            postcode: (body.match(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})?\b/) || [])[0] || '',
            price: priceM ? parseInt(priceM[1].replace(/,/g, ''), 10) || 0 : 0,
            priceFrequency: perWeek ? 'pw' : 'pm',
            bedrooms: 1,
            bathrooms: 1,
            propertyType: 'room',
            description: body.slice(0, 300),
            images: [...new Set(imgs)],
            url,
          };
        }),
      );
      const listing = this.toPortalListing('spareroom', { ...data, agentCompany: 'SpareRoom', agentName: 'SpareRoom' });
      if (!listing || !listing.title) return { success: false, error: 'Could not extract SpareRoom listing data' };
      return { success: true, data: listing };
    } catch (e: any) {
      return { success: false, error: e?.message };
    }
  }

  // === GENERIC DOM-LINK EXTRACTOR (for new agency-direct sources) ===
  /** Extract listing anchors whose href matches a matcher and whose label carries a price. */
  private async extractLinksFromPage(page: any, hrefRe: RegExp): Promise<any[]> {
    return page.evaluate((re: string) => {
      const out: any[] = [];
      const rx = new RegExp(re, 'i');
      const links = Array.from(document.querySelectorAll('a[href]')) as HTMLAnchorElement[];
      for (const a of links) {
        const h = a.href || '';
        if (!rx.test(h) || h.indexOf('#') > -1) continue;
        let node: any = a;
        let txt = '';
        for (let i = 0; i < 6 && node; i++) {
          txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
          if (/(\u00A3|USD|EUR|NGN|GHS|KSh|AED)\s?[\d.,]+/.test(txt)) break;
          node = node.parentElement;
        }
        const title =
          a.getAttribute('title') ||
          a.getAttribute('aria-label') ||
          (node ? (node.querySelector('h2,h3,h4,span[class*="title"]')?.textContent || '') : '') ||
          txt;
        const img = node ? node.querySelector('img[src], img[data-src]') : null;
        const telEl = node ? node.querySelector('a[href^="tel:"]') : null;
        const agentEl = node
          ? node.querySelector('.agent-name, .branch-name, .agency, [class*="agent"], [class*="branch"]')
          : null;
        out.push({
          url: h,
          price: txt,
          title: (title || '').trim().slice(0, 160),
          image: img ? img.getAttribute('src') || img.getAttribute('data-src') : null,
          agentPhone: telEl ? (telEl.getAttribute('href') || '').replace(/^tel:/, '').replace(/\s+/g, '') : '',
          agentName: agentEl ? (agentEl.textContent || '').trim().slice(0, 120) : '',
        });
      }
      const seen = new Set<string>();
      return out.filter((o: any) => {
        if (seen.has(o.url)) return false;
        seen.add(o.url);
        return true;
      });
    }, hrefRe.toString().replace(/^\//, '').replace(/\/i$/, ''));
  }

  /** Generic DOM scraping for agency-direct sources: try each candidate URL, extract list links. */
  private async scrapeGenericAgency(
    portal: string,
    company: string,
    hrefRe: RegExp,
    candidates: string[],
    listingType: string,
    maxResults?: number,
  ): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    let lastError = '';
    for (const url of candidates) {
      try {
        const raw = await this.withPage(url, 3, (page) => this.extractLinksFromPage(page, hrefRe), false);
        if (raw.length) {
          const capped = maxResults && maxResults > 0 ? raw.slice(0, maxResults) : raw;
          const data = capped.map((it) => this.mapAgencyItem({ ...it, beds: 0, baths: 0, receptions: 0 }, portal, listingType));
          // Override agent company to the real brand for these new sources.
          for (const d of data) { d.agentCompany = company; if (!d.agentName) d.agentName = company; }
          return { success: true, data };
        }
        lastError = `No listings from ${url}`;
      } catch (error: any) {
        lastError = error?.message;
      }
    }
    return { success: false, data: [], error: lastError };
  }

  // === FOXTONS ===
  async scrapeFoxtons(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const area = postcode.toUpperCase().replace(/\s+/g, '');
    const url = lt === 'rent'
      ? `https://www.foxtons.co.uk/property-to-rent/${area}`
      : `https://www.foxtons.co.uk/properties-for-sale/${area}`;
    return this.scrapeGenericAgency('foxtons', 'Foxtons', /\/property\//i, [url], lt, options?.maxResults);
  }
  async scrapeFoxtonsUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const data = await this.withPage(url, 3, (page) => {
        return page.evaluate(() => {
          const ld: any[] = [];
          for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
            try { ld.push(JSON.parse((s as any).textContent || '')); } catch { /* ignore */ }
          }
          const flat = ld.flat(Infinity).find((n: any) => n && typeof n === 'object' && (n['@type'] === 'Product' || n['@type'] === 'Residence'));
          const body = document.body?.textContent || '';
          const bedsM = body.match(/(\d+)\s*bed/i);
          const bathM = body.match(/(\d+)\s*bath/i);
          const imgSrcs = Array.from(document.querySelectorAll('img[src]'))
            .map((i: any) => i.getAttribute('src') || '')
            .filter((s: string) => /^https?:/.test(s));
          const h1 = (document.querySelector('h1')?.textContent || '').trim();
          return {
            title: flat?.name || h1,
            address: flat?.name || h1,
            postcode: '',
            price: flat?.offers?.price || flat?.price || 0,
            bedrooms: bedsM ? +bedsM[1] : Number(flat?.numberOfRooms || 0),
            bathrooms: bathM ? +bathM[1] : 0,
            propertyType: flat?.category || '',
            description: flat?.description || '',
            images: [...new Set(imgSrcs)],
            agentName: 'Foxtons',
            url,
            features: [],
          };
        });
      });
      const listing = this.toPortalListing('foxtons', data);
      if (!listing) return { success: false, error: 'Could not extract Foxtons listing data' };
      return { success: true, data: listing };
    } catch (e: any) {
      return { success: false, error: e?.message };
    }
  }

  // === WINKWORTH ===
  async scrapeWinkworth(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const outcode = postcode.toUpperCase().replace(/\s+/g, '').split(/[A-Za-z]*$/)[0] || postcode.toUpperCase().replace(/\s+/g, '');
    const path = lt === 'rent' ? 'letting' : 'sales';
    const url = `https://www.winkworth.co.uk/${path}/${encodeURIComponent(postcode)}`;
    const url2 = outcode ? `https://www.winkworth.co.uk/${path}/${encodeURIComponent(outcode)}` : url;
    return this.scrapeGenericAgency('winkworth', 'Winkworth', /\/properties\/|\/letting\/|\/sales\//i, [url, url2], lt, options?.maxResults);
  }
  async scrapeWinkworthUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    return this.scrapeAgencyDetailGeneric('winkworth', 'Winkworth', url);
  }

  // === PURPLEBRICKS ===
  /** Purplebricks search pages are client-rendered and route by town/region slug
   *  (not postcode). Map common UK postcode outcodes / named areas to the town
   *  slug so the import form's "postcode / area" text still yields a valid page. */
  private purplebricksSlug(input: string): string | null {
    const raw = String(input || '').trim();
    if (!raw) return null;
    const lower = raw.toLowerCase();
    // Direct named town/city
    const named = /^[a-z.' -]+$/.test(lower) && !/\d/.test(raw);
    if (named) {
      const town = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      if (town.length >= 3) return town;
    }
    // UK postcode / outcode → town
    const out = lower.replace(/\s+/g, '').match(/^([a-z]{1,2})/i);
    const prefix = (out ? out[1] : lower).toLowerCase();
    const townMap: Record<string, string> = {
      m: 'manchester', cv: 'coventry', b: 'birmingham', ls: 'leeds', l: 'liverpool',
      bs: 'bristol', s: 'sheffield', g: 'glasgow', eh: 'edinburgh', ne: 'newcastle-upon-tyne',
      ng: 'nottingham', le: 'leicester', bn: 'brighton-and-hove', cf: 'cardiff',
      bd: 'bradford', hd: 'huddersfield', tf: 'telford', wa: 'warrington', sl: 'slough',
      n: 'london', sw: 'london', w: 'london', se: 'london', ec: 'london', e: 'london',
      cr: 'london', tw: 'london', en: 'london', ha: 'london', br: 'london', da: 'london',
      kt: 'london', sm: 'london', ig: 'london', rm: 'london',
    };
    if (townMap[prefix]) return townMap[prefix];
    // outcode that happens to match a town directly (e.g. "cv21" → coventry handled above)
    return null;
  }

  async scrapePurplebricks(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const max = options?.maxResults || 25;
    const slug = this.purplebricksSlug(postcode);
    if (!slug) return { success: false, data: [], error: 'Purplebricks needs a town/area (postcode outcode not supported)' };
    const path = lt === 'rent' ? 'property-to-rent' : 'property-for-sale';
    const url = `https://www.purplebricks.co.uk/search/${path}/${slug}`;
    const hrefRe = new RegExp(`/search/${path}/[a-z0-9-]+-\\d+$|/${path}/[a-z0-9-]+-\\d+$`, 'i');
    try {
      const cardData = await this.withPage(url, 2, async (page) => {
        // Dismiss the cookie-consent overlay so it doesn't pollute/anchor extraction.
        await page.evaluate(() => {
          const buttons = Array.from(document.querySelectorAll('button'));
          for (const b of buttons) {
            const t = (b.textContent || '').trim().toLowerCase();
            if (t === 'accept' || /allow all/i.test(t) || /accept all/i.test(t)) { b.click(); return; }
          }
        }).catch(() => {});
        await page.waitForTimeout(1500);
        return page.evaluate((re, listType) => {
          const num = (s: any) => Math.round(Number(String(s || '').replace(/[^\d.]/g, ''))) || 0;
          const out: any[] = [];
          const seen = new Set<string>();
          const anchors = Array.from(document.querySelectorAll('a[href]'));
          const rx = new RegExp(re, 'i');
          for (const a of anchors as any[]) {
            const h = (a.href || '').split('#')[0];
            if (!rx.test(h) || seen.has(h)) continue;
            const txt = (a.textContent || '').replace(/\s+/g, ' ').trim();
            const img = a.querySelector('img');
            const imgSrc = img ? (img.getAttribute('src') || img.getAttribute('data-src') || '') : '';
            const priceM = txt.match(/£\s?([\d,.]+)/);
            const freqM = txt.match(/(monthly|per month|pcm|weekly|per week|pw|month)/i);
            const pcM = txt.match(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/);
            const bedsM = txt.match(/(\d+)\s*bed(?:room)?s?\b/i);
            const typeSlug = (h.match(/-(?:for-)?(rent|sale)\/([\w-]+)-\d+$/) || [])[2] || '';
            // address = text between price/frequency and the postcode
            let address = txt;
            const pcIdx = pcM && txt.indexOf(pcM[0]);
            if (pcIdx > -1) address = txt.slice(0, pcIdx).replace(/£[\d,.]+|monthly|per month|weekly|per week|pcm|pw|month/gi, '').replace(/[|,•]+/g, ',').replace(/\s{2,}/g, ' ').replace(/^[^A-Za-z]*/, '').trim();
            const postcode = pcM ? (pcM[1] + pcM[2]).toUpperCase() : '';
            const title = (bedsM ? `${bedsM[0]} bedroom` : '') + (typeSlug ? ` ${typeSlug.replace(/-/g, ' ')}` : '');
            seen.add(h);
            out.push({
              url: h,
              price: priceM ? num(priceM[1]) : 0,
              priceText: (priceM?.[0] || '') + (freqM ? ' /' + freqM[1] : ''),
              postcode,
              address: address || h,
              beds: bedsM ? +bedsM[1] : 0,
              title: title.trim(),
              image: imgSrc,
              description: txt.slice(0, 200),
            });
          }
          return out.slice(0, max);
        }, hrefRe.source, lt);
      }, false);
      if (!cardData || !cardData.length) return { success: false, data: [], error: 'No Purplebricks listings found for this area' };
      const mapTitle = (t: string, a: string) => t || a;
      const data = cardData.map((it: any) => ({
        id: `${'purplebricks'}-${(String(it.url).match(/-(\d+)$/) || [])[1] || randomUUID().slice(0, 10)}`,
        portal: 'purplebricks',
        title: mapTitle(it.title, it.address),
        address: it.address,
        postcode: it.postcode,
        price: it.price,
        priceFrequency: it.priceText.includes('week') || it.priceText.includes('pw') ? 'pw' : it.priceText.includes('month') ? 'pm' : lt === 'rent' ? 'pm' : '',
        bedrooms: it.beds,
        bathrooms: 0,
        receptions: 0,
        propertyType: it.title,
        description: it.description,
        images: it.image ? [it.image] : [],
        floorPlans: [],
        agentName: 'Purplebricks',
        agentPhone: '',
        agentCompany: 'Purplebricks',
        agentEmail: '',
        url: it.url,
        dateAdded: '',
        features: [],
      }));
      return { success: true, data };
    } catch (error: any) {
      this.logger.warn(`Purplebricks scrape failed: ${error.message}`);
      return { success: false, data: [], error: error.message };
    }
  }
  async scrapePurplebricksUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const cardData = await this.withPage(url, 2, async (page) => {
        await page.waitForTimeout(1500);
        return page.evaluate((targetUrl) => {
          const num = (s: any) => Math.round(Number(String(s || '').replace(/[^\d.]/g, ''))) || 0;
          const ld: any[] = [];
          for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
            try { ld.push(JSON.parse((s as any).textContent || '')); } catch { /* ignore */ }
          }
          const flat = ld.flat(Infinity);
          const p = flat.find((n: any) => n && n['@type'] === 'Product');
          const h1 = (document.querySelector('h1')?.textContent || '').trim();
          const body = document.body?.textContent || '';
          const priceM = body.match(/£\s?([\d,.]+)/);
          const pcM = body.match(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/);
          const bedsM = body.match(/(\d+)\s*bed(?:room)?s?\b/i);
          const imgs = Array.from(document.querySelectorAll('img[src]')).map((i: any) => i.getAttribute('src') || '').filter((s: string) => /^https?:/.test(s));
          return {
            title: p?.name || h1,
            address: p?.address?.streetAddress || p?.name || h1,
            postcode: pcM ? (pcM[1] + pcM[2]).toUpperCase() : (p?.address?.postalCode || ''),
            price: priceM ? num(priceM[1]) : (p?.offers?.price || 0),
            bedrooms: bedsM ? +bedsM[1] : Number(p?.numberOfRooms || 0),
            propertyType: p?.category || '',
            description: (p?.description || body).slice(0, 300),
            images: [...new Set(imgs)],
            url: targetUrl,
          };
        }, url);
      }, false);
      const listing = this.toPortalListing('purplebricks', cardData);
      if (!listing) return { success: false, error: 'Could not extract Purplebricks listing data' };
      return { success: true, data: listing };
    } catch (e: any) {
      return { success: false, error: e?.message };
    }
  }

  // === KNIGHT FRANK ===
  async scrapeKnightFrank(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'lettings' : 'for-sale';
    const url = `https://www.knightfrank.co.uk/${path}/${encodeURIComponent(postcode.toUpperCase().replace(/\s+/g, ''))}`;
    return this.scrapeGenericAgency('knightfrank', 'Knight Frank', /\/properties\//i, [url], lt, options?.maxResults);
  }
  async scrapeKnightFrankUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    return this.scrapeAgencyDetailGeneric('knightfrank', 'Knight Frank', url);
  }

  // === HAMPTONS ===
  async scrapeHamptons(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'to-let' : 'for-sale';
    const url = `https://www.hamptons.co.uk/${path}/${encodeURIComponent(postcode.toUpperCase().replace(/\s+/g, ''))}`;
    return this.scrapeGenericAgency('hamptons', 'Hamptons', /\/property\//i, [url], lt, options?.maxResults);
  }
  async scrapeHamptonsUrl(url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    return this.scrapeAgencyDetailGeneric('hamptons', 'Hamptons', url);
  }

  // === PROPERTYPRO.NG (Nigeria) ===
  async scrapePropertyProNG(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'rent/property-for-rent-in' : 'for-sale/property-for-sale-in';
    const area = encodeURIComponent(postcode.replace(/\s+/g, '-').toLowerCase());
    const url = `https://www.propertypro.ng/${path}/${area}`;
    const url2 = `https://propertypro.ng/${path}/${area}`;
    return this.scrapeGenericAgency('propertypro', 'PropertyPro', /\/property-shop\/|\/property-in-/i, [url, url2], lt, options?.maxResults);
  }

  // === MEQASA (Ghana) ===
  async scrapeMeqasa(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'rentals' : 'buy';
    const area = encodeURIComponent(postcode.replace(/\s+/g, '-').toLowerCase());
    const url = `https://www.meqasa.com/${path}/${area}`;
    const url2 = `https://meqasa.com/${path}/${area}`;
    return this.scrapeGenericAgency('meqasa', 'Meqasa', /\/for-rent\//i, [url, url2], lt, options?.maxResults);
  }

  // === BAYUT / DUBIZZLE (UAE) ===
  async scrapeBayut(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'to-rent' : 'for-sale';
    const area = encodeURIComponent(postcode.replace(/\s+/g, '-').toLowerCase());
    const base = `https://www.bayut.com/${path}/property/${area}`;
    const base2 = `https://www.dubizzle.com/uae/${path}/property/${area}`;
    return this.scrapeGenericAgency('bayut', 'Bayut', /\/property\//i, [base, base2], lt, options?.maxResults);
  }

  // === PROPERTY24 (South Africa) ===
  async scrapeProperty24SA(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'to-rent' : 'for-sale';
    const area = encodeURIComponent(postcode.replace(/\s+/g, '-').toLowerCase());
    const url = `https://www.property24.com/${path}/${area}`;
    const url2 = `https://www.property24.com/${path}/${area}/city/town`;
    return this.scrapeGenericAgency('property24', 'Property24', /\/for-sale\//i, [url, url2], lt, options?.maxResults);
  }

  // === BUYRENTKENYA (Kenya) ===
  async scrapeBuyRentKenya(postcode: string, options?: ScrapeOptions): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const lt = options?.listingType || 'rent';
    const path = lt === 'rent' ? 'for-rent' : 'for-sale';
    const area = encodeURIComponent(postcode.replace(/\s+/g, '-').toLowerCase());
    const url = `https://www.buyrentkenya.com/${path}/${area}`;
    const url2 = `https://buyrentkenya.com/${path}/${area}`;
    return this.scrapeGenericAgency('buyrentkenya', 'BuyRentKenya', /\/property\//i, [url, url2], lt, options?.maxResults);
  }

  /** Convert an ad-hoc detail object into a PortalListing (shared by new URL scrapers). */
  private toPortalListing(portal: string, d: any): PortalListing | null {
    if (!d) return null;
    return {
      id: `${portal}-${randomUUID().slice(0, 10)}`,
      portal,
      title: (d.address || d.title || '').slice(0, 160),
      address: (d.address || d.title || '').slice(0, 160),
      postcode: d.postcode || '',
      price: this.parsePrice(d.price),
      priceFrequency: '',
      bedrooms: Number(d.bedrooms || 0),
      bathrooms: Number(d.bathrooms || 0),
      receptions: Number(d.receptions || 0),
      propertyType: d.propertyType || '',
      description: d.description || '',
      images: Array.isArray(d.images) ? d.images.filter(Boolean) : [],
      floorPlans: [],
      agentName: d.agentName || '',
      agentPhone: d.agentPhone || '',
      agentCompany: d.agentCompany || '',
      agentEmail: d.agentEmail || '',
      url: d.url || '',
      dateAdded: d.dateAdded || '',
      features: Array.isArray(d.features) ? d.features : [],
      epc: d.epc || undefined,
    };
  }

  /** Shared lazy detail scaper for the new agency URL importers. */
  private async scrapeAgencyDetailGeneric(portal: string, company: string, url: string): Promise<{ success: boolean; data?: PortalListing; error?: string }> {
    try {
      const data = await this.withPage(url, 3, (page) =>
        page.evaluate(() => {
          const ld: any[] = [];
          for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
            try { ld.push(JSON.parse((s as any).textContent || '')); } catch { /* ignore */ }
          }
          const flat = ld.flat(Infinity).find((n: any) => n && typeof n === 'object' && ['Residence', 'Product', 'Apartment', 'House'].includes(String(n['@type'] || '').split('/').pop()));
          const body = (document.body?.textContent || '').replace(/\s+/g, ' ').trim();
          const bedsM = body.match(/(\d+)\s*bed(?:room)?s?\b/i);
          const bathM = body.match(/(\d+)\s*bath(?:room)?s?\b/i);
          const priceM = body.match(/(£|USD|EUR|AED|NGN|GHS|KSh)\s?([\d.,]+)/i);
          const imgs = Array.from(document.querySelectorAll('img[src], img[data-src]'))
            .map((i: any) => i.getAttribute('src') || i.getAttribute('data-src') || '')
            .filter((s: string) => /^https?:/.test(s));
          const h1 = (document.querySelector('h1')?.textContent || '').trim();
          const telEl = document.querySelector('a[href^="tel:"]') as HTMLAnchorElement | null;
          return {
            title: (flat?.name || h1 || '').slice(0, 160),
            address: (flat?.name || h1 || '').slice(0, 160),
            postcode: '',
            price: flat?.offers?.price || flat?.price || (priceM ? priceM[0] : 0),
            bedrooms: Number(flat?.numberOfRooms || 0) || (bedsM ? +bedsM[1] : 0),
            bathrooms: bathM ? +bathM[1] : 0,
            propertyType: flat?.propertySubType || flat?.category || '',
            description: flat?.description || '',
            images: [...new Set(imgs)],
            agentPhone: telEl ? (telEl.getAttribute('href') || '').replace(/^tel:/, '').replace(/\s+/g, '') : '',
            url,
          };
        }),
      );
      const listing = this.toPortalListing(portal, { ...data, agentName: company, agentCompany: company });
      if (!listing || !listing.title) return { success: false, error: 'Could not extract listing data' };
      return { success: true, data: listing };
    } catch (e: any) {
      return { success: false, error: e?.message };
    }
  }

  // === AGENCY-DIRECT SCRAPERS (portals that block datacenter IPs) ===

  /** Resolve a UK postcode to { district, outcode, town } via Postcodes.io (free). */
  async geocodePostcode(postcode: string): Promise<{ district?: string; outcode: string; town?: string }> {
    const outcode = String(postcode || '').split(/\s+/)[0].toUpperCase();
    try {
      const res = await (globalThis as any).fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`, {
        headers: { 'User-Agent': 'nextroof-scraper' },
      } as any);
      const j = await res.json().catch(() => null);
      const r = j?.result;
      if (r) {
        return {
          district: r.admin_district || r.parliamentary_constituency,
          outcode: r.outcode || outcode,
          town: r.town || r.admin_ward || '',
        };
      }
    } catch (e) {
      this.logger.warn(`Postcodes.io geocode failed: ${e?.message}`);
    }
    return { outcode };
  }

  private deriveAddressFromUrl(url: string): { address: string; postcode: string } {
    try {
      const m = url.match(/\/property\/([a-z0-9-]+)-id-[a-z0-9]+/i);
      const slug = m ? m[1] : '';
      if (!slug) return { address: '', postcode: '' };
      const cleaned = slug
        .replace(/^[a-z0-9-]+?-to-(rent|buy|sale)-/i, '')
        .replace(/-(for-sale|to-rent)$/i, '');
      const pcMatch = cleaned.match(/-([a-z]{1,2}\d[a-z\d]?)$/i);
      const postcode = pcMatch ? pcMatch[1].toUpperCase() : '';
      // Drop the outcode tail so the address doesn't duplicate postcode/city ("… Se1, SE1")
      const withoutPostcode = pcMatch ? cleaned.slice(0, cleaned.length - pcMatch[0].length) : cleaned;
      const address = withoutPostcode
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      return { address, postcode };
    } catch {
      return { address: '', postcode: '' };
    }
  }

  private derivePropertyTypeFromUrl(url: string): string {
    const m = url.match(/\/property\/([a-z0-9-]+)-id-/i);
    if (!m) return '';
    const slug = m[1];
    const types: Array<[RegExp, string]> = [
      [/^semi-detached-house/, 'semi-detached house'],
      [/^end-terrace-house/, 'end-terrace house'],
      [/^terraced-house/, 'terraced house'],
      [/^detached-house/, 'detached house'],
      [/^detached-bungalow|^bungalow/, 'bungalow'],
      [/^maisonette/, 'maisonette'],
      [/^studio/, 'studio'],
      [/^(flat|apartment)/, 'flat'],
      [/^house/, 'house'],
      [/^room/, 'room'],
      [/^land/, 'land'],
    ];
    for (const [re, type] of types) {
      if (re.test(slug)) return type;
    }
    return '';
  }

  private mapAgencyItem(item: any, portal: string, listingType: string): PortalListing {
    const company = portal === 'reedsrains' ? 'Reeds Rains' : portal === 'yourmove' ? 'Your Move' : 'Savills';
    const derived = this.deriveAddressFromUrl(item.url || '');
    const propertyType = this.derivePropertyTypeFromUrl(item.url || '');
    const rawTitle = (item.title || '').trim();
    const isStatusOnly = !rawTitle || /^(let agreed|to let|sold|under offer|available|new instruction)/i.test(rawTitle);
    const address = isStatusOnly && derived.address ? derived.address : rawTitle || derived.address;
    return {
      id: `${portal}-${randomUUID().slice(0, 10)}`,
      portal,
      title: address,
      address,
      postcode: derived.postcode,
      price: this.parsePrice(item.price),
      priceFrequency: listingType === 'rent' ? 'pm' : '',
      bedrooms: Number(item.beds) || 0,
      bathrooms: Number(item.baths) || 0,
      receptions: Number(item.receptions) || 0,
      propertyType,
      description: '',
      images: item.image ? [item.image] : [],
      floorPlans: [],
      agentName: item.agentName || company,
      agentPhone: item.agentPhone || '',
      agentCompany: company,
      agentEmail: '',
      url: item.url,
      dateAdded: '',
      features: [],
    };
  }

  private async scrapeAgency(
    portal: string,
    candidates: string[],
    listingType: string,
  ): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    let lastError = '';
    for (const url of candidates) {
      try {
        const raw = await this.fetchListings(url);
        if (raw.length) {
          const data = raw.map((it) => this.mapAgencyItem(it, portal, listingType));
          return { success: true, data };
        }
        lastError = `No listings from ${url}`;
      } catch (error: any) {
        lastError = error?.message;
      }
    }
    return { success: false, data: [], error: lastError };
  }

  async scrapeSavills(postcode: string, options?: { listingType?: 'rent' | 'sale' }): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const listingType = options?.listingType || 'rent';
    const outcode = postcode.split(/\s+/)[0].toUpperCase();
    const tenure = listingType === 'rent' ? 'GRS_T_B' : 'GRS_T_S';
    const url = `https://search.savills.com/list?SearchList=Id_46001+Category_RegionCountyCountry&Tenure=${tenure}&SortOrder=SO_PCDD&Currency=GBP&Category=GRS_CAT_RES&Shapes=${encodeURIComponent(outcode)}`;
    return this.scrapeAgency('savills', [url], listingType);
  }

  async scrapeReedsRains(postcode: string, options?: { listingType?: 'rent' | 'sale' }): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const listingType = options?.listingType || 'rent';
    const geo = await this.geocodePostcode(postcode);
    const outcode = (geo.outcode || postcode.split(/\s+/)[0]).toUpperCase();
    const isLondon = /^(E|EC|N|NW|SE|SW|W|WC)\d/i.test(outcode);
    const city = isLondon ? 'london' : (geo.district || '').toLowerCase().replace(/\s+/g, '-');
    const postcodeSlug = postcode.toLowerCase().replace(/\s+/g, '-');
    const path = listingType === 'rent' ? 'properties-to-rent' : 'properties-for-sale';
    const candidates: string[] = [];
    if (city) candidates.push(`https://www.reedsrains.co.uk/${path}/${city}`);
    candidates.push(`https://www.reedsrains.co.uk/${path}/${outcode.toLowerCase()}`);
    candidates.push(`https://www.reedsrains.co.uk/${path}/${postcodeSlug}`);
    return this.scrapeAgency('reedsrains', candidates, listingType);
  }

  async scrapeYourMove(postcode: string, options?: { listingType?: 'rent' | 'sale' }): Promise<{ success: boolean; data?: PortalListing[]; error?: string }> {
    const listingType = options?.listingType || 'rent';
    const geo = await this.geocodePostcode(postcode);
    const outcode = (geo.outcode || postcode.split(/\s+/)[0]).toUpperCase();
    const isLondon = /^(E|EC|N|NW|SE|SW|W|WC)\d/i.test(outcode);
    const city = isLondon ? 'london' : (geo.district || '').toLowerCase().replace(/\s+/g, '-');
    const postcodeSlug = postcode.toLowerCase().replace(/\s+/g, '-');
    const path = listingType === 'rent' ? 'properties-to-rent' : 'properties-for-sale';
    const candidates: string[] = [];
    if (city) candidates.push(`https://www.your-move.co.uk/${path}/${city}`);
    candidates.push(`https://www.your-move.co.uk/${path}/${outcode.toLowerCase()}`);
    candidates.push(`https://www.your-move.co.uk/${path}/${postcodeSlug}`);
    return this.scrapeAgency('yourmove', candidates, listingType);
  }

  /**
   * Scrape an Evo agency listing DETAIL page (ReedsRains / YourMove) for the
   * full gallery, description, bathrooms and agent phone — used at import time.
   */
  async enrichAgencyListing(url: string): Promise<{ success: boolean; listing?: PortalListing }> {
    const lower = url.toLowerCase();
    const portal = lower.includes('reedsrains') ? 'reedsrains' : lower.includes('your-move') ? 'yourmove' : '';
    if (!portal) return { success: false };
    try {
      const data = await this.withPage(url, 2, (page) =>
        page.evaluate(() => {
          const body = document.body?.textContent || '';
          const imgs = Array.from(document.querySelectorAll('img'))
            .map((i: any) => i.getAttribute('src') || i.getAttribute('data-src') || '')
            .filter((s: string) => /property-image/i.test(s) && !/\/floorplan\//i.test(s));
          // Dedupe by image token (e.g. KEI160017_01), preferring non-thumbnail variants
          const byToken = new Map<string, string>();
          for (const u of imgs) {
            const token = ((u as string).match(/([a-z0-9]+_\d{2})/i) || [])[1] || (u as string);
            const prev = byToken.get(token);
            if (!prev || (/\/s\.jpg/i.test(prev) && !/\/s\.jpg/i.test(u as string))) byToken.set(token, u as string);
          }
          let description = '';
          for (const el of Array.from(document.querySelectorAll('[class*="description"], [id*="description"], article'))) {
            const t = ((el as HTMLElement).textContent || '').replace(/\s+/g, ' ').trim();
            if (t.length > description.length) description = t;
          }
          if (description.length < 80) {
            for (const p of Array.from(document.querySelectorAll('p'))) {
              const t = ((p as HTMLElement).textContent || '').replace(/\s+/g, ' ').trim();
              if (t.length > description.length) description = t;
            }
          }
          const telEl = document.querySelector('a[href^="tel:"]') as HTMLAnchorElement | null;
          // ── REAL BRANCH / AGENT NAME: prefer structured JSON-LD, then DOM ──
          const ldNodes: any[] = [];
          for (const s of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
            try { ldNodes.push(JSON.parse((s as any).textContent || '')); } catch { /* ignore */ }
          }
          let ldAgent = '';
          for (const n of ldNodes) {
            const rea = n?.realEstateAgent;
            if (rea?.name) { ldAgent = String(rea.name).trim(); break; }
          }
          let domAgent = '';
          const assocEl = document.querySelector('.property-associate__branch, .property-widget__contact__name, .property-branch-details');
          if (assocEl) domAgent = (assocEl.textContent || '').replace(/letting agents?/i, '').replace(/\bowner\b/i, '').replace(/\s+/g, ' ').trim();
          const mailEl = document.querySelector('a[href^="mailto:"]') as HTMLAnchorElement | null;
          const mail = mailEl ? (mailEl.getAttribute('href') || '').replace(/^mailto:/, '').trim().toLowerCase() : '';
          const bedsM = body.match(/(\d+)\s*bedroom/i);
          const bathM = body.match(/(\d+)\s*bath/i);
          const councilM = body.match(/[Cc]ouncil\s*[Tt]ax[^A-G0-9]{0,24}([A-G])\b/);
          const epcM = body.match(/[Ee][Pp][Cc]\s*(?:[Rr]ating)?[^A-G0-9]{0,24}([A-G])\b/);
          const recvM = body.match(/(\d+)\s*rece(?:ption|iving)/i);
          const moneyNear = (re: RegExp): number => {
            const m = body.match(re);
            if (!m) return 0;
            const n = String(m[1]).replace(/,/g, '');
            return Number(n) || 0;
          };
          // ── Facts strip / key features ──
          const tenureM = body.match(/\b(freehold|leasehold|share of freehold|feudal|commonhold)\b/i);
          const furnM = body.match(/\b(unfurnished|part[\s-]?furnished|furnished)\b/i);
          const parkM = body.match(/\b(no parking|off[- ]?street parking|allocated parking|residents?['’]? parking|underground parking|driveway parking|garage parking|double garage|garage|driveway|parking)\b/i);
          const petsM = body.match(/\bpets\s+(?:are\s+)?(considered|welcome|allowed|accepted)|(?:no\s+pets|pets\s+not\s+(?:permitted|allowed))/i);
          const evM = /ev charg|electric[- ]vehicle charg/i.test(body);
          // "Available Furnished, from 03/10/2026" — allow words between Available and the date
          const availM = body.match(/available[^0-9\n]{0,80}?(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+\s+\d{2,4})/i);
          let availabilityDate = '';
          if (availM) {
            const raw = availM[1].replace(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/, '$2/$1/$3');
            const d = new Date(raw);
            availabilityDate = isNaN(d.getTime()) ? availM[1] : d.toISOString().slice(0, 10);
          }
          const tenureRaw = tenureM ? tenureM[1].toLowerCase() : '';
          // Sales facts live in a structured list (Property ref / Tenure / Council Tax / Local authority)
          const aiList = Array.from(document.querySelectorAll('ul.additional-information__list li, ul[class*="additional-information"] li'));
          const aiText = aiList.map((li: any) => (li.textContent || '').replace(/\s+/g, ' ').trim()).join(' | ');
          const tenureSrc = (aiText || body);
          const tenureFromList = tenureSrc.match(/\btenure\b[:\s]*((share[\s-]of[\s-]freehold)|freehold|leasehold|feudal|commonhold)/i);
          const typeM = body.match(/\b(semi[\s-]detached|end[\s-]terrace|terraced(?:\s+house)?|detached(?:\s+house)?|bungalow|maisonette|studio(?:\s+flat)?|apartment|flat)\b/i);
          // ── Key features bullets ──
          const FEATURE_VOCAB = /garden|parking|furnish|kitchen|bathroom|bedroom|shower|appliance|heating|glazing|deposit|available|pets?|balcony|terrace|dishwasher|washing machine|oven|lounge|reception|alarm|bike|storage|lift|concierge/i;
          const NAV_JUNK = /properties to (rent|sale)|^skip to|cookie|sign in|log in|contact us|privacy|sitemap|find an? (agent|branch)/i;
          const scoreList = (lis: any[]): number =>
            lis.filter((li: any) => {
              const t = (li.textContent || '').replace(/\s+/g, ' ').trim();
              return t.length > 2 && t.length < 140 && !NAV_JUNK.test(t);
            }).filter((li: any) => FEATURE_VOCAB.test(li.textContent || '')).length;
          let featureEls: any[] = Array.from(document.querySelectorAll('ul[class*="feature"] li, div[class*="feature"] li, section[class*="feature"] li'))
            .filter((li: any) => !NAV_JUNK.test(li.textContent || ''));
          if (!scoreList(featureEls)) {
            // Fallback: highest-scoring short-bullet list anywhere on the page
            const candidates = Array.from(document.querySelectorAll('main ul, article ul, div[class*="detail"] ul, div[class*="content"] ul'))
              .map((ul: any) => ({ lis: Array.from(ul.querySelectorAll(':scope > li')) }))
              .filter((x: any) => x.lis.length >= 3 && x.lis.every((li: any) => (li.textContent || '').trim().length < 160));
            let best: any[] = [];
            let bestScore = 1; // require at least 2 vocab hits
            for (const c of candidates) {
              const s = scoreList(c.lis);
              if (s > bestScore) { bestScore = s; best = c.lis; }
            }
            if (best.length) featureEls = best;
          }
          const features = Array.from(new Set(
            featureEls.map((li: any) => (li.textContent || '').replace(/\s+/g, ' ').trim())
              .filter((t: string) => t.length > 2 && t.length < 140 && !NAV_JUNK.test(t)),
          )).slice(0, 15);
          // ── Receptions mined from feature bullets ──
          // Evo portals jam values into one bullet (e.g. "GarageTwo reception rooms")
          // with no space before the number, so the \b-anchored body regex in
          // enrichAgencyListing fails. Scan the clean per-bullet texts / raw element
          // text with an unanchored pattern that tolerates any leading token.
          let recvFeat = 0;
          const FEAT_WORD: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
          const recvFeatRe = /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*rece(?:ption|iving)(?:\s+rooms?)?\b/i;
          for (const t of features) {
            const mm = t.match(recvFeatRe);
            if (mm) {
              const w = mm[1].toLowerCase();
              const n = FEAT_WORD[w] ?? Number(mm[1]);
              if (n > 0) { recvFeat = n; break; }
            }
          }
          if (!recvFeat) {
            for (const li of featureEls) {
              const t = (li.textContent || '').replace(/\s+/g, ' ').trim();
              const mm = t.match(recvFeatRe);
              if (mm) {
                const w = mm[1].toLowerCase();
                const n = FEAT_WORD[w] ?? Number(mm[1]);
                if (n > 0) { recvFeat = n; break; }
              }
            }
          }
          // ── Description-mined facts (word numbers, garden/outdoor space) ──
          const WORD: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
          const numFrom = (re: RegExp): number => {
            const m = body.match(re);
            if (!m) return 0;
            return WORD[m[1].toLowerCase()] ?? Number(m[1]) ?? 0;
          };
          const bedW = numFrom(/\b(\d+|one|two|three|four|five|six|seven|eight)\s+(?:double\s+)?bed(?:room)?s?\b/i);
          const bathW = numFrom(/\b(\d+|one|two|three|four|five|six)\s+bath(?:room)?s?\b/i);
          const recvW = numFrom(/\b(\d+|one|two|three|four|five|six)\s+rece(?:ption|iving)(?:\s+rooms?)?\b/i);
          // ── Structured "Receptions" row in the facts / key-facts strip ──
          let recvRow = 0;
          const recvSel =
            'ul.additional-information__list li, ul[class*="additional-information"] li, ' +
            'ul[class*="key-fact"] li, li[class*="fact"], div[class*="key-fact"], ' +
            'dl[class*="fact"] div, dt, [class*="facts"] [class*="value"], [class*="spec"] li';
          for (const li of Array.from(document.querySelectorAll(recvSel))) {
            const t = (li.textContent || '').replace(/\s+/g, ' ').replace(/\u00a0/g, ' ').trim();
            const m = t.match(/^receptions?\s*(?:rooms?)?\s*[:\-]?\s*(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/i);
            if (m) {
              const v = String(m[1]).toLowerCase();
              const n = WORD[v] ?? Number(v);
              if (n > 0) { recvRow = n; break; }
            }
          }
          // ── Structured receptions from JSON-LD (schema.org Residence/House etc.) ──
          let ldRecv = 0;
          for (const n of ldNodes) {
            const items = Array.isArray(n) ? n : [n];
            for (const it of items) {
              if (!it || typeof it !== 'object') continue;
              const typ = String((it as any)['@type'] || '');
              const isRes = !typ || /residence|house|accommodation|apartment|flat|room/i.test(typ);
              if (!isRes) continue;
              for (const key of ['receptions', 'receptionRooms', 'numReceptions', 'numberOfRooms']) {
                const v = (it as any)[key];
                if (v != null && Number(v) > 0) { ldRecv = Number(v); break; }
              }
              if (ldRecv) break;
            }
            if (ldRecv) break;
          }
          const garden = /\b(garden|patio|terrace|balcony|roof terrace)\b/i.test(body) ? true : undefined;
          // Floor plans live under /property-image/.../floorplan/<TOKEN>/f.jpg
          const fpImgs = Array.from(document.querySelectorAll('img'))
            .map((i: any) => i.getAttribute('src') || i.getAttribute('data-src') || '')
            .filter((s: string) => /\/floorplan\//i.test(s));
          const fpByToken = new Map<string, string>();
          for (const u of fpImgs) {
            const token = ((u as string).match(/([a-z0-9]+_\d{2})/i) || [])[1] || (u as string);
            const prev = fpByToken.get(token);
            if (!prev || (/\/s\.jpg/i.test(prev) && !/\/s\.jpg/i.test(u as string))) fpByToken.set(token, u as string);
          }
          return {
            images: [...byToken.values()],
            floorPlans: [...fpByToken.values()],
            description: description.slice(0, 2500),
            bedrooms: bedsM ? +bedsM[1] : 0,
            bathrooms: bathM ? +bathM[1] : 0,
            agentPhone: telEl ? telEl.getAttribute('href').replace(/^tel:/, '').replace(/\s+/g, '') : '',
            priceText: (body.match(/£\s?[\d,]+\s*(?:pcm|pw|per month|per week)?/i) || [''])[0],
            title: (document.querySelector('h1')?.textContent || '').trim(),
            councilTaxBand: councilM ? councilM[1].toUpperCase() : '',
            epc: epcM ? epcM[1].toUpperCase() : '',
            receptions: recvRow || ldRecv || (recvM ? +recvM[1] : 0) || recvW || recvFeat || 0,
            pageType: typeM ? typeM[1].toLowerCase().replace(/\s+/g, ' ') : '',
            tenure: (tenureFromList ? tenureFromList[1].toLowerCase().replace(/[\s-]+/g, ' ') : tenureRaw) || undefined,
            parking: parkM ? parkM[1].toLowerCase() : '',
            furnished: furnM ? furnM[1].toLowerCase().replace(/[\s-]+/g, ' ') : '',
            serviceCharge: moneyNear(/service\s*charge[^£\d]{0,48}£\s?([\d,]+)/i),
            groundRent: moneyNear(/ground\s*rent[^£\d]{0,48}£\s?([\d,]+)/i),
            deposit: moneyNear(/(?<!holding\s)deposit(?:\s+required)?[^£\d]{0,48}£\s?([\d,]+)/i),
            holdingDeposit: moneyNear(/holding\s+deposit[^£\d]{0,48}£\s?([\d,]+)/i),
            availabilityDate,
            petFriendly: petsM ? !/^no\s|^pets\s+not/i.test(petsM[0].trim()) : undefined,
            evCharging: evM ? true : undefined,
            features,
            bedW, bathW, recvW,
            garden,
            agentLdName: ldAgent,
            agentDomName: domAgent,
            agentEmail: mail,
          };
        }), false,
      );
      const company = portal === 'reedsrains' ? 'Reeds Rains' : 'Your Move';
      // Real local branch (e.g. "Your Move Shirley") from JSON-LD / DOM — never the
      // generic brand alone, and never an empty string that collapses to "Imported Agent".
      const branchName = (data as any).agentLdName || (data as any).agentDomName || company;
      // Upgrade thumbnails (s.jpg ≈ 34KB) to the large variant (l.jpg ≈ 120KB) when it exists
      const upgradedImages = await Promise.all(
        ((data.images || []) as string[]).map(async (u) => {
          if (!/\/s\.jpg/i.test(u)) return u;
          const large = u.replace(/\/s\.jpg/i, '/l.jpg');
          try {
            const res = await (globalThis as any).fetch(large, { method: 'HEAD' } as any);
            return res.ok ? large : u;
          } catch {
            return u;
          }
        }),
      );
      const derived = this.deriveAddressFromUrl(url);
      const isSale = /for-sale|to-buy|properties-for-sale/i.test(url);
      const address = derived.address || data.title.slice(0, 160);
      const pageType = (data.pageType || '').replace('semi detached', 'semi-detached').trim();
      const listing: PortalListing = {
        id: `${portal}-${randomUUID().slice(0, 10)}`,
        portal,
        title: address,
        address,
        postcode: derived.postcode,
        price: this.parsePrice(data.priceText),
        priceFrequency: isSale ? '' : /pw|week/i.test(data.priceText) ? 'pw' : 'pm',
        bedrooms: Number(data.bedrooms) || (data as any).bedW || 0,
        bathrooms: Number(data.bathrooms) || (data as any).bathW || 0,
        receptions: Number((data as any).receptions) || (data as any).recvW || 0,
        propertyType: this.derivePropertyTypeFromUrl(url) || pageType,
        description: data.description || '',
        images: upgradedImages,
        floorPlans: (data.floorPlans || []) as string[],
        agentName: branchName,
        agentPhone: data.agentPhone || '',
        agentCompany: company,
        agentEmail: (data as any).agentEmail || '',
        url,
        dateAdded: '',
        councilTaxBand: (data as any).councilTaxBand || '',
        epc: (data as any).epc || '',
        tenure: (data as any).tenure || undefined,
        parking: (data as any).parking || undefined,
        furnished: (data as any).furnished || undefined,
        serviceCharge: (data as any).serviceCharge || undefined,
        groundRent: (data as any).groundRent || undefined,
        deposit: (data as any).deposit || undefined,
        holdingDeposit: (data as any).holdingDeposit || undefined,
        availabilityDate: (data as any).availabilityDate || undefined,
        petFriendly: (data as any).petFriendly,
        evCharging: (data as any).evCharging,
        features: ((data as any).features || []) as string[],
        garden: (data as any).garden,
      };
      return { success: true, listing };
    } catch (e: any) {
      this.logger.warn(`Agency detail enrichment failed (${url}): ${e?.message}`);
      return { success: false };
    }
  }

  // === RETRY HELPER ===

  async screenshotListing(url: string): Promise<string | null> {
    try {
      const browser = await this.launchBrowser();
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(2000);
        const buf = await page.screenshot({ fullPage: false, type: 'png' });
        return 'data:image/png;base64,' + buf.toString('base64');
      } finally {
        await page.close();
        await context.close();
      }
    } catch (error: any) {
      this.logger.error(`Screenshot failed: ${error?.message}`);
      return null;
    }
  }
}
