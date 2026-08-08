import { Injectable, Logger } from '@nestjs/common';
import { PlaywrightPoolService, ScrapedData } from './playwright-pool.service';

export interface MarketDataPoint {
  source: string;
  type: string;
  postcode: string;
  data: Record<string, any>;
  timestamp: Date;
}

@Injectable()
export class MarketDataCollector {
  private readonly logger = new Logger(MarketDataCollector.name);

  constructor(private readonly pool: PlaywrightPoolService) {}

  // ── School Ratings (Ofsted) ────────────────────────────────
  async getSchoolRatings(postcode: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      `https://www.ofsted.gov.uk/search?q=${encodeURIComponent(postcode)}&location=1&radius=1`,
      {
        extractors: [
          { name: 'schools', selector: '.inspector-report', type: 'list' },
          { name: 'name', selector: '.provider-name', type: 'text' },
          { name: 'rating', selector: '.rating', type: 'text' },
          { name: 'type', selector: '.provider-type', type: 'text' },
          { name: 'address', selector: '.provider-address', type: 'text' },
        ],
        waitFor: '.inspector-report',
        timeout: 20000,
      },
    );

    return {
      source: 'ofsted',
      type: 'schools',
      postcode,
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Crime Statistics (Police.uk) ───────────────────────────
  async getCrimeStats(postcode: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      `https://www.police.uk/pu/your-area/${postcode.split(' ')[0]}/`,
      {
        extractors: [
          { name: 'crimes', selector: '.crime-list li', type: 'list' },
          { name: 'total', selector: '.crime-total', type: 'text' },
          { name: 'category', selector: '.crime-category', type: 'text' },
          { name: 'outcome', selector: '.crime-outcome', type: 'text' },
        ],
        waitFor: '.crime-list',
        timeout: 20000,
      },
    );

    return {
      source: 'police_uk',
      type: 'crime',
      postcode,
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Flood Risk (Environment Agency) ────────────────────────
  async getFloodRisk(postcode: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      `https://flood-checklists.environment.service.gov.uk/street-level-check?postcode=${encodeURIComponent(postcode)}`,
      {
        extractors: [
          { name: 'riskLevel', selector: '.flood-risk-level', type: 'text' },
          { name: 'riskTypes', selector: '.risk-type', type: 'list' },
          { name: 'alertAreas', selector: '.alert-area', type: 'list' },
        ],
        waitFor: '.flood-risk-level',
        timeout: 20000,
      },
    );

    return {
      source: 'environment_agency',
      type: 'flood_risk',
      postcode,
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Council Tax Bands ──────────────────────────────────────
  async getCouncilTaxBand(propertyAddress: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      'https://www.gov.uk/council-tax-bands',
      {
        extractors: [
          { name: 'band', selector: '.band-result', type: 'text' },
          { name: 'annual', selector: '.annual-cost', type: 'text' },
          { name: 'council', selector: '.local-council', type: 'text' },
        ],
        actions: [
          { type: 'fill', selector: '#property-address', value: propertyAddress },
          { type: 'click', selector: 'button[type="submit"]' },
          { type: 'wait', selector: '.band-result', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'gov_uk',
      type: 'council_tax',
      postcode: '',
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Sold Prices (Land Registry) ────────────────────────────
  async getSoldPrices(postcode: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      `https://landregistry.data.gov.uk/app/ppd?limit=20&postcode=${encodeURIComponent(postcode)}`,
      {
        extractors: [
          { name: 'sales', selector: '.ppd-entry', type: 'list' },
          { name: 'price', selector: '.price', type: 'text' },
          { name: 'date', selector: '.date', type: 'text' },
          { name: 'address', selector: '.address', type: 'text' },
          { name: 'type', selector: '.property-type', type: 'text' },
        ],
        waitFor: '.ppd-entry',
        timeout: 20000,
      },
    );

    return {
      source: 'land_registry',
      type: 'sold_prices',
      postcode,
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Broadband Speed (ThinkBroadband) ───────────────────────
  async getBroadbandSpeed(postcode: string): Promise<MarketDataPoint> {
    const result = await this.pool.scrape(
      `https://www.thinkbroadband.com/broadband/postcode/${encodeURIComponent(postcode)}`,
      {
        extractors: [
          { name: 'downloadSpeed', selector: '.download-speed', type: 'text' },
          { name: 'uploadSpeed', selector: '.upload-speed', type: 'text' },
          { name: 'providers', selector: '.provider-name', type: 'list' },
          { name: 'fibre', selector: '.fibre-availability', type: 'text' },
        ],
        waitFor: '.download-speed',
        timeout: 20000,
      },
    );

    return {
      source: 'thinkbroadband',
      type: 'broadband',
      postcode,
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Comprehensive Area Report ──────────────────────────────
  async getAreaReport(postcode: string): Promise<MarketDataPoint[]> {
    const [schools, crime, flood, broadband, soldPrices] = await Promise.allSettled([
      this.getSchoolRatings(postcode),
      this.getCrimeStats(postcode),
      this.getFloodRisk(postcode),
      this.getBroadbandSpeed(postcode),
      this.getSoldPrices(postcode),
    ]);

    return [schools, crime, flood, broadband, soldPrices]
      .filter((r): r is PromiseFulfilledResult<MarketDataPoint> => r.status === 'fulfilled')
      .map(r => r.value);
  }
}
