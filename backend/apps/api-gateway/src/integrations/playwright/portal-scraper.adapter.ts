import { Injectable, Logger } from '@nestjs/common';
import { PlaywrightPoolService, ScrapedData } from './playwright-pool.service';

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

@Injectable()
export class PortalScraperAdapter {
  private readonly logger = new Logger(PlaywrightPoolService.name);

  constructor(private readonly pool: PlaywrightPoolService) {}

  // ── Rightmove Scraper ──────────────────────────────────────
  async scrapeRightmove(postcode: string, options?: {
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    propertyType?: string;
    listingType?: 'rent' | 'sale';
    maxResults?: number;
  }): Promise<ScrapedData> {
    const lt = options?.listingType || 'rent';
    const params = new URLSearchParams({
      locationIdentifier: postcode,
      radius: '0.0',
      minPrice: String(options?.minPrice || 0),
      maxPrice: String(options?.maxPrice || 999999),
      minBedrooms: String(options?.bedrooms || 0),
      propertyTypes: options?.propertyType || '',
      maxResults: String(options?.maxResults || 25),
    });

    const url = lt === 'rent'
      ? `https://www.rightmove.co.uk/property-to-rent/find.html?${params}`
      : `https://www.rightmove.co.uk/properties-for-sale/find.html?${params}`;

    return this.pool.scrape(url, {
      extractors: [
        { name: 'listings', selector: '.propertyCard', type: 'list' },
        { name: 'title', selector: '.propertyCard-title', type: 'text' },
        { name: 'price', selector: '.propertyCard-priceValue', type: 'text' },
        { name: 'address', selector: '.propertyCard-address', type: 'text' },
        { name: 'image', selector: '.propertyCard-img img', attribute: 'src', type: 'attribute' },
        { name: 'agent', selector: '.propertyCard-branchSummary-branchName', type: 'text' },
        { name: 'link', selector: '.propertyCard-link', attribute: 'href', type: 'attribute' },
      ],
      waitFor: '.propertyCard',
      timeout: 30000,
    });
  }

  // ── Zoopla Scraper ─────────────────────────────────────────
  async scrapeZoopla(postcode: string, options?: {
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    propertyType?: string;
    listingType?: 'rent' | 'sale';
    maxResults?: number;
  }): Promise<ScrapedData> {
    const lt = options?.listingType || 'rent';
    const params = new URLSearchParams({
      postcode,
      radius: '0.5',
      min_price: String(options?.minPrice || 0),
      max_price: String(options?.maxPrice || 999999),
      beds_min: String(options?.bedrooms || 0),
      property_sub_type: options?.propertyType || '',
      page_size: String(options?.maxResults || 25),
    });

    const url = lt === 'rent'
      ? `https://www.zoopla.co.uk/to-rent/properties/?${params}`
      : `https://www.zoopla.co.uk/for-sale/properties/?${params}`;

    return this.pool.scrape(url, {
      extractors: [
        { name: 'listings', selector: '[data-testid="search-result"]', type: 'list' },
        { name: 'title', selector: '[data-testid="listing-title"]', type: 'text' },
        { name: 'price', selector: '[data-testid="listing-price"]', type: 'text' },
        { name: 'address', selector: '[data-testid="listing-address"]', type: 'text' },
        { name: 'image', selector: '[data-testid="listing-image"] img', attribute: 'src', type: 'attribute' },
        { name: 'agent', selector: '[data-testid="listing-agent"]', type: 'text' },
        { name: 'link', selector: '[data-testid="listing-link"]', attribute: 'href', type: 'attribute' },
      ],
      waitFor: '[data-testid="search-result"]',
      timeout: 30000,
    });
  }

  // ── OnTheMarket Scraper ────────────────────────────────────
  async scrapeOnTheMarket(postcode: string, options?: {
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    listingType?: 'rent' | 'sale';
    maxResults?: number;
  }): Promise<ScrapedData> {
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

    return this.pool.scrape(url, {
      extractors: [
        { name: 'listings', selector: '.otp-listing', type: 'list' },
        { name: 'title', selector: '.otp-listing__title', type: 'text' },
        { name: 'price', selector: '.otp-listing__price', type: 'text' },
        { name: 'address', selector: '.otp-listing__address', type: 'text' },
        { name: 'image', selector: '.otp-listing__img img', attribute: 'src', type: 'attribute' },
        { name: 'agent', selector: '.otp-listing__agent', type: 'text' },
        { name: 'link', selector: '.otp-listing__link', attribute: 'href', type: 'attribute' },
      ],
      waitFor: '.otp-listing',
      timeout: 30000,
    });
  }

  // ── Cross-Portal Search ────────────────────────────────────
  async searchAllPortals(postcode: string, options?: {
    minPrice?: number;
    maxPrice?: number;
    bedrooms?: number;
    listingType?: 'rent' | 'sale';
  }): Promise<Record<string, ScrapedData>> {
    const [rightmove, zoopla, onthemarket] = await Promise.allSettled([
      this.scrapeRightmove(postcode, options),
      this.scrapeZoopla(postcode, options),
      this.scrapeOnTheMarket(postcode, options),
    ]);

    return {
      rightmove: rightmove.status === 'fulfilled' ? rightmove.value : { success: false, error: rightmove.reason?.message } as any,
      zoopla: zoopla.status === 'fulfilled' ? zoopla.value : { success: false, error: zoopla.reason?.message } as any,
      onthemarket: onthemarket.status === 'fulfilled' ? onthemarket.value : { success: false, error: onthemarket.reason?.message } as any,
    };
  }

  // ── Property Listing Screenshot ────────────────────────────
  async screenshotListing(url: string): Promise<string | null> {
    const result = await this.pool.scrape(url, {
      extractors: [],
      screenshot: true,
      timeout: 20000,
    });
    return result.screenshot || null;
  }
}
