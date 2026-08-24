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

    const [rightmove, zoopla, onthemarket, primelocation, openrent, savills, reedsrains, yourmove] = await Promise.allSettled([
      this.scrapeRightmove(postcode, options),
      this.scrapeZoopla(postcode, options),
      this.scrapeOnTheMarket(postcode, options),
      this.scrapePrimeLocation(postcode, options),
      this.scrapeOpenRent(postcode, options),
      this.scrapeSavills(postcode, options),
      this.scrapeReedsRains(postcode, options),
      this.scrapeYourMove(postcode, options),
    ]);

    const results = {
      rightmove: rightmove.status === 'fulfilled'
        ? rightmove.value
        : { success: false, error: rightmove.reason?.message || 'Failed' },
      zoopla: zoopla.status === 'fulfilled'
        ? zoopla.value
        : { success: false, error: zoopla.reason?.message || 'Failed' },
      onthemarket: onthemarket.status === 'fulfilled'
        ? onthemarket.value
        : { success: false, error: onthemarket.reason?.message || 'Failed' },
      primelocation: primelocation.status === 'fulfilled'
        ? primelocation.value
        : { success: false, error: primelocation.reason?.message || 'Failed' },
      openrent: openrent.status === 'fulfilled'
        ? openrent.value
        : { success: false, error: openrent.reason?.message || 'Failed' },
      savills: savills.status === 'fulfilled'
        ? savills.value
        : { success: false, error: savills.reason?.message || 'Failed' },
      reedsrains: reedsrains.status === 'fulfilled'
        ? reedsrains.value
        : { success: false, error: reedsrains.reason?.message || 'Failed' },
      yourmove: yourmove.status === 'fulfilled'
        ? yourmove.value
        : { success: false, error: yourmove.reason?.message || 'Failed' },
    };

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
      if (normalised.includes('reedsrains.co.uk') || normalised.includes('your-move.co.uk')) {
        const rich = await this.enrichAgencyListing(url);
        if (rich.success && rich.listing) return { success: true, data: rich.listing };
        return { success: false, error: 'Could not scrape agency listing detail page' };
      }
      return { success: false, error: 'Unsupported portal. Supported: Rightmove, Zoopla, OnTheMarket, PrimeLocation, OpenRent' };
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

  // === AGENCY-DIRECT SCRAPERS (portals that block datacenter IPs) ===

  /** Resolve a UK postcode to { district, outcode, town } via Postcodes.io (free). */
  async geocodePostcode(postcode: string): Promise<{ district?: string; outcode: string; town?: string }> {
    const outcode = postcode.split(/\s+/)[0].toUpperCase();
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
            receptions: recvM ? +recvM[1] : 0,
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
