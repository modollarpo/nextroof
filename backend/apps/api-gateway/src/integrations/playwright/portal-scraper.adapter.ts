import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { firstValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';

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
  agentName: string;
  agentPhone: string;
  url: string;
  dateAdded: string;
  features: string[];
  epc?: string;
  floorplan?: string;
}

interface ScrapeOptions {
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number;
  propertyType?: string;
  listingType?: 'rent' | 'sale';
  maxResults?: number;
}

@Injectable()
export class PortalScraperAdapter {
  private readonly logger = new Logger(PortalScraperAdapter.name);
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
  private readonly proxies: string[];

  constructor(
    private readonly http: HttpService,
    @InjectRedis() private redis: Redis,
    private readonly config: ConfigService,
  ) {
    const raw = this.config.get<string>('SCRAPER_PROXY_URLS') || '';
    this.proxies = raw.split(',').map((p) => p.trim()).filter(Boolean);
    if (this.proxies.length) {
      this.logger.log(`Portal scraper initialised with ${this.proxies.length} proxy(ies)`);
    }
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

    const [rightmove, zoopla, onthemarket, primelocation, openrent] = await Promise.allSettled([
      this.scrapeRightmove(postcode, options),
      this.scrapeZoopla(postcode, options),
      this.scrapeOnTheMarket(postcode, options),
      this.scrapePrimeLocation(postcode, options),
      this.scrapeOpenRent(postcode, options),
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
    };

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
      return { success: false, error: 'Unsupported portal. Supported: Rightmove, Zoopla, OnTheMarket, PrimeLocation, OpenRent' };
    } catch (error: any) {
      this.logger.error(`URL import failed: ${error.message}`);
      return { success: false, error: `Failed to scrape listing: ${error.message}` };
    }
  }

  private async fetchHtml(url: string): Promise<string> {
    const userAgent = this.pick(this.USER_AGENTS) || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
    const proxy = this.parseProxy(this.pick(this.proxies));
    let lastError: any;
    for (let attempt = 0; attempt <= 2; attempt++) {
      try {
        const response = await firstValueFrom(
          this.http.get(url, {
            headers: { ...this.HEADERS, 'User-Agent': userAgent },
            timeout: 15000,
            responseType: 'text',
            maxRedirects: 3,
            proxy: proxy || false,
          }),
        );
        return response.data;
      } catch (error: any) {
        lastError = error;
        this.logger.warn(
          `Fetch ${url} failed (attempt ${attempt + 1}/3)${proxy ? ' via proxy' : ''}: ${error?.message}`,
        );
        if (attempt < 2) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
    throw lastError;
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
      postcode,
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
      agentName: p.landlord?.name || p.agentName || '',
      agentPhone: p.landlord?.phone || p.phone || '',
      url: p.url || '',
      dateAdded: p.listedAt || p.created || '',
      features: p.features || [],
    };
  }

  // === RETRY HELPER ===

  async screenshotListing(url: string): Promise<string | null> {
    this.logger.debug(`Screenshot requested for ${url} — not available without Playwright`);
    return null;
  }
}
