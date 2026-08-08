import { Injectable, Logger } from '@nestjs/common';
import { PlaywrightPoolService, ScrapedData } from './playwright-pool.service';

export type AgencyPlatform =
  | 'homeflow'
  | 'jupix'
  | 'dezrez'
  | 'expertagent'
  | 'vebra'
  | 'apropos'
  | 'grapevine'
  | 'getremax'
  | 'agent-os'
  | 'Propertybee'
  | 'wordpress'
  | 'squarespace'
  | 'wix'
  | 'custom'
  | 'unknown';

export interface AgencyListing {
  id: string;
  platform: AgencyPlatform;
  agencyName: string;
  agencyUrl: string;
  title: string;
  address: string;
  postcode: string;
  price: number;
  priceFrequency: 'pw' | 'pm' | '' | 'guide_price' | 'offers_over';
  bedrooms: number;
  bathrooms: number;
  receptions: number;
  propertyType: string;
  description: string;
  images: string[];
  agentName: string;
  agentPhone: string;
  agentEmail: string;
  url: string;
  dateAdded: string;
  features: string[];
  epc?: string;
  floorplan?: string;
  virtualTour?: string;
  latitude?: number;
  longitude?: number;
}

export interface AgencyConfig {
  url: string;
  name?: string;
  platform?: AgencyPlatform;
  scrapeListings?: boolean;
  scrapeContact?: boolean;
  scrapeBranches?: boolean;
}

const PLATFORM_SIGNATURES: Record<AgencyPlatform, string[]> = {
  homeflow: ['homeflow.co.uk', 'homeflow.js', 'data-homeflow'],
  jupix: ['jupix.co', 'jupix.js', 'Jupix'],
  dezrez: ['dezrez.co', 'dezrez.js', 'DezRez'],
  expertagent: ['expertagent.co', 'expert-agent'],
  vebra: ['vebra.co', 'vebra.js'],
  apropos: ['apropos.co', 'Apropos'],
  grapevine: ['grapevine.co', 'Grapevine'],
  getremax: ['getremax.co', 'remax'],
  'agent-os': ['agent-os', 'agentos'],
  Propertybee: ['propertybee', 'property-bee'],
  wordpress: ['wp-content', 'wordpress', 'wp-json'],
  squarespace: ['squarespace.com', 'squarespace-cdn'],
  wix: ['wix.com', 'wixstatic.com', 'parastorage.com'],
  custom: [],
  unknown: [],
};

@Injectable()
export class AgencyWebsiteConnector {
  private readonly logger = new Logger(AgencyWebsiteConnector.name);

  constructor(private readonly pool: PlaywrightPoolService) {}

  // ── Auto-Detect Platform ───────────────────────────────────
  async detectPlatform(url: string): Promise<AgencyPlatform> {
    const result = await this.pool.scrape(url, {
      extractors: [
        { name: 'html', selector: 'html', type: 'html' },
        { name: 'scripts', selector: 'script[src]', attribute: 'src', type: 'attribute' },
        { name: 'meta', selector: 'meta[name="generator"]', attribute: 'content', type: 'attribute' },
      ],
      timeout: 15000,
    });

    const html = (result.data?.html || '').toLowerCase();
    const scripts = JSON.stringify(result.data?.scripts || '').toLowerCase();
    const meta = (result.data?.meta || '').toLowerCase();
    const combined = html + scripts + meta;

    for (const [platform, signatures] of Object.entries(PLATFORM_SIGNATURES)) {
      if (signatures.some(sig => combined.includes(sig.toLowerCase()))) {
        return platform as AgencyPlatform;
      }
    }

    return 'unknown';
  }

  // ── Scrape Agency Website ──────────────────────────────────
  async scrapeAgency(config: AgencyConfig): Promise<{
    platform: AgencyPlatform;
    agency: Record<string, any>;
    listings: AgencyListing[];
    branches: any[];
  }> {
    const platform = config.platform || await this.detectPlatform(config.url);
    this.logger.log(`Scraping ${config.url} (platform: ${platform})`);

    const [agencyResult, listingsResult, branchesResult] = await Promise.allSettled([
      this.scrapeAgencyInfo(config.url, platform),
      config.scrapeListings !== false ? this.scrapeListings(config.url, platform) : Promise.resolve([]),
      config.scrapeBranches ? this.scrapeBranches(config.url, platform) : Promise.resolve([]),
    ]);

    return {
      platform,
      agency: agencyResult.status === 'fulfilled' ? agencyResult.value : {},
      listings: listingsResult.status === 'fulfilled' ? listingsResult.value : [],
      branches: branchesResult.status === 'fulfilled' ? branchesResult.value : [],
    };
  }

  // ── Scrape Agency Info ─────────────────────────────────────
  private async scrapeAgencyInfo(url: string, platform: AgencyPlatform): Promise<Record<string, any>> {
    const result = await this.pool.scrape(url, {
      extractors: [
        { name: 'name', selector: '.agency-name, .company-name, .logo img, header h1, [class*="logo"]', type: 'text' },
        { name: 'phone', selector: 'a[href^="tel:"], .phone, .telephone, [class*="phone"]', type: 'text' },
        { name: 'email', selector: 'a[href^="mailto:"], .email, [class*="email"]', type: 'text' },
        { name: 'address', selector: '.address, .branch-address, [class*="address"]', type: 'text' },
        { name: 'about', selector: '.about, .about-us, [class*="about"]', type: 'text' },
        { name: 'logo', selector: '.logo img, [class*="logo"] img', attribute: 'src', type: 'attribute' },
      ],
      timeout: 15000,
    });

    return {
      url,
      platform,
      ...result.data,
    };
  }

  // ── Scrape Listings ────────────────────────────────────────
  private async scrapeListings(url: string, platform: AgencyPlatform): Promise<AgencyListing[]> {
    const listingPage = this.getListingUrl(url, platform);

    const result = await this.pool.scrape(listingPage, {
      extractors: [
        { name: 'listings', selector: this.getListingSelector(platform), type: 'list' },
        { name: 'title', selector: this.getSelector('title', platform), type: 'text' },
        { name: 'price', selector: this.getSelector('price', platform), type: 'text' },
        { name: 'address', selector: this.getSelector('address', platform), type: 'text' },
        { name: 'bedrooms', selector: this.getSelector('bedrooms', platform), type: 'text' },
        { name: 'image', selector: this.getSelector('image', platform), attribute: 'src', type: 'attribute' },
        { name: 'link', selector: this.getSelector('link', platform), attribute: 'href', type: 'attribute' },
        { name: 'type', selector: this.getSelector('type', platform), type: 'text' },
      ],
      waitFor: this.getListingSelector(platform),
      timeout: 20000,
    });

    // Parse the raw scraped data into structured listings
    return this.parseListings(result.data, platform, url);
  }

  // ── Scrape Branches ────────────────────────────────────────
  private async scrapeBranches(url: string, platform: AgencyPlatform): Promise<any[]> {
    const branchesPage = `${url}/branches`;
    const result = await this.pool.scrape(branchesPage, {
      extractors: [
        { name: 'branches', selector: '.branch, .office, [class*="branch"]', type: 'list' },
        { name: 'name', selector: '.branch-name, .office-name', type: 'text' },
        { name: 'address', selector: '.branch-address, .office-address', type: 'text' },
        { name: 'phone', selector: '.branch-phone, .office-phone', type: 'text' },
      ],
      timeout: 15000,
    });

    return result.data?.branches || [];
  }

  // ── Platform-Specific Selectors ────────────────────────────
  private getSelector(element: string, platform: AgencyPlatform): string {
    const selectors: Record<AgencyPlatform, Record<string, string>> = {
      homeflow: {
        title: '.property-title, .listing-title, h3',
        price: '.property-price, .listing-price, .price',
        address: '.property-address, .listing-address, .address',
        bedrooms: '.bedrooms, .beds, [data-beds]',
        image: '.property-image img, .listing-image img',
        link: '.property-link, .listing-link, a[href*="/property/"]',
        type: '.property-type, .listing-type',
      },
      jupix: {
        title: '.property-heading, .listing-heading, h3',
        price: '.price, .property-price',
        address: '.property-address, .address',
        bedrooms: '.bedrooms',
        image: '.property-image img',
        link: '.property-link, a[href*="property"]',
        type: '.property-type',
      },
      dezrez: {
        title: '.property-title, .listing-title',
        price: '.property-price, .price',
        address: '.property-address',
        bedrooms: '.bedrooms, .beds',
        image: '.property-image img',
        link: '.property-link',
        type: '.property-type',
      },
      expertagent: {
        title: '.property-title, h3',
        price: '.price',
        address: '.address',
        bedrooms: '.beds, .bedrooms',
        image: '.property-image img',
        link: '.property-link',
        type: '.type',
      },
      vebra: {
        title: '.property-title',
        price: '.price',
        address: '.address',
        bedrooms: '.bedrooms',
        image: '.property-image img',
        link: '.property-link',
        type: '.type',
      },
      wordpress: {
        title: '.property-title, .listing-title, h2.entry-title, h3',
        price: '.property-price, .price, .listing-price',
        address: '.property-address, .address',
        bedrooms: '.bedrooms, .beds',
        image: '.property-image img, .listing-image img',
        link: '.property-link a, .listing-link a, a[href*="property"]',
        type: '.property-type',
      },
      squarespace: {
        title: '.property-title, .listing-title, h3',
        price: '.price',
        address: '.address',
        bedrooms: '.bedrooms',
        image: '.property-image img',
        link: '.property-link',
        type: '.property-type',
      },
      wix: {
        title: '.property-title, [data-testid*="title"]',
        price: '.price, [data-testid*="price"]',
        address: '.address, [data-testid*="address"]',
        bedrooms: '.bedrooms, [data-testid*="bed"]',
        image: '.property-image img',
        link: '.property-link',
        type: '.property-type',
      },
      apropos: { title: '.title', price: '.price', address: '.address', bedrooms: '.beds', image: 'img', link: 'a', type: '.type' },
      grapevine: { title: '.title', price: '.price', address: '.address', bedrooms: '.beds', image: 'img', link: 'a', type: '.type' },
      getremax: { title: '.title', price: '.price', address: '.address', bedrooms: '.beds', image: 'img', link: 'a', type: '.type' },
      'agent-os': { title: '.title', price: '.price', address: '.address', bedrooms: '.beds', image: 'img', link: 'a', type: '.type' },
      Propertybee: { title: '.title', price: '.price', address: '.address', bedrooms: '.beds', image: 'img', link: 'a', type: '.type' },
      custom: {
        title: '.property-title, .listing-title, .card-title, h2, h3',
        price: '.property-price, .listing-price, .price, .amount',
        address: '.property-address, .listing-address, .address',
        bedrooms: '.bedrooms, .beds, [class*="bed"]',
        image: '.property-image img, .listing-image img, .card-image img',
        link: '.property-link, .listing-link, a[href*="property"], a[href*="listing"]',
        type: '.property-type, .listing-type',
      },
      unknown: {
        title: '.property-title, .listing-title, h2, h3',
        price: '.property-price, .price',
        address: '.property-address, .address',
        bedrooms: '.bedrooms, .beds',
        image: '.property-image img, .listing-image img',
        link: '.property-link, .listing-link',
        type: '.property-type, .listing-type',
      },
    };

    return selectors[platform]?.[element] || selectors.custom[element] || '';
  }

  private getListingUrl(url: string, platform: AgencyPlatform): string {
    const pathMap: Record<AgencyPlatform, string> = {
      homeflow: '/properties',
      jupix: '/properties',
      dezrez: '/properties',
      expertagent: '/property',
      vebra: '/property-search',
      wordpress: '/properties',
      squarespace: '/properties',
      wix: '/properties',
      apropos: '/properties',
      grapevine: '/properties',
      getremax: '/properties',
      'agent-os': '/properties',
      Propertybee: '/properties',
      custom: '/properties',
      unknown: '/properties',
    };
    const path = pathMap[platform] || '/properties';
    return url.endsWith('/') ? `${url.slice(0, -1)}${path}` : `${url}${path}`;
  }

  private getListingSelector(platform: AgencyPlatform): string {
    const map: Record<AgencyPlatform, string> = {
      homeflow: '.hf-listing, .property-card, .listing-item',
      jupix: '.jupix-listing, .property-card',
      dezrez: '.dezrez-listing, .property-card',
      expertagent: '.ea-listing, .property-card',
      vebra: '.vebra-listing, .property-card',
      wordpress: '.property-card, .listing-item, article',
      squarespace: '.property-card, .listing-item',
      wix: '[data-testid*="property"], .property-card',
      apropos: '.property-card',
      grapevine: '.property-card',
      getremax: '.property-card',
      'agent-os': '.property-card',
      Propertybee: '.property-card',
      custom: '.property-card, .listing-item, article, .card',
      unknown: '.property-card, .listing-item, article, .card',
    };
    return map[platform] || map.custom;
  }

  // ── Parse Listings ─────────────────────────────────────────
  private parseListings(data: any, platform: AgencyPlatform, agencyUrl: string): AgencyListing[] {
    if (!data?.listings?.length) return [];

    const listings: AgencyListing[] = [];
    const titles = Array.isArray(data.title) ? data.title : [data.title];
    const prices = Array.isArray(data.price) ? data.price : [data.price];
    const addresses = Array.isArray(data.address) ? data.address : [data.address];
    const images = Array.isArray(data.image) ? data.image : [data.image];
    const links = Array.isArray(data.link) ? data.link : [data.link];
    const types = Array.isArray(data.type) ? data.type : [data.type];

    for (let i = 0; i < (data.listings?.length || 0); i++) {
      listings.push({
        id: `${platform}-${i}`,
        platform,
        agencyName: '',
        agencyUrl,
        title: titles[i] || '',
        address: addresses[i] || '',
        postcode: this.extractPostcode(addresses[i] || ''),
        price: this.parsePrice(prices[i] || ''),
        priceFrequency: this.detectPriceFrequency(prices[i] || ''),
        bedrooms: parseInt(this.extractNumber(data.bedrooms, i) || '0'),
        bathrooms: 0,
        receptions: 0,
        propertyType: types[i] || '',
        description: '',
        images: images[i] ? [images[i]] : [],
        agentName: '',
        agentPhone: '',
        agentEmail: '',
        url: links[i] ? new URL(links[i], agencyUrl).href : '',
        dateAdded: '',
        features: [],
      });
    }

    return listings;
  }

  private parsePrice(priceStr: string): number {
    const cleaned = priceStr.replace(/[^\d.]/g, '');
    return parseFloat(cleaned) || 0;
  }

  private detectPriceFrequency(priceStr: string): 'pw' | 'pm' | '' {
    const lower = priceStr.toLowerCase();
    if (lower.includes('pw') || lower.includes('per week')) return 'pw';
    if (lower.includes('pm') || lower.includes('per month')) return 'pm';
    return '';
  }

  private extractPostcode(address: string): string {
    const match = address.match(/[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}/i);
    return match ? match[0].toUpperCase() : '';
  }

  private extractNumber(arr: any, index: number): string {
    if (Array.isArray(arr)) return arr[index] || '0';
    return arr || '0';
  }
}
