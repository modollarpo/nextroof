import { Injectable, NotFoundException, BadRequestException, ForbiddenException, HttpException, HttpStatus, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { firstValueFrom } from 'rxjs';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ComplianceService } from '../compliance/compliance.service';
import { PropertyMarketingService } from '../property-marketing/property-marketing.service';
import { SubscriptionService } from '../billing/subscription.service';
import { REGIONAL_PLANS, RegionCode } from '../billing/billing.service';
import { EntitlementService } from '../billing/entitlement.service';
import { Property, Media, SavedProperty, SavedSearch, PropertyView } from '../common/entities/entities';
import { PostcodeService } from '../postcode/postcode.service';
import { StorageService } from '../common/storage/storage.interface';
import { PortalScraperAdapter } from '../integrations/playwright/portal-scraper.adapter';
import { RegionService } from '../region/region.service';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

// â”€â”€ DTOs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export interface CreatePropertyDto {
  listingType: 'lettings' | 'rental' | 'rent' | 'sale' | 'commercial';
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  price: number;
  currency: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  postcode: string;
  countryCode: string;
  lat: number;
  lon: number;
  sqm?: number;
  sqft?: number;
  floor?: number;
  totalFloors?: number;
  receptions?: number;
  yearBuilt?: number;
  epcRating?: string;
  features?: string[];
  nearbyAmenities?: string[];
  description?: string;
  agentId: string;
  landlordId?: string;
  agencyId?: string;
  regionCode: string;
  tenure?: string;
  councilTaxBand?: string;
  serviceCharge?: number;
  groundRent?: number;
  deposit?: number;
  holdingDeposit?: number;
  pricePerWeek?: number;
  parking?: string;
  garden?: boolean;
  ensuite?: boolean;
  furnished?: string;
  petFriendly?: boolean;
  evCharging?: boolean;
  availabilityDate?: string;
}

export interface SearchPropertiesDto {
  postcode?: string;
  lat?: number;
  lon?: number;
  radiusKm?: number;
  listingType?: string;
  propertyTypes?: string[];
  minBeds?: number;
  maxBeds?: number;
  minPrice?: number;
  maxPrice?: number;
  minSqm?: number;
  features?: string[];
  epcRatings?: string[];
  keywords?: string;
  sortBy?: 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'nearest';
  page?: number;
  limit?: number;
  polygon?: Array<[number, number]> | string; // vertices as [lat, lng]; JSON string or array
  excludeId?: string;
  postcodeArea?: string;
  regionCode?: string;
}

const PROPERTY_INDEX = 'nextroof_properties';

@Injectable()
export class PropertiesService {
  private readonly logger = new Logger(PropertiesService.name);

  constructor(
    @InjectRepository(Property) private properties: Repository<any>,
    @InjectRepository(Media) private media: Repository<any>,
    @InjectRepository(SavedProperty) private savedProperties: Repository<any>,
    @InjectRepository(SavedSearch) private savedSearches: Repository<any>,
    @InjectRepository(PropertyView) private propertyViews: Repository<any>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private emitter: EventEmitter2,
    private config: ConfigService,
    private readonly http: HttpService,
    @Inject(forwardRef(() => ComplianceService)) private complianceService: ComplianceService,
    @Inject(forwardRef(() => PropertyMarketingService)) private marketingService: PropertyMarketingService,
    @Inject(forwardRef(() => SubscriptionService)) private subscriptionService: SubscriptionService,
    private readonly entitlement: EntitlementService,
    private readonly postcodeService: PostcodeService,
    private readonly portalScraper: PortalScraperAdapter,
    private readonly region: RegionService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // CREATE & UPDATE
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async createProperty(dto: CreatePropertyDto, agencyId: string, user?: any): Promise<any> {
    const d = dto as any;
    // Defensive: portal/agency imports can send string fields as objects or
    // arrays (e.g. postcode as {outcode,incode}). Coerce known string fields so
    // the downstream .replace/.match/.split calls never throw on a non-string.
    if (d.postcode != null) d.postcode = String(d.postcode);
    if (d.address != null) d.address = String(d.address);
    if (d.url != null) d.url = String(d.url);
    if (d.title != null) d.title = String(d.title);
    if (d.city != null) d.city = Array.isArray(d.city) ? String(d.city[0] ?? '') : String(d.city);
    const effectiveAgencyId = agencyId || d.agencyId;
    if (!effectiveAgencyId) throw new BadRequestException('Agency ID is required to create a property');

    // â”€â”€ PLAN GATING: Enforce subscription state + listing limits â”€â”€
    const ep = await this.entitlement.assertSubscriptionActive(effectiveAgencyId);
    const unitLimit = ep.unitLimit;

    if (unitLimit !== -1) {
      const propertyCount = await this.properties.count({
        where: { agencyId: effectiveAgencyId, deletedAt: undefined as any },
      });
      if (propertyCount >= unitLimit) {
        throw new HttpException(
          {
            message: `Listing limit reached (${propertyCount}/${unitLimit}) on the ${ep.planName} plan. Upgrade to create more listings.`,
            upgrade: true,
            code: 'LISTING_LIMIT_REACHED',
            current: propertyCount,
            limit: unitLimit,
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
    }
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    const isLandlord = user?.role === 'landlord';

    const overrides: any = {
      agencyId: effectiveAgencyId,
      status: d.status || 'draft',
      externalRef: this.generateRef(d.propertyType, d.postcode),
      countryCode: d.countryCode || 'GB',
      regionCode: user?.regionCode ?? (d.countryCode || 'GB'),
      geoPoint: (d.lat != null && d.lon != null)
        ? { type: 'Point', coordinates: [d.lon, d.lat] }
        : undefined,
    };

    if (isLandlord) {
      overrides.agentId = user.sub;
      overrides.landlordId = user.sub;
    } else if (user?.sub) {
      overrides.agentId = user.sub;
    }
    if (!overrides.agentId) {
      overrides.agentId = effectiveAgencyId;
    }

    const { lat, lon, sqft, sqm, floor, totalFloors, receptions, parking, garden, ensuite, furnished, nearbyAmenities, tenure, councilTaxBand, serviceCharge, groundRent, deposit, holdingDeposit, pricePerWeek, petFriendly, evCharging, availabilityDate, ...restDto } = dto as any;
    const metadata: Record<string, any> = {};
    if (parking !== undefined) metadata.parking = parking;
    if (garden !== undefined) metadata.garden = garden;
    if (ensuite !== undefined) metadata.ensuite = ensuite;
    if (furnished !== undefined) metadata.furnished = furnished;
    if (floor !== undefined) metadata.floor = floor;
    if (totalFloors !== undefined) metadata.totalFloors = totalFloors;
    if (nearbyAmenities?.length) metadata.nearbyAmenities = nearbyAmenities;
    if (sqft !== undefined) metadata.sqft = sqft;
    if (sqm !== undefined) metadata.sqm = sqm;
    if (tenure !== undefined) metadata.tenure = tenure;
    if (councilTaxBand !== undefined) metadata.councilTaxBand = councilTaxBand;
    if (serviceCharge !== undefined) metadata.serviceCharge = serviceCharge;
    if (groundRent !== undefined) metadata.groundRent = groundRent;
    if (receptions !== undefined) metadata.receptions = receptions;
    if (deposit !== undefined) metadata.deposit = deposit;
    if (holdingDeposit !== undefined) metadata.holdingDeposit = holdingDeposit;
    if (pricePerWeek !== undefined) metadata.pricePerWeek = pricePerWeek;
    if (petFriendly !== undefined) metadata.petFriendly = petFriendly;
    if (evCharging !== undefined) metadata.evCharging = evCharging;
    if (availabilityDate !== undefined) metadata.availabilityDate = availabilityDate;

    const property = this.properties.create({ ...restDto, ...overrides, ...(Object.keys(metadata).length ? { metadata } : {}) });
    await this.properties.save(property);

    try {
      await this.syncToPortalTable(property.id);
      await this.kafka.emit('property.created', {
        propertyId: property.id, agencyId: effectiveAgencyId,
        listingType: dto.listingType,
      });
      this.emitter.emit('kiki.property.valuation_requested', { propertyId: property.id });
    } catch (e: any) {
      this.logger.warn(`Post-create side effects failed for ${property.id}: ${e.message}`);
    }

    return property;
  }

  /** Region profile fallback currency when a profile row is missing. Region
   *  codes double as ISO country codes (GB, NG, GH, KE, ZA, AE, USâ€¦). */
  private regionCurrencyFallback(regionCode: string): string {
    const map: Record<string, string> = {
      GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
      US: 'USD', IN: 'INR', CA: 'CAD', AU: 'AUD', IE: 'EUR', MY: 'MYR', SG: 'SGD',
    };
    return map[regionCode] || 'GBP';
  }

  /** Resolve the region/currency/country context for a property import from the
   *  importing user's region (authoritative region profile) rather than the
   *  old hardcoded UK/GBP. countryCode mirrors the region code (ISO country). */
  private async resolveRegionContext(user?: any, listing?: any): Promise<{ regionCode: string; currency: string; countryCode: string }> {
    const regionCode = String((listing as any)?.regionCode || user?.regionCode || 'GB').toUpperCase();
    let currency = String(user?.currency || user?.preferredCurrency || '');
    try {
      const profile = await this.region.getProfile(regionCode);
      currency = profile.currency || currency;
    } catch {
      // fall through to fallback map below
    }
    if (!currency) currency = this.regionCurrencyFallback(regionCode);
    return { regionCode, currency, countryCode: regionCode };
  }

  async importFromPortalListing(listing: {
    portal: string;
    title?: string;
    address: string;
    postcode: string;
    price: number;
    priceFrequency?: string;
    bedrooms?: number;
    bathrooms?: number;
    receptions?: number;
    propertyType?: string;
    description?: string;
    images?: string[];
    floorPlans?: string[];
    url?: string;
    features?: string[];
    epc?: string;
    deposit?: number;
    holdingDeposit?: number;
    councilTaxBand?: string;
    furnished?: string;
    petFriendly?: boolean;
    availabilityDate?: string;
    agentName?: string;
    agentPhone?: string;
    agentCompany?: string;
    agentEmail?: string;
    /** Tag the imported listing as Commercial (offices / retail / industrial / land). */
    commercial?: boolean;
    /** Floor area in square metres/square feet for commercial imports. */
    sqft?: number;
    sqm?: number;
  }, agencyId: string, user?: any  ): Promise<any> {
    // Defensive: scraped/bulk-import listings can carry fields as objects or
    // arrays (e.g. postcode as {outcode,incode}). Coerce the string fields we
    // rely on so downstream .replace/.match/.split calls never throw.
    if (listing.postcode != null) (listing as any).postcode = String(listing.postcode);
    if (listing.address != null) (listing as any).address = String(listing.address);
    if (listing.url != null) (listing as any).url = String(listing.url);
    if (listing.title != null) (listing as any).title = String(listing.title);
    if (listing.agentName != null) (listing as any).agentName = String(listing.agentName);
    if (listing.agentCompany != null) (listing as any).agentCompany = String(listing.agentCompany);
    if (listing.agentEmail != null) (listing as any).agentEmail = String(listing.agentEmail);
    if (listing.agentPhone != null) (listing as any).agentPhone = String(listing.agentPhone);
    if (Array.isArray((listing as any).images)) (listing as any).images = (listing as any).images.filter((x: any) => typeof x === 'string');
    if (Array.isArray((listing as any).floorPlans)) (listing as any).floorPlans = (listing as any).floorPlans.filter((x: any) => typeof x === 'string');
    if (Array.isArray((listing as any).features)) (listing as any).features = (listing as any).features.filter((x: any) => typeof x === 'string');

    // â”€â”€ ADDRESS PARSER: UK portal display addresses look like
    //    "Flat 5, Dingle Lane, Solihull, B91" (or with a full "B91 2AB").
    //    Last comma segment is the postcode (full or outcode); the segment
    //    before it is the town/city. Everything earlier is the street. â”€â”€
    const parseDisplayAddress = (full: string, knownPostcode?: string): { street: string; city: string; postcode: string } => {
      const pcRe = /\b([A-Z]{1,2}\d[A-Z\d]?)(?:\s*(\d[A-Z]{2}))?\b/i;
      let postcode = '';
      const kp = String(knownPostcode || '').match(pcRe);
      if (kp) postcode = (kp[1] + (kp[2] || '')).replace(/\s+/g, '').toUpperCase();
      let s = String(full || '').trim();
      const inStr = s.match(pcRe);
      if (inStr) {
        const found = (inStr[1] + (inStr[2] || '')).replace(/\s+/g, '').toUpperCase();
        postcode = postcode || found;
        s = s.replace(inStr[0], ' ').replace(/\s{2,}/g, ' ').trim();
      }
      const isLondon = /^(E|EC|N|NW|NE|SE|SW|W|WC)\d/i.test(postcode) || /\blondon\b/i.test(s);
      let city = isLondon ? 'London' : '';
      let street = s;
      if (/\blondon\b/i.test(street)) {
        street = street.replace(/,?\s*\blondon\b\s*/gi, ', ').replace(/,\s*,/g, ',').replace(/^\s*,/, '').replace(/,\s*$/, '').trim();
        if (!city) city = 'London';
      }
      const parts = street.split(',').map((x) => x.trim()).filter(Boolean);
      if (!city && parts.length > 1) {
        city = parts[parts.length - 1];
        street = parts.slice(0, -1).join(', ');
      }
      street = street.replace(/^\s*,/, '').replace(/,\s*$/, '').trim();
      return { street, city, postcode };
    };

    if (!agencyId) throw new BadRequestException('Agency ID is required');

    // â”€â”€ REGION / CURRENCY CONTEXT â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Imports are region-aware: currency, country and geocoding come from the
    // importing user's region profile (not the old hardcoded UK/GBP). Region
    // codes double as ISO country codes (GB, NG, GH, KE, ZA, AEâ€¦).
    const regionCtx = await this.resolveRegionContext(user, listing);

    // â”€â”€ DEDUP CHECK â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // 1) Exact portal identity (stable "-id-<ref>" token / portal URL) within
    //    the same agency â†’ blocks re-importing the very same portal listing.
    // 2) Cross-portal aware: the same physical home listed on different portals
    //    is only merged WITHIN ONE agency when normalised postcode + price
    //    (within Â±10%) + bedrooms + property type + region/currency all match,
    //    so distinct homes in a postcode are never collapsed. Dedup stays scoped
    //    per agencyId â€” different agencies/agents may still each list the same
    //    property with their own row.
    const portalUrl = listing.url ? String(listing.url).split('?')[0] : '';
    const portalRef = (String(listing.url || '').match(/-id-([a-z0-9]+)(?:[/?]|$)/i) || [])[1] || '';
    if (portalRef || portalUrl) {
      const existing = await this.dataSource.query(
        `SELECT id FROM crm.properties
         WHERE "agencyId" = $1 AND "deletedAt" IS NULL
           AND ((NULLIF($2,'') IS NOT NULL AND metadata->>'portalRef' = $2)
             OR (NULLIF($3,'') IS NOT NULL AND metadata->>'portalUrl' = $3))
         LIMIT 1`,
        [agencyId, portalRef, portalUrl],
      );
      if (existing?.length) {
        throw new BadRequestException(`This listing is already imported (property ${existing[0].id}).`);
      }
    }

    const isCommercial = !!(listing as any).commercial || /commercial/.test(String(listing.portal || ''));
    const listingType = isCommercial ? 'commercial' : (listing.priceFrequency === 'pw' || listing.priceFrequency === 'pm' ? 'rental' : 'sale');
    const normPostcode = String(listing.postcode || '').replace(/\s+/g, '').toUpperCase();
    // UK outcode (e.g. 'CV1', 'M1', 'EC1A', 'SW1A') tolerates full-vs-outcode
    // postcode drift between scrapes so the same home is never re-imported when
    // one run yields 'CV1 2AB' and another only 'CV1' (or a slightly different
    // full postcode). Falls back to the full postcode for non-UK regions (NG,
    // GH, KE, ZA, AE ...) where no outcode concept exists.
    const normOutcode = (normPostcode.match(/^[A-Z]{1,2}\d{1,2}[A-Z]?/) || [])[0] || normPostcode;
    const price = Math.round(Number(listing.price) || 0);
    const beds = Number(listing.bedrooms) || 0;
    const ptype = String(listing.propertyType || '').toLowerCase();

    // Normalise the street portion of the display address so the cross-portal
    // dedup keys on the SAME PHYSICAL HOME (street + postcode + price + beds +
    // type), not just postcode+price+beds+type (which could falsely merge two
    // genuinely different homes in the same postcode at the same price).
    const parsedForDedup = parseDisplayAddress(listing.address, listing.postcode);
    const normStreetIn = (parsedForDedup.street || '').replace(/\s+/g, '').toUpperCase();
    const normAddress = normStreetIn || undefined;

    if (normPostcode && price > 0) {
      // The same PHYSICAL HOME is the dedup unit. Portal refs/URLs are unstable
      // across scrapes (new "-id-<token>" values) and prices drift between
      // portals/runs, so requiring price Â±10% + bedrooms + type on top of an
      // exact street+postcode match caused the same home to slip through as a
      // "different" listing. Instead, key on the stable signal: same agency +
      // region + currency + listingType + postcode + normalised street address.
      // A strict price/beds/type fallback is only used when no street could be
      // parsed (to avoid merging different homes that share a postcode).
      if (normAddress) {
        const dup = await this.dataSource.query(
          `SELECT id FROM crm.properties
           WHERE "agencyId" = $1 AND "deletedAt" IS NULL
             AND "regionCode" = $2 AND "currency" = $3
             AND "listingType" = $4
             AND (REPLACE(UPPER("postcode"),' ','') = $5
               OR substring(UPPER(REPLACE("postcode",' ','')) from '^[A-Z]{1,2}[0-9]{1,2}[A-Z]?') = $7)
             AND REPLACE(UPPER(COALESCE("addressLine1",'')),' ','') = $6
           LIMIT 1`,
          [agencyId, regionCtx.regionCode, regionCtx.currency, listingType, normPostcode, normAddress, normOutcode],
        );
        if (dup?.length) {
          throw new BadRequestException(`This listing is already imported (property ${dup[0].id}).`);
        }
      } else {
        const dup = await this.dataSource.query(
          `SELECT id FROM crm.properties
           WHERE "agencyId" = $1 AND "deletedAt" IS NULL
             AND "regionCode" = $2 AND "currency" = $3
             AND "listingType" = $4
             AND (REPLACE(UPPER("postcode"),' ','') = $5
               OR substring(UPPER(REPLACE("postcode",' ','')) from '^[A-Z]{1,2}[0-9]{1,2}[A-Z]?') = $10)
             AND "price" BETWEEN $6 AND $7 AND "bedrooms" = $8
             AND $9::text <> '' AND LOWER(COALESCE("propertyType",'')) = $9
           LIMIT 1`,
          [agencyId, regionCtx.regionCode, regionCtx.currency, listingType, normPostcode, Math.max(0, Math.round(price * 0.9)), Math.round(price * 1.1), beds, ptype, normOutcode],
        );
        if (dup?.length) {
          throw new BadRequestException(`This listing is already imported (property ${dup[0].id}).`);
        }
      }
    }

    // â”€â”€ AGENCY DETAIL ENRICHMENT: pull full gallery/description/bathrooms from the listing page â”€â”€
    if (listing.url && /reedsrains\.co\.uk|your-move\.co\.uk/i.test(listing.url)) {
      try {
        const rich = await this.portalScraper.enrichAgencyListing(listing.url);
        if (rich?.success && rich.listing) {
          const src: any = rich.listing;
          if (src.images?.length > (listing.images?.length || 0)) listing.images = src.images;
          if (!listing.description && src.description) listing.description = src.description;
          if (!listing.bathrooms && src.bathrooms) listing.bathrooms = src.bathrooms;
          if (!listing.receptions && src.receptions) listing.receptions = src.receptions;
          if (!listing.bedrooms && src.bedrooms) listing.bedrooms = src.bedrooms;
          if (!listing.propertyType && src.propertyType) listing.propertyType = src.propertyType;
          if (!listing.councilTaxBand && src.councilTaxBand) listing.councilTaxBand = src.councilTaxBand;
          if (!listing.epc && (src.epc || src.epcRating)) listing.epc = src.epc || src.epcRating;
          if (src.floorPlans?.length && !listing.floorPlans?.length) listing.floorPlans = src.floorPlans;
          for (const k of ['tenure', 'parking', 'furnished', 'availabilityDate'] as const) {
            const v = (src as any)[k];
            if (v && !(listing as any)[k]) (listing as any)[k] = v;
          }
          for (const k of ['serviceCharge', 'groundRent', 'deposit', 'holdingDeposit'] as const) {
            const v = Number((src as any)[k]);
            if (v > 0 && !Number((listing as any)[k])) (listing as any)[k] = v;
          }
          if ((listing as any).petFriendly === undefined && (src as any).petFriendly !== undefined) (listing as any).petFriendly = (src as any).petFriendly;
          if ((listing as any).evCharging === undefined && (src as any).evCharging !== undefined) (listing as any).evCharging = (src as any).evCharging;
          if ((listing as any).garden === undefined && (src as any).garden !== undefined) (listing as any).garden = (src as any).garden;
          if (src.features?.length && !(listing.features?.length)) listing.features = src.features;
          // Description-derived counts only fill gaps
          for (const k of ['bedrooms', 'bathrooms', 'receptions'] as const) {
            const v = Number((src as any)[k]) || 0;
            if (v > 0 && !Number((listing as any)[k])) (listing as any)[k] = v;
          }
          if (listing.priceFrequency === undefined && src.priceFrequency) listing.priceFrequency = src.priceFrequency;
          if (!listing.agentPhone && src.agentPhone) listing.agentPhone = src.agentPhone;
          if (!listing.agentName && (src as any).agentName) listing.agentName = (src as any).agentName;
          if (!listing.agentCompany && (src as any).agentCompany) listing.agentCompany = (src as any).agentCompany;
          if (!listing.agentEmail && (src as any).agentEmail) listing.agentEmail = (src as any).agentEmail;
        }
      } catch (e: any) {
        this.logger.warn(`Agency enrichment failed (${listing.url}): ${e.message}`);
      }
    }

    // â”€â”€ PARSE ADDRESS (street/city/postcode) for forward normalisation â”€â”€
    // (`listingType` and the dedup postcode were already resolved above.)
    const parsed = parseDisplayAddress(listing.address, listing.postcode);

    // â”€â”€ GEOCODE: Resolve location â†’ lat/lon â”€â”€
    // UK uses the dedicated postcode service; other regions fall back to a
    // country-aware Nominatim lookup so imports are location-correct.
    let lat = 0;
    let lon = 0;
    let geo: any[] = [];
    try {
      if (regionCtx.countryCode === 'GB') {
        geo = (await this.postcodeService.lookupUK(parsed.postcode || listing.postcode)) as any[];
      } else {
        geo = (await this.postcodeService.lookupInternational(parsed.postcode || listing.postcode, regionCtx.countryCode)) as any[];
      }
      if (geo?.length && geo[0].latitude && geo[0].longitude) {
        lat = geo[0].latitude;
        lon = geo[0].longitude;
      }
    } catch (e: any) {
      this.logger.warn(`Geocoding failed for ${listing.postcode}: ${e.message}`);
    }
    // Non-GB postcode lookups are stubbed (no coords) â†’ geocode the full,
    // country-qualified display address via Nominatim.
    if ((!lat || !lon) && regionCtx.countryCode !== 'GB') {
      try {
        const fullAddress = [parsed.city || parsed.street, parsed.street, parsed.postcode || listing.postcode, regionCtx.countryCode]
          .filter((x) => x).join(', ');
        const geoRes = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fullAddress)}&limit=1`,
          { headers: { 'User-Agent': 'NextRoof/1.0' } },
        );
        const geoData = await geoRes.json() as Array<{ lat: string; lon: string }>;
        if (geoData?.length) {
          lat = parseFloat(geoData[0].lat);
          lon = parseFloat(geoData[0].lon);
        }
      } catch { /* non-fatal */ }
    }

    // â”€â”€ ADDRESS NORMALISATION: `parsed` (street/city/postcode) is computed above â”€â”€
    const geoRow: any = geo?.[0];
    // Geocoders (and some scrapers) can return town/admin_district as an ARRAY
    // (e.g. postcodes.io outcode -> `["Coventry"]`) or an object. Coerce to a
    // clean first string so the `city` text column never stores "{"Coventry"}".
    const firstString = (v: any): string => {
      if (v == null) return '';
      if (typeof v === 'string') return v.trim();
      if (Array.isArray(v)) return firstString(v[0]);
      if (typeof v === 'object') return firstString((v as any).name ?? (v as any).town ?? (v as any).district ?? (v as any)[0]);
      return String(v).trim();
    };
    let city =
      firstString(parsed.city) ||
      firstString((listing as any).city) ||
      firstString(geoRow?.town) ||
      firstString(geoRow?.line3) ||
      firstString(geoRow?.line2) ||
      firstString(geoRow?.county) ||
      '';
    if (!city && listing.postcode && !/^[A-Z]{1,2}\d/.test(listing.postcode)) {
      try {
        const pcGeo = await this.portalScraper.geocodePostcode(listing.postcode);
        city = firstString(pcGeo.town) || firstString(pcGeo.district) || '';
      } catch { /* non-fatal */ }
    }
    if (!city && parsed.postcode && /^(E|EC|N|NW|SE|SW|W|WC)\d/i.test(parsed.postcode)) city = 'London';
    const esc = (s: any) => String(s ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const stripTails: RegExp[] = [];
    if (listing.postcode) stripTails.push(new RegExp(`\\s*,?\\s*${esc(listing.postcode)}\\s*$`, 'i'));
    if (parsed.postcode && parsed.postcode !== listing.postcode) stripTails.push(new RegExp(`\\s*,?\\s*${esc(parsed.postcode)}\\s*$`, 'i'));
    if (city) stripTails.push(new RegExp(`\\s*,?\\s*${esc(city)}\\s*$`, 'i'));
    const cleanAddress = (s?: string) => {
      if (!s) return s;
      let out = s;
      for (const re of stripTails) out = out.replace(re, '').trim();
      return out || s;
    };

    const dto: any = {
      listingType,
      // Imported portal listings are real, on-market properties: publish them
      // immediately so they are visible on the public site / map search (the
      // public tables only expose status='published' rows). Admins can unpublish
      // afterwards. Ownership still resolves to the scraped external agent.
      status: 'published',
      publishedAt: new Date(),
      propertyType: listing.propertyType || 'flat',
      bedrooms: listing.bedrooms || 0,
      bathrooms: listing.bathrooms || 0,
      price: Math.round(listing.price),
      currency: regionCtx.currency,
      regionCode: regionCtx.regionCode,
      addressLine1: cleanAddress(parsed.street) || cleanAddress(listing.address) || listing.address,
      city: city || '',
      postcode: parsed.postcode || listing.postcode,
      countryCode: regionCtx.countryCode,
      lat,
      lon,
      description: listing.description || '',
      features: listing.features || [],
      epcRating: listing.epc || undefined,
      receptions: listing.receptions || 0,
      deposit: listing.deposit || undefined,
      holdingDeposit: listing.holdingDeposit || undefined,
      councilTaxBand: listing.councilTaxBand || undefined,
      furnished: listing.furnished || undefined,
      petFriendly: listing.petFriendly,
      availabilityDate: listing.availabilityDate || undefined,
      tenure: (listing as any).tenure || undefined,
      parking: (listing as any).parking || undefined,
      serviceCharge: Number((listing as any).serviceCharge) || undefined,
      groundRent: Number((listing as any).groundRent) || undefined,
      evCharging: (listing as any).evCharging === undefined ? undefined : (listing as any).evCharging,
      garden: (listing as any).garden === undefined ? undefined : (listing as any).garden,
      pricePerWeek: listing.priceFrequency === 'pw' ? Math.round(listing.price) : undefined,
      sqft: (listing as any).sqft !== undefined ? Number((listing as any).sqft) : undefined,
      sqm: (listing as any).sqm !== undefined ? Number((listing as any).sqm) : undefined,
    };

    if (listingType === 'commercial' && !dto.propertyType) dto.propertyType = 'commercial';

    const property = await this.createProperty(dto, agencyId, user);

    // â”€â”€ AGENCY + AGENT ATTRIBUTION (de-dupe by brand) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Every imported portal listing is attributed to ONE agency per brand and
    // to a single NextRoof platform agent â€” never a per-branch scraped user.
    // This prevents duplicate agent/agency records (e.g. "Your Move" vs
    // "Your Move Bedforth") from accumulating on every import.
    const brand =
      listing.portal === 'reedsrains' ? 'Reeds Rains'
        : listing.portal === 'yourmove' ? 'Your Move'
          : listing.portal === 'savills' ? 'Savills'
            : '';
    const agentMeta = {
      name: listing.agentName || '',
      company: listing.agentCompany || brand || '',
      phone: listing.agentPhone || '',
      email: listing.agentEmail || '',
    };
    const brandName = agentMeta.company || agentMeta.name || '';
    let brandAgencyId: string | null = null;
    let nextroofAgentId: string | null = null;
    try {
      if (brandName.trim()) brandAgencyId = await this.upsertBrandAgency(brandName);
    } catch (e: any) {
      this.logger.warn(`Brand agency provisioning failed for import: ${e.message}`);
    }
    try {
      nextroofAgentId = await this.getOrCreateNextroofAgent(agencyId);
    } catch (e: any) {
      this.logger.warn(`NextRoof agent provisioning failed for import: ${e.message}`);
    }

    try {
      // The property is attributed to the brand agency (so its public profile
      // lists these listings) and to the single NextRoof platform agent. If a
      // brand could not be resolved, the property stays under the importing
      // admin agency. Plan gating/entitlement already ran against the importer.
      await this.properties.update(property.id, {
        ...(brandAgencyId ? { agencyId: brandAgencyId } : {}),
        ...(nextroofAgentId ? { agentId: nextroofAgentId } : {}),
        metadata: {
          ...(property.metadata || {}),
          importedFrom: listing.portal,
          portalUrl,
          portalRef,
          portalTitle: listing.title,
          importedAt: new Date().toISOString(),
          importedBy: user?.sub || null,
          agent: { ...agentMeta, userId: nextroofAgentId, agencyId: brandAgencyId },
        },
      });
    } catch (e: any) {
      this.logger.warn(`Metadata/agent update failed for ${property.id}: ${e.message}`);
    }

    // â”€â”€ IMAGE RE-HOSTING: Download portal images â†’ Azure Blob â”€â”€
    let importedImages = 0;
    if (listing.images?.length) {
      for (let i = 0; i < listing.images.length; i++) {
        const imageUrl = listing.images[i];
        if (!imageUrl || typeof imageUrl !== 'string') continue;
        let storedUrl = imageUrl;
        try {
          const downloaded = await firstValueFrom(
            this.http.get(imageUrl, { responseType: 'arraybuffer', timeout: 10000 }),
          );
          const ext = this.guessImageExt(imageUrl, String(downloaded.headers?.['content-type'] || ''));
          const blobKey = `property-images/${property.id}/${i}${ext}`;
          const contentType = String(downloaded.headers?.['content-type'] || 'image/jpeg');
          await this.storage.upload('property-images', blobKey, Buffer.from(downloaded.data), {
            contentType,
            public: true,
          });
          storedUrl = `https://nextroofstagings1storage.blob.core.windows.net/property-images/${blobKey}`;
        } catch (e: any) {
          this.logger.warn(`Image download failed (${imageUrl}): ${e.message} â€” keeping original URL`);
        }
        try {
          await this.dataSource.query(
            `INSERT INTO crm.media ("propertyId", "agencyId", "mediaType", url, "sortOrder", "isPrimary", "caption", "createdAt")
             VALUES ($1, $2, 'image', $3, $4, $5, $6, NOW())`,
            [property.id, agencyId, storedUrl, i, i === 0, listing.title || null],
          );
        } catch (e: any) {
          this.logger.warn(`Media insert failed for ${property.id}: ${e.message}`);
        }
        importedImages++;
      }
    }

    // â”€â”€ FLOOR PLANS: download â†’ Azure Blob, stored as mediaType 'floorplan' â”€â”€
    let importedFloorPlans = 0;
    const floorPlans = listing.floorPlans || [];
    for (let i = 0; i < floorPlans.length; i++) {
      const fpUrl = floorPlans[i];
      if (!fpUrl || typeof fpUrl !== 'string') continue;
      let storedUrl = fpUrl;
      try {
        const downloaded = await firstValueFrom(
          this.http.get(fpUrl, { responseType: 'arraybuffer', timeout: 10000 }),
        );
        const ext = this.guessImageExt(fpUrl, String(downloaded.headers?.['content-type'] || ''));
        const blobKey = `property-images/${property.id}/floorplan-${i}${ext}`;
        await this.storage.upload('property-images', blobKey, Buffer.from(downloaded.data), {
          contentType: String(downloaded.headers?.['content-type'] || 'image/jpeg'),
          public: true,
        });
        storedUrl = `https://nextroofstagings1storage.blob.core.windows.net/property-images/${blobKey}`;
      } catch (e: any) {
        this.logger.warn(`Floor plan download failed (${fpUrl}): ${e.message} â€” keeping original URL`);
      }
      try {
        await this.dataSource.query(
          `INSERT INTO crm.media ("propertyId", "agencyId", "mediaType", url, "sortOrder", "isPrimary", "caption", "createdAt")
           VALUES ($1, $2, 'floorplan', $3, $4, false, $5, NOW())`,
          [property.id, agencyId, storedUrl, i, 'Floor plan'],
        );
      } catch (e: any) {
        this.logger.warn(`Floor plan media insert failed for ${property.id}: ${e.message}`);
      }
      importedFloorPlans++;
    }

    // â”€â”€ COMPLIANCE SEEDING: EPC from scraped rating (+ optional staging waiver) â”€â”€
    // Locked to admin/super_admin actors only â€” other roles never get seeded
    // documents even if import endpoints are later opened up.
    const actorRole = String(user?.role || '').toLowerCase();
    if (actorRole === 'admin' || actorRole === 'super_admin') {
      await this.seedImportCompliance(property.id, listing, listingType);
    } else {
      this.logger.warn(`Compliance seeding skipped for role '${actorRole}' on property ${property.id}`);
    }

    // Sync the freshly imported media (photos / floor plans / videos) into the
    // denormalized portal table so images render immediately on the public
    // frontend (which reads properties.properties.photos), without requiring a
    // manual "save" afterwards.
    await this.syncToPortalTable(property.id).catch(e =>
      this.logger.warn(`Portal sync after import failed for ${property.id}: ${e.message}`)
    );

    return {
      ...property,
      importedImages,
      importedFloorPlans,
      importedAgency: brandAgencyId
        ? { id: brandAgencyId, name: agentMeta.company || agentMeta.name || '' }
        : null,
      importedAgent: nextroofAgentId
        ? { id: nextroofAgentId, name: 'NextRoof', company: agentMeta.company || agentMeta.name || '' }
        : null,
    };
  }

  /**
   * â”€â”€ AGENCY IMPORT (admin) â”€â”€
   * Config-driven bulk importer. The scraper adapter already supports 8 agency /
   * portal sources (Rightmove, Zoopla, OnTheMarket, PrimeLocation, OpenRent,
   * Savills, Reeds Rains, Your Move). To add another agency, register it below
   * AND add a corresponding scraper on PortalScraperAdapter â€” nothing else
   * changes. Each discovered listing is fed through the same importFromPortalListing
   * pipeline (geocode, dedup, agent provisioning, image re-hosting, auto-publish).
   */
  private readonly IMPORTABLE_AGENCIES: Array<{ key: string; label: string }> = [
    { key: 'rightmove', label: 'Rightmove' },
    { key: 'zoopla', label: 'Zoopla' },
    { key: 'onthemarket', label: 'OnTheMarket' },
    { key: 'primelocation', label: 'PrimeLocation' },
    { key: 'openrent', label: 'OpenRent' },
    { key: 'spareroom', label: 'SpareRoom' },
    { key: 'savills', label: 'Savills' },
    { key: 'reedsrains', label: 'Reeds Rains' },
    { key: 'yourmove', label: 'Your Move' },
    { key: 'purplebricks', label: 'Purplebricks' },
    // â”€â”€ Commercial sources (Rightmove + OnTheMarket commercial, plus agency
    //    fallbacks so a commercial import still finds listings even when the
    //    big portals return nothing). â”€â”€
    { key: 'rightmove-commercial', label: 'Rightmove Commercial' },
    { key: 'onthemarket-commercial', label: 'OnTheMarket Commercial' },
    { key: 'primelocation-commercial', label: 'PrimeLocation Commercial' },
    { key: 'savills-commercial', label: 'Savills Commercial' },
    { key: 'knightfrank-commercial', label: 'Knight Frank Commercial' },
  ];

  getImportableAgencies(): Array<{ key: string; label: string }> {
    return this.IMPORTABLE_AGENCIES.map((a) => ({ ...a }));
  }

  async agencyImport(
    dto: {
      portals?: string[];
      postcode: string;
      listingType?: 'rent' | 'sale';
      agencyId: string;
      limit?: number;
    },
    user?: any,
  ): Promise<any> {
    const listingType = dto.listingType || 'rent';
    const postcode = String(dto.postcode || '').trim().toUpperCase();
    if (!postcode) throw new BadRequestException('Postcode is required');
    const wanted = dto.portals && dto.portals.length
      ? dto.portals
      : this.IMPORTABLE_AGENCIES.map((a) => a.key);

    const scraped = await this.portalScraper.searchAllPortals(postcode, {
      listingType,
      maxResults: dto.limit || 40,
      agencyId: dto.agencyId,
      portals: wanted,
    });

    const results: any[] = [];
    let imported = 0;
    for (const key of wanted) {
      const r: any = scraped[key];
      const list = Array.isArray(r?.data) ? r.data : [];
      if (!list.length) {
        results.push({
          portal: key,
          success: false,
          found: 0,
          imported: 0,
          reason: r && !r.success ? r.error : 'No listings in this area',
        });
        continue;
      }
      let importedCount = 0;
      let skipped = 0;
      const perListing: any[] = [];
      for (const item of list) {
        if ((item as any).imported) { skipped++; continue; }
        try {
          const res = await this.importFromPortalListing({ ...item, portal: key }, dto.agencyId, user);
          importedCount++;
          perListing.push({ success: true, id: res.id, title: item.title || item.address });
        } catch (e: any) {
          perListing.push({ success: false, error: e?.message || String(e), title: item.title || item.address });
        }
      }
      imported += importedCount;
      results.push({
        portal: key,
        success: importedCount > 0,
        found: list.length,
        imported: importedCount,
        skipped,
        listings: perListing,
      });
    }
    return { imported, requestedAgencies: wanted, results };
  }

  /**
   * Imported listings rarely ship certificates. The EPC rating IS scraped from
   * the portal, so that document can be honestly marked verified. The remaining
   * legal certificates (EICR, How to Rent, Right to Rent, TDP, Legionella,
   * Smoke/CO) do not exist yet â€” they are only seeded when
   * COMPLIANCE_IMPORT_WAIVER=true (staging testing), clearly labeled as waivers.
   * Production default keeps the compliance gate fully strict.
   */
  private async seedImportCompliance(propertyId: string, listing: any, listingType: string): Promise<void> {
    try {
      const docs: Array<{ key: string; label: string; expiryMonths?: number }> = [];
      if (listing.epc || listing.epcRating) {
        docs.push({
          key: 'gb_epc',
          label: `Energy Performance Certificate (EPC) â€” rating ${listing.epc || listing.epcRating} imported from source portal`,
          expiryMonths: 120,
        });
      }
      const waiver = String(this.config.get('COMPLIANCE_IMPORT_WAIVER') || '').toLowerCase() === 'true';
      if (waiver) {
        docs.push(
          { key: 'gb_eicr', label: 'EICR â€” STAGING WAIVER, replace with real certificate', expiryMonths: 60 },
          { key: 'gb_how_to_rent', label: 'How to Rent Guide â€” STAGING WAIVER' },
          { key: 'gb_right_to_rent', label: 'Right to Rent Check â€” STAGING WAIVER' },
          { key: 'gb_deposit_protection', label: 'Tenancy Deposit Protection â€” STAGING WAIVER' },
          { key: 'gb_legionella', label: 'Legionella Risk Assessment â€” STAGING WAIVER', expiryMonths: 24 },
          { key: 'gb_smoke_co_alarms', label: 'Smoke & CO Alarm Compliance â€” STAGING WAIVER' },
        );
      }
      for (const d of docs) {
        const expiry = d.expiryMonths ? new Date(Date.now() + d.expiryMonths * 30.44 * 24 * 3600 * 1000) : null;
        await this.dataSource.query(
          `INSERT INTO compliance.property_documents
             ("propertyId", "documentKey", label, status, "expiryDate", "verifiedAt", "verifiedBy", metadata)
           VALUES ($1, $2, $3, 'verified', $4, NOW(), 'portal-import', $5::jsonb)
           ON CONFLICT ("propertyId", "documentKey") DO NOTHING`,
          [propertyId, d.key, d.label, expiry, JSON.stringify({ source: 'portal-import' })],
        );
      }
      if (docs.length && this.redis?.del) {
        await this.redis.del(`compliance:status:${propertyId}:${listingType}`).catch(() => {});
      }
    } catch (e: any) {
      this.logger.warn(`Import compliance seeding failed: ${e.message}`);
    }
  }

  /**
   * Collapse a real-estate brand/branch name into a canonical, de-duplicatable
   * key. Normalises case/punctuation, strips common legal suffixes, and keeps
   * only the brand core (first two significant tokens) so that "Your Move" and
   * "Your Move Bedforth" both key to "your move".
   */
  private normaliseAgencyName(name: string): string {
    const cleaned = String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(ltd|limited|llp|llc|plc|inc|incorporated|pty|associates?|estates?|auctioneers|uk)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return '';
    // Keep the brand core (first 2 significant tokens) so branch/localities
    // collapse onto the brand, e.g. "your move bedforth" â†’ "your move".
    const tokens = cleaned.split(' ');
    return tokens.slice(0, Math.min(2, tokens.length)).join(' ');
  }

  /** Resolve one agency row per brand, creating it only if it doesn't exist.
   *  Uses the normalised brand name (== the de-dup key) so re-importing the
   *  same brand never creates a duplicate agency. */
  private async upsertBrandAgency(brandName: string): Promise<string> {
    const key = this.normaliseAgencyName(brandName);
    const baseSlug = (key || 'imported-agency').replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 63);
    // Existing agency with the same raw name?
    const byName = await this.dataSource.query(
      `SELECT id, name FROM auth.agencies WHERE status = 'active' AND LOWER(name) = LOWER($1) LIMIT 1`,
      [brandName],
    );
    if (byName?.length) return byName[0].id;
    // Existing agency whose normalised name keys to the same brand core?
    const candidates = await this.dataSource.query(
      `SELECT id, name, slug FROM auth.agencies WHERE status = $1 ORDER BY "createdAt" ASC LIMIT 2000`,
      ['active'],
    );
    for (const c of candidates || []) {
      if (this.normaliseAgencyName(c.name) === key) return c.id;
    }
    // Create the brand agency (de-conflict the slug if it's already taken).
    let slug = baseSlug;
    if (candidates?.some(c => c.slug === slug)) slug = `${baseSlug}-${Date.now().toString(36)}`;
    const inserted = await this.dataSource.query(
      `INSERT INTO auth.agencies (id, name, slug, status, plan, settings, "createdAt", "updatedAt")
       VALUES (uuid_generate_v4(), $1, $2, 'active', 'starter', $3::jsonb, NOW(), NOW())
       RETURNING id`,
      [brandName, slug, JSON.stringify({ autoCreated: true, source: 'portal-import', brandKey: key })],
    );
    return inserted[0].id;
  }

  /** Resolve the single NextRoof platform agent used for all imported portal
   *  listings, so every import is attributed to one agent (never a per-branch
   *  scraped user). Homed under the NextRoof HQ agency when present. */
  private async getOrCreateNextroofAgent(fallbackAgencyId: string): Promise<string> {
    const email = 'imports@nextroof.co.uk';
    const existing = await this.dataSource.query(
      `SELECT id FROM auth.users WHERE email = $1 AND "deletedAt" IS NULL LIMIT 1`,
      [email],
    );
    if (existing?.length) return existing[0].id;
    let agencyId = fallbackAgencyId;
    const hq = await this.dataSource.query(`SELECT id FROM auth.agencies WHERE slug = 'nextroof-hq' LIMIT 1`);
    if (hq?.length) agencyId = hq[0].id;
    const inserted = await this.dataSource.query(
      `INSERT INTO auth.users ("agencyId", email, "passwordHash", role, "firstName", "lastName", phone, status, "isActive", "regionCode", preferences)
       VALUES ($1, $2, '', 'agent', 'NextRoof', 'Imports', NULL, 'active', true, 'GB', $3::jsonb)
       RETURNING id`,
      [agencyId, email, JSON.stringify({ company: 'NextRoof', source: 'platform-agent' })],
    );
    return inserted[0].id;
  }

  private guessImageExt(url: string, contentType?: string): string {
    if (contentType?.includes('png')) return '.png';
    if (contentType?.includes('webp')) return '.webp';
    if (contentType?.includes('gif')) return '.gif';
    if (contentType?.includes('svg')) return '.svg';
    const fromUrl = url.split('?')[0].split('.').pop()?.toLowerCase();
    if (fromUrl && ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(fromUrl)) return `.${fromUrl}`;
    return '.jpg';
  }

  async updateProperty(
    propertyId: string,
    updates: Partial<CreatePropertyDto>,
    agencyId: string,
    userId?: string,
  ): Promise<any> {
    // Find by ID first, then authorize (matches dashboard GET pattern)
    const prop = await this.properties.findOne({ where: { id: propertyId } as any });
    if (!prop) throw new NotFoundException('Property not found');

    // Allow if: user owns it (agent/landlord), same agency, or super_admin
    const isOwner = userId && (
      (prop as any).agentId === userId ||
      (prop as any).landlordId === userId ||
      (prop as any).agencyId === userId ||
      (prop as any).agencyId === agencyId
    );
    if (!isOwner) throw new ForbiddenException('You do not have access to this property');

    // Strip fields that don't exist on the crm.properties entity
    const { lat, lon, sqft, floor, totalFloors, receptions, parking, garden, ensuite, furnished, nearbyAmenities, tenure, councilTaxBand, serviceCharge, groundRent, deposit, holdingDeposit, pricePerWeek, petFriendly, evCharging, availabilityDate, ...rest } = updates as any;

    const geoUpdate = (lat != null && lon != null)
      ? { geoPoint: { type: 'Point', coordinates: [lon, lat] } }
      : {};

    // Merge non-entity fields into the metadata JSONB column (skip empty strings / undefined / null)
    const metadataUpdates: Record<string, any> = {};
    if (parking != null && parking !== '') metadataUpdates.parking = parking;
    if (garden != null && garden !== '') metadataUpdates.garden = garden;
    if (ensuite != null && ensuite !== '') metadataUpdates.ensuite = ensuite;
    if (furnished != null && furnished !== '') metadataUpdates.furnished = furnished;
    if (floor != null && floor !== '') metadataUpdates.floor = floor;
    if (totalFloors != null && totalFloors !== '') metadataUpdates.totalFloors = totalFloors;
    if (nearbyAmenities != null && nearbyAmenities !== '') metadataUpdates.nearbyAmenities = nearbyAmenities;
    if (sqft != null && sqft !== '') metadataUpdates.sqft = sqft;
    if (tenure != null && tenure !== '') metadataUpdates.tenure = tenure;
    if (councilTaxBand != null && councilTaxBand !== '') metadataUpdates.councilTaxBand = councilTaxBand;
    if (serviceCharge != null && serviceCharge !== '') metadataUpdates.serviceCharge = serviceCharge;
    if (groundRent != null && groundRent !== '') metadataUpdates.groundRent = groundRent;
    if (receptions != null && receptions !== '') metadataUpdates.receptions = receptions;
    if (deposit != null && deposit !== '') metadataUpdates.deposit = deposit;
    if (holdingDeposit != null && holdingDeposit !== '') metadataUpdates.holdingDeposit = holdingDeposit;
    if (pricePerWeek != null && pricePerWeek !== '') metadataUpdates.pricePerWeek = pricePerWeek;
    if (petFriendly != null && petFriendly !== '') metadataUpdates.petFriendly = petFriendly;
    if (evCharging != null && evCharging !== '') metadataUpdates.evCharging = evCharging;
    if (availabilityDate != null && availabilityDate !== '') metadataUpdates.availabilityDate = availabilityDate;

    // Strip empty-string values from entity updates to avoid overwriting with zeros
    const entityUpdates: Record<string, any> = { ...geoUpdate };
    for (const [k, v] of Object.entries(rest)) {
      if (v !== '' && v !== undefined && v !== null) {
        entityUpdates[k] = v;
      }
    }

    if (Object.keys(metadataUpdates).length > 0) {
      entityUpdates.metadata = { ...(prop.metadata || {}), ...metadataUpdates };
    }

    await this.properties.update(propertyId, entityUpdates);

    // Post-write side effects â€” fire-and-forget, never block the response
    this.syncToPortalTable(propertyId).catch(e => this.logger.warn(`Portal sync failed: ${e.message}`));
    if ((prop as any).status === 'published') {
      this.indexProperty(propertyId).catch(e => this.logger.warn(`Index failed: ${e.message}`));
    }
    this.kafka.emit('property.updated', { propertyId, agencyId }).catch(() => {});

    return this.properties.findOne({ where: { id: propertyId } });
  }

  async publishProperty(propertyId: string, agencyId: string, portalChannels?: string[]): Promise<any> {
    const prop = await this.properties.findOne({ where: { id: propertyId, agencyId } });
    if (!prop) throw new NotFoundException();
    if (!['draft', 'unpublished', 'published'].includes(prop.status)) {
      throw new BadRequestException(`Cannot publish property in status '${prop.status}'`);
    }

    // If already published, treat as a re-publish (re-sync + re-index)
    if (prop.status === 'published') {
      await this.syncToPortalTable(propertyId);
      await this.indexProperty(propertyId);
      return {
        ...(await this.properties.findOne({ where: { id: propertyId } })),
        portalSync: [],
        message: 'Property re-synced and re-indexed',
      };
    }

    // Validation: must have at least 3 photos
    const photoCount = await this.media.count({
      where: { propertyId, mediaType: 'image' },
    });
    if (photoCount < 3) {
      throw new BadRequestException('Property must have at least 3 photos to publish');
    }

    // â”€â”€ COMPLIANCE GATE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Check all mandatory regional documents before allowing publish
    try {
      await this.complianceService.enforceListing(propertyId, prop.listingType);
    } catch (err: any) {
      // Re-throw as BadRequest with compliance detail
      throw new BadRequestException(err.message ?? 'Compliance requirements not met');
    }
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    await this.properties.update(propertyId, {
      status: 'published',
      publishedAt: new Date(),
    });

    await this.syncToPortalTable(propertyId);

    await this.indexProperty(propertyId);

    // â”€â”€ ONE-CLICK PORTAL PUBLISH â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Sync to selected portals (Rightmove, Zoopla, OTM, etc.)
    const channels = portalChannels ?? ['rightmove', 'zoopla', 'onthemarket'];
    let portalResults: Array<{ channel: string; status: string; error?: string }> = [];

    try {
      const syncResult = await this.marketingService.syncToPortals(propertyId, {
        propertyId,
        channels,
        forceSync: true,
      }, agencyId);
      portalResults = syncResult.results;
    } catch (err) {
      this.logger.warn(`Portal sync failed for ${propertyId}: ${err}`);
      portalResults = channels.map(ch => ({ channel: ch, status: 'failed', error: 'Sync service unavailable' }));
    }
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    await this.kafka.emit('property.published', {
      propertyId, agencyId,
      listingType: prop.listingType,
      price: prop.price,
      postcode: prop.postcode,
      portalResults,
    });

    // Trigger saved search notifications
    this.emitter.emit('portal.saved_search.match_check', {
      propertyId,
      postcode: prop.postcode,
      listingType: prop.listingType,
      price: prop.price,
      bedrooms: prop.bedrooms,
    });

    return {
      ...(await this.properties.findOne({ where: { id: propertyId } })),
      portalSync: portalResults,
    };
  }

  async unpublishProperty(propertyId: string, reason: string, agencyId: string): Promise<void> {
    const prop = await this.properties.findOne({ where: { id: propertyId, agencyId } });
    if (!prop) throw new NotFoundException();

    await this.properties.update(propertyId, { status: 'unpublished' });

    await this.kafka.emit('property.unpublished', { propertyId, agencyId, reason });
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // DELETE (soft-delete)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async deleteProperty(propertyId: string, agencyId: string, user?: any): Promise<void> {
    // Admins/super_admins may delete any property (platform oversight); other
    // roles are restricted to properties within their own agency.
    const role = String(user?.role || '').toLowerCase();
    const isAdmin = role === 'admin' || role === 'super_admin';
    const where: any = { id: propertyId };
    if (!isAdmin) where.agencyId = agencyId;
    const prop = await this.properties.findOne({ where });
    if (!prop) throw new NotFoundException('Property not found');

    await this.properties.update(propertyId, { deletedAt: new Date(), status: 'archived' } as any);
    await this.dataSource.query(
      `UPDATE properties.properties SET status = 'archived' WHERE id = $1`,
      [propertyId],
    ).catch(() => {});
    await this.redis.del(`property:${propertyId}`);
    await this.kafka.emit('property.deleted', { propertyId, agencyId });
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // PORTAL TABLE SYNC (crm.properties â†’ properties.properties)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async syncToPortalTable(propertyId: string): Promise<void> {
    const prop = await this.properties.findOne({ where: { id: propertyId } });
    if (!prop) return;

    // Ensure portal table exists
    await this.ensurePortalTable().catch(err =>
      this.logger.warn(`Could not ensure portal table: ${err.message}`)
    );

    const mediaRows = await this.dataSource.query(
      `SELECT url, "isPrimary", "sortOrder", "mediaType"
       FROM crm.media WHERE "propertyId" = $1 ORDER BY "sortOrder"`,
      [propertyId],
    ).catch(() => []);

    const photoUrls = mediaRows.filter((m: any) => m.mediaType === 'image').map((m: any) => m.url);
    const videoUrls = mediaRows.filter((m: any) => m.mediaType === 'video').map((m: any) => m.url);

    // Raw SQL to extract lat/lng from PostGIS geometry â€” TypeORM hydrates geoPoint
    // as a hex EWKB string, so prop.geoPoint.coordinates is always undefined.
    const coordRows = await this.dataSource.query(
      `SELECT ST_Y(p."geoPoint") AS lat, ST_X(p."geoPoint") AS lng
       FROM crm.properties p
       WHERE id = $1`,
      [propertyId],
    ).catch(() => []);
    const coords = coordRows[0];
    const lat = coords?.lat != null ? Number(coords.lat) : null;
    const lng = coords?.lng != null ? Number(coords.lng) : null;

    const title = `${prop.bedrooms || 0} bed ${prop.propertyType || 'property'} in ${prop.city || prop.postcode}`;

    const meta = prop.metadata || {};
    const floorPlans = Array.isArray(meta.floorPlans) ? meta.floorPlans : [];
    const deposit = meta.deposit != null ? Number(meta.deposit) : null;
    const holdingDeposit = meta.holdingDeposit != null ? Number(meta.holdingDeposit) : null;
    const pricePerWeek = meta.pricePerWeek != null ? Number(meta.pricePerWeek) : null;
    const receptions = meta.receptions != null ? Number(meta.receptions) : 0;
    const furnished = meta.furnished || null;
    const parking = meta.parking || null;
    const petFriendly = meta.petFriendly ?? false;
    const evCharging = meta.evCharging ?? false;
    const availabilityDate = meta.availabilityDate || null;

    await this.dataSource.query(
      `INSERT INTO properties.properties (
        id, "agencyId", "agentId", "listingType", "propertyType", status,
        title, description, "addressLine1", "addressLine2", city, postcode,
        country, "regionCode", bedrooms, bathrooms, receptions, "floorAreaSqm",
        price, currency, "pricePerWeek", "epcRating", features, "councilTaxBand",
        tenure, "serviceCharge", "groundRent", deposit, "holdingDeposit",
        furnished, parking, "petFriendly", "evCharging", "availabilityDate",
        lat, lng,
        photos, videos, "floorPlans", "virtualTourUrl",
        "publishedAt", "createdAt", "updatedAt"
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12,
        $13, $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23, $24,
        $25, $26, $27, $28, $29,
        $30, $31, $32, $33, $34,
        $35, $36,
        $37, $38, $39, $40,
        $41, NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        "agencyId" = EXCLUDED."agencyId",
        "agentId" = EXCLUDED."agentId",
        "listingType" = EXCLUDED."listingType",
        "propertyType" = EXCLUDED."propertyType",
        status = EXCLUDED.status,
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        "addressLine1" = EXCLUDED."addressLine1",
        "addressLine2" = EXCLUDED."addressLine2",
        city = EXCLUDED.city,
        postcode = EXCLUDED.postcode,
        country = EXCLUDED.country,
        "regionCode" = EXCLUDED."regionCode",
        bedrooms = EXCLUDED.bedrooms,
        bathrooms = EXCLUDED.bathrooms,
        receptions = EXCLUDED.receptions,
        "floorAreaSqm" = EXCLUDED."floorAreaSqm",
        price = EXCLUDED.price,
        currency = EXCLUDED.currency,
        "pricePerWeek" = EXCLUDED."pricePerWeek",
        "epcRating" = EXCLUDED."epcRating",
        features = EXCLUDED.features,
        "councilTaxBand" = EXCLUDED."councilTaxBand",
        tenure = EXCLUDED.tenure,
        "serviceCharge" = EXCLUDED."serviceCharge",
        "groundRent" = EXCLUDED."groundRent",
        deposit = EXCLUDED.deposit,
        "holdingDeposit" = EXCLUDED."holdingDeposit",
        furnished = EXCLUDED.furnished,
        parking = EXCLUDED.parking,
        "petFriendly" = EXCLUDED."petFriendly",
        "evCharging" = EXCLUDED."evCharging",
        "availabilityDate" = EXCLUDED."availabilityDate",
        lat = EXCLUDED.lat,
        lng = EXCLUDED.lng,
        photos = EXCLUDED.photos,
        videos = EXCLUDED.videos,
        "floorPlans" = EXCLUDED."floorPlans",
        "virtualTourUrl" = EXCLUDED."virtualTourUrl",
        "publishedAt" = EXCLUDED."publishedAt",
        "updatedAt" = NOW()`,
      [
        prop.id, prop.agencyId, prop.agentId, prop.listingType, prop.propertyType, prop.status,
        title, prop.description || '', prop.addressLine1 || '', prop.addressLine2 || null,
        prop.city || '', prop.postcode || '',
        prop.countryCode || 'GB', prop.regionCode || 'GB',
        prop.bedrooms || 0, prop.bathrooms || 0, receptions, prop.sqm || null,
        prop.price || 0, prop.currency || 'GBP', pricePerWeek, prop.epcRating || null,
        prop.features || [], meta.councilTaxBand || null,
        meta.tenure || null, meta.serviceCharge != null ? Number(meta.serviceCharge) : null,
        meta.groundRent != null ? Number(meta.groundRent) : null,
        deposit, holdingDeposit,
        furnished, parking, petFriendly, evCharging, availabilityDate,
        lat, lng,
        JSON.stringify(photoUrls), JSON.stringify(videoUrls),
        JSON.stringify(floorPlans), prop.virtualTourUrl || null,
        (prop.publishedAt instanceof Date && !isNaN(prop.publishedAt.getTime())) ? prop.publishedAt : null,
      ],
    ).catch(err => {
      this.logger.warn(`Portal sync failed for ${propertyId}: ${err.message}`);
    });

    await this.redis.del(`property:${propertyId}`);
  }

  private async ensurePortalTable(): Promise<void> {
    const exists = await this.dataSource.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = 'properties' AND table_name = 'properties'`
    );
    if (!exists.length) {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS properties.properties (
          id UUID PRIMARY KEY,
          "agencyId" UUID NOT NULL,
          "agentId" UUID,
          "listingType" VARCHAR(20) NOT NULL DEFAULT 'sale',
          "propertyType" VARCHAR(50) NOT NULL DEFAULT 'flat',
          status VARCHAR(20) NOT NULL DEFAULT 'draft',
          title VARCHAR(500),
          description TEXT,
          "addressLine1" VARCHAR(500),
          "addressLine2" VARCHAR(500),
          city VARCHAR(200),
          postcode VARCHAR(20),
          country VARCHAR(5) DEFAULT 'GB',
          "regionCode" VARCHAR(10),
          bedrooms INT DEFAULT 0,
          bathrooms INT DEFAULT 0,
          receptions INT DEFAULT 0,
          "floorAreaSqm" DECIMAL(10,2),
          price DECIMAL(12,2) DEFAULT 0,
          currency VARCHAR(5) DEFAULT 'GBP',
          "pricePerWeek" DECIMAL(10,2),
          "epcRating" VARCHAR(5),
          features JSONB DEFAULT '[]'::jsonb,
          "councilTaxBand" VARCHAR(10),
          tenure VARCHAR(50),
          "serviceCharge" DECIMAL(10,2),
          "groundRent" DECIMAL(10,2),
          deposit DECIMAL(10,2),
          "holdingDeposit" DECIMAL(10,2),
          furnished VARCHAR(30),
          parking VARCHAR(50),
          "petFriendly" BOOLEAN DEFAULT false,
          "evCharging" BOOLEAN DEFAULT false,
          "availabilityDate" DATE,
          lat DOUBLE PRECISION,
          lng DOUBLE PRECISION,
          photos JSONB DEFAULT '[]'::jsonb,
          videos JSONB DEFAULT '[]'::jsonb,
          "floorPlans" JSONB DEFAULT '[]'::jsonb,
          documents JSONB DEFAULT '[]'::jsonb,
          "virtualTourUrl" TEXT,
          "publishedAt" TIMESTAMPTZ,
          "featured" BOOLEAN DEFAULT false,
          "sponsored" BOOLEAN DEFAULT false,
          "viewCount" INT DEFAULT 0,
          "createdAt" TIMESTAMPTZ DEFAULT NOW(),
          "updatedAt" TIMESTAMPTZ DEFAULT NOW()
        )
      `);
      this.logger.log('Created properties.properties table');
    } else {
      // Migration: add columns that may not exist yet
      const addCol = async (col: string, def: string) => {
        await this.dataSource.query(
          `ALTER TABLE properties.properties ADD COLUMN IF NOT EXISTS ${col} ${def}`
        ).catch(() => {});
      };
      await addCol('receptions', 'INT DEFAULT 0');
      await addCol('"pricePerWeek"', 'DECIMAL(10,2)');
      await addCol('deposit', 'DECIMAL(10,2)');
      await addCol('"holdingDeposit"', 'DECIMAL(10,2)');
      await addCol('furnished', 'VARCHAR(30)');
      await addCol('parking', 'VARCHAR(50)');
      await addCol('"petFriendly"', 'BOOLEAN DEFAULT false');
      await addCol('"evCharging"', 'BOOLEAN DEFAULT false');
      await addCol('"availabilityDate"', 'DATE');
      await addCol('"featured"', 'BOOLEAN DEFAULT false');
      await addCol('"sponsored"', 'BOOLEAN DEFAULT false');
    }
  }

  // â”€â”€ Postcode geocoding fallback (postcodes.io â€” free, no key) â”€â”€
  private async geocodePostcode(postcode: string): Promise<{ lat: number; lng: number } | null> {
    if (!postcode || typeof postcode !== 'string') return null;
    const normalized = String(postcode).replace(/\s/g, '').toUpperCase();
    const cacheKey = `geocode:${normalized}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      try { return JSON.parse(cached); } catch { /* ignore */ }
    }
    // Bare outcodes (e.g. "SE1") only resolve on the /outcodes endpoint.
    const isOutcode = /^[A-Z]{1,2}\d[\dA-Z]?$/.test(normalized);
    const kind = isOutcode ? 'outcodes' : 'postcodes';
    try {
      const r = await firstValueFrom(
        this.http.get(`https://api.postcodes.io/${kind}/${encodeURIComponent(normalized)}`),
      );
      const data = r.data?.result;
      if (data?.latitude && data?.longitude) {
        const coords = { lat: data.latitude, lng: data.longitude };
        await this.redis.set(cacheKey, JSON.stringify(coords), 'EX', 86400);
        return coords;
      }
    } catch { /* postcode not found or API error */ }
    return null;
  }

  private async geocodeAndFillProperty(propertyId: string, postcode: string): Promise<{ lat: number; lng: number } | null> {
    const coords = await this.geocodePostcode(postcode);
    if (coords) {
      await this.dataSource.query(
        `UPDATE properties.properties SET lat = $1, lng = $2, "updatedAt" = NOW() WHERE id = $3`,
        [coords.lat, coords.lng, propertyId],
      ).catch(() => {});
    }
    return coords;
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // SEARCH (PostgreSQL FTS + PostGIS â€” replaces Elasticsearch)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  // Portal imports use a richer listing-type taxonomy (rental, lettings,
  // new_build, â€¦) than the public search facets (rent, sale). Treat them as
  // synonyms so a `rent` search still matches `rental`/`lettings`, etc.
  private expandListingType(lt: string): string[] {
    const groups: string[][] = [
      ['rent', 'rental', 'lettings'],
      ['sale', 'new_build'],
      ['commercial'],
    ];
    for (const g of groups) if (g.includes(lt)) return g;
    return [lt];
  }

  async search(dto: SearchPropertiesDto): Promise<{
    results: any[];
    total: number;
    aggregations: any;
  }> {
    const {
      postcode, lat, lon, radiusKm = 2,
      listingType, propertyTypes = [], minBeds, maxBeds,
      minPrice, maxPrice, features = [], epcRatings = [],
      keywords, sortBy = 'relevance',
      page = 1, limit = 24, polygon,
      excludeId, postcodeArea, regionCode,
    } = dto;

    let poly: Array<[number, number]> | undefined;
    if (polygon) {
      try {
        const arr = typeof polygon === 'string' ? JSON.parse(polygon) : polygon;
        if (Array.isArray(arr) && arr.length >= 3) poly = arr as Array<[number, number]>;
      } catch {
        poly = undefined;
      }
    }

    const conditions: string[] = [
      "p.status = 'published'",
      `NOT EXISTS (SELECT 1 FROM crm.properties crm WHERE crm.id = p.id AND (crm."deletedAt" IS NOT NULL OR crm.status = 'archived'))`,
    ];
    const params: any[] = [];
    let paramIdx = 1;

    if (excludeId) {
      conditions.push(`p.id != $${paramIdx++}`);
      params.push(excludeId);
    }
    if (postcodeArea) {
      // SPLIT_PART returns the outcode (first token), or the whole string when there is no space
      conditions.push(`UPPER(SPLIT_PART(p.postcode, ' ', 1)) = UPPER($${paramIdx++})`);
      params.push(postcodeArea);
    }
    if (regionCode) {
      conditions.push(`p."regionCode" = $${paramIdx++}`);
      params.push(regionCode);
    }
    // `postcode` is the free-text location filter ("Area, city or postcode")
    // sent by the search bar / map search. Match the outcode, full postcode,
    // area, city or street so a query like "CV1" or "Manchester" actually
    // narrows the results instead of returning every property.
    if (postcode && String(postcode).trim()) {
      const loc = String(postcode).trim().toUpperCase();
      conditions.push(`(
        UPPER(REPLACE(p.postcode,' ','')) = $${paramIdx}
        OR UPPER(COALESCE(p.postcode,'')) LIKE $${paramIdx} || '%'
        OR UPPER(COALESCE(p.city,'')) LIKE $${paramIdx} || '%'
        OR UPPER(COALESCE(p."addressLine1",'')) LIKE $${paramIdx} || '%'
      )`);
      params.push(loc);
      paramIdx++;
    }

    if (listingType) {
      const lts = this.expandListingType(listingType);
      const ph = lts.map(() => `$${paramIdx++}`).join(', ');
      conditions.push(`p."listingType" IN (${ph})`);
      lts.forEach((v) => params.push(v));
    }
    if (propertyTypes.length) {
      conditions.push(`p."propertyType" = ANY($${paramIdx++})`);
      params.push(propertyTypes);
    }
    if (minBeds !== undefined) {
      conditions.push(`p.bedrooms >= $${paramIdx++}`);
      params.push(minBeds);
    }
    if (maxBeds !== undefined) {
      conditions.push(`p.bedrooms <= $${paramIdx++}`);
      params.push(maxBeds);
    }
    if (minPrice !== undefined) {
      conditions.push(`p.price >= $${paramIdx++}`);
      params.push(minPrice);
    }
    if (maxPrice !== undefined) {
      conditions.push(`p.price <= $${paramIdx++}`);
      params.push(maxPrice);
    }
    if (epcRatings.length) {
      conditions.push(`p."epcRating" = ANY($${paramIdx++})`);
      params.push(epcRatings);
    }
    if (features.length) {
      const featureArr = Array.isArray(features) ? features : [features];
      conditions.push(`p.features && $${paramIdx++}::text[]`);
      params.push(featureArr);
    }

    // Full-text search with PostgreSQL FTS
    let tsRankClause = '0';
    if (keywords) {
      conditions.push(`to_tsvector('english', COALESCE(p.description, '') || ' ' || p.city || ' ' || p.postcode) @@ plainto_tsquery('english', $${paramIdx})`);
      tsRankClause = `ts_rank(to_tsvector('english', COALESCE(p.description, '') || ' ' || p.city || ' ' || p.postcode), plainto_tsquery('english', $${paramIdx}))`;
      params.push(keywords);
      paramIdx++;
    }

    // Geo filter â€” polygon draw takes precedence over radius
    let distanceClause = '0';
    if (poly && poly.length >= 3) {
      const ring = poly.map(([la, ln]) => `${Number(ln)} ${Number(la)}`);
      ring.push(ring[0]); // close the ring
      const wkt = `POLYGON((${ring.join(', ')}))`;
      conditions.push(
        `p.lng IS NOT NULL AND p.lat IS NOT NULL AND ` +
        `ST_Within(ST_SetSRID(ST_MakePoint(p.lng, p.lat), 4326), ST_GeomFromText($${paramIdx}, 4326))`,
      );
      params.push(wkt);
      paramIdx++;
    } else if (lat && lon) {
      const i = paramIdx;
      const haversine =
        `(6371 * 2 * asin(sqrt(` +
        `power(sin(radians(p.lat - $${i}) / 2), 2) + ` +
        `cos(radians($${i + 1})) * cos(radians(p.lat)) * ` +
        `power(sin(radians(p.lng - $${i + 2}) / 2), 2))))`;
      conditions.push(`p.lat IS NOT NULL AND p.lng IS NOT NULL AND ${haversine} <= $${i + 3}`);
      distanceClause = `${haversine} * 1000`;
      params.push(lat, lat, lon, radiusKm);
      paramIdx += 4;
    }

    // Sort
    let orderClause: string;
    switch (sortBy) {
      case 'price_asc':  orderClause = 'p.price ASC'; break;
      case 'price_desc': orderClause = 'p.price DESC'; break;
      case 'newest':     orderClause = 'p."publishedAt" DESC NULLS LAST'; break;
      case 'nearest':
        orderClause = lat && lon ? `${distanceClause} ASC` : 'p."publishedAt" DESC NULLS LAST';
        break;
      default:
        orderClause = keywords ? `${tsRankClause} DESC, p."publishedAt" DESC NULLS LAST` : 'p."publishedAt" DESC NULLS LAST';
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `SELECT COUNT(*)::int as total FROM properties.properties p ${whereClause}`;
    const countResult = await this.dataSource.query(countQuery, params);
    const total = countResult[0]?.total ?? 0;

    // Get results
    const offset = (page - 1) * limit;
    const dataQuery = `
      SELECT p.id, p."propertyType", p."listingType",
             p.bedrooms, p.bathrooms, p.receptions, p.price, p.currency,
             p."pricePerWeek",
             p.city, p.postcode, p.country, p."regionCode",
             p."floorAreaSqm", p.features, p."epcRating",
             p."councilTaxBand", p.tenure, p."serviceCharge", p."groundRent",
             p.deposit, p."holdingDeposit", p.furnished, p.parking,
             p."petFriendly", p."evCharging", p."availabilityDate",
              p.status, p.featured, p.sponsored, p."publishedAt", p."agencyId",
             p.title, p."addressLine1", p."addressLine2",
             p."completionDate", p."completionYear", p."unitsAvailable",
             p.lat, p.lng,
             p.photos,
             p.videos,
             p."floorPlans",
             p."virtualTourUrl",
             p.developer,
             a.name AS "agencyName",
             CASE WHEN jsonb_typeof(p.photos) = 'array' AND jsonb_array_length(p.photos) > 0
                 THEN p.photos->>0 ELSE NULL END as thumbnail_url,
             ${tsRankClause} as search_rank,
             ${distanceClause} as distance_meters
      FROM properties.properties p
      LEFT JOIN auth.agencies a ON a.id = p."agencyId"
      ${whereClause}
      ORDER BY ${orderClause}
      LIMIT $${paramIdx++} OFFSET $${paramIdx++}
    `;
    params.push(limit, offset);

    const rows = await this.dataSource.query(dataQuery, params);
    const results = rows.map((r: any) => ({
      id: r.id,
      title: r.title ?? `${r.bedrooms} bed ${r.propertyType} in ${r.city}`,
      addressLine1: r.addressLine1,
      addressLine2: r.addressLine2,
      listingType: r.listingType,
      propertyType: r.propertyType,
      featured: r.featured ?? false,
      sponsored: r.sponsored ?? false,
      bedrooms: r.bedrooms,
      bathrooms: r.bathrooms,
      receptions: r.receptions || 0,
      price: Number(r.price),
      currency: r.currency,
      pricePerWeek: r.pricePerWeek != null ? Number(r.pricePerWeek) : null,
      city: r.city,
      postcode: r.postcode,
      countryCode: r.country,
      regionCode: r.regionCode,
      floorAreaSqm: r.floorAreaSqm,
      features: r.features ?? [],
      media: (r.photos ?? []).map((url: string, i: number) => ({ url, isPrimary: i === 0 })),
      videos: Array.isArray(r.videos) ? r.videos : [],
      floorPlans: Array.isArray(r.floorPlans) ? r.floorPlans : [],
      hasVirtualTour: !!r.virtualTourUrl,
      epcRating: r.epcRating,
      councilTaxBand: r.councilTaxBand,
      tenure: r.tenure,
      serviceCharge: r.serviceCharge !== null && r.serviceCharge !== undefined ? Number(r.serviceCharge) : null,
      groundRent: r.groundRent !== null && r.groundRent !== undefined ? Number(r.groundRent) : null,
      deposit: r.deposit != null ? Number(r.deposit) : null,
      holdingDeposit: r.holdingDeposit != null ? Number(r.holdingDeposit) : null,
      furnished: r.furnished || null,
      parking: r.parking || null,
      petFriendly: r.petFriendly ?? false,
      evCharging: r.evCharging ?? false,
      availabilityDate: r.availabilityDate || null,
      developer: r.developer ?? r.agencyName,
      agencyName: r.agencyName,
      completionDate: r.completionDate,
      completionYear: r.completionYear,
      unitsAvailable: r.unitsAvailable,
      thumbnailUrl: r.thumbnail_url,
      latitude: r.lat !== null ? Number(r.lat) : null,
      longitude: r.lng !== null ? Number(r.lng) : null,
      status: r.status,
      publishedAt: r.publishedAt,
      agencyId: r.agencyId,
      _score: Number(r.search_rank) || 0,
      _distance: r.distance_meters ? Number(r.distance_meters) : null,
    }));

    // Simple aggregations from the matching results
    const aggsQuery = `
      SELECT
        jsonb_object_agg("propertyType", cnt) FILTER (WHERE "propertyType" IS NOT NULL) as by_type,
        jsonb_object_agg(bedrooms::text, cnt) FILTER (WHERE bedrooms IS NOT NULL) as by_beds,
        jsonb_object_agg("epcRating", cnt) FILTER (WHERE "epcRating" IS NOT NULL) as by_epc,
        MIN(price) as min_price, MAX(price) as max_price,
        AVG(price) as avg_price
      FROM (
        SELECT "propertyType", bedrooms, "epcRating", price,
               COUNT(*) OVER (PARTITION BY "propertyType") as cnt
        FROM properties.properties p
        ${whereClause}
      ) sub
    `;
    const aggsResult = await this.dataSource.query(aggsQuery, params.slice(0, -2));
    const aggs = aggsResult[0] ?? {};

    return {
      results,
      total,
      aggregations: {
        byType: aggs.by_type ? Object.entries(aggs.by_type).map(([key, doc_count]) => ({ key, doc_count })) : [],
        byBeds: aggs.by_beds ? Object.entries(aggs.by_beds).map(([key, doc_count]) => ({ key, doc_count })) : [],
        priceRange: { min: aggs.min_price, max: aggs.max_price, avg: aggs.avg_price },
        byEpc: aggs.by_epc ? Object.entries(aggs.by_epc).map(([key, doc_count]) => ({ key, doc_count })) : [],
      },
    };
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // INDEXING (PostgreSQL FTS â€” no separate index needed)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async indexProperty(propertyId: string): Promise<void> {
    // With PostgreSQL FTS, properties are searchable immediately after insert/update
    // No separate indexing step needed â€” just emit event for any downstream consumers
    await this.kafka.emit('property.indexed', { propertyId });
  }

  async initIndex(): Promise<void> {
    // Ensure FTS indexes exist in PostgreSQL
    await this.dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_properties_fts
      ON properties USING GIN(to_tsvector('english', COALESCE(description, '') || ' ' || city || ' ' || postcode))
    `).catch(() => {});

    await this.dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_properties_location
      ON properties USING GIST(location)
    `).catch(() => {});

    this.logger.log('PostgreSQL FTS + PostGIS indexes ensured');
  }

  // â”€â”€ Bulk geocode: backfill lat/lng for properties missing coordinates â”€â”€
  async bulkGeocodeProperties(): Promise<{ geocoded: number; skipped: number; errors: number }> {
    const rows = await this.dataSource.query(
      `SELECT id, postcode FROM properties.properties WHERE lat IS NULL AND postcode IS NOT NULL AND postcode != '' LIMIT 200`
    );
    let geocoded = 0, skipped = 0, errors = 0;
    for (const row of rows) {
      try {
        const coords = await this.geocodePostcode(row.postcode);
        if (coords) {
          await this.dataSource.query(
            `UPDATE properties.properties SET lat = $1, lng = $2, "updatedAt" = NOW() WHERE id = $3`,
            [coords.lat, coords.lng, row.id],
          );
          geocoded++;
        } else {
          skipped++;
        }
      } catch {
        errors++;
      }
    }
    this.logger.log(`Bulk geocode: ${geocoded} geocoded, ${skipped} skipped, ${errors} errors`);
    return { geocoded, skipped, errors };
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // PORTAL (saved searches, views, favourites)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async getProperty(propertyId: string, viewerId?: string): Promise<any> {
    const cacheKey = `property:${propertyId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    // Public portal listings live in properties.properties (same table the
    // search endpoint reads), not the CRM staging entity.
    const rows = await this.dataSource.query(
      `SELECT p.id, p.title, p.description, p."addressLine1", p."addressLine2", p.city, p.postcode,
              p.country, p."regionCode", p."listingType", p."propertyType", p.status, p.featured, p.sponsored,
              p.bedrooms, p.bathrooms, p.receptions, p."floorAreaSqm", p.price, p.currency,
              p."pricePerWeek", p."epcRating", p."councilTaxBand", p.tenure, p."serviceCharge", p."groundRent",
              p.deposit, p."holdingDeposit", p.furnished, p.parking,
              p."petFriendly", p."evCharging", p."availabilityDate",
              p.features, p.photos, p.videos, p."floorPlans", p.documents,
              p."virtualTourUrl", p."completionDate", p."completionYear", p."unitsAvailable", p.developer,
              p.lat, p.lng, p."publishedAt", p."viewCount", p."createdAt", p."updatedAt",
              p."agencyId", p."agentId",
              a.name AS "agencyName",
              u."firstName" AS "agentFirstName", u."lastName" AS "agentLastName",
              u.phone AS "agentPhone", u.email AS "agentEmail"
       FROM properties.properties p
       LEFT JOIN auth.agencies a ON a.id = p."agencyId"
       LEFT JOIN auth.users u ON u.id = p."agentId"
       WHERE p.id = $1 AND p.status = 'published'
         AND NOT EXISTS (SELECT 1 FROM crm.properties crm WHERE crm.id = p.id AND (crm."deletedAt" IS NOT NULL OR crm.status = 'archived'))`,
      [propertyId],
    );

    if (!rows.length) throw new NotFoundException('Property not found');

    const r = rows[0];

    // â”€â”€ Room metadata from Vision service â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    let rooms: any[] = [];
    let roomAnalysis: any = null;
    try {
      const roomRows = await this.dataSource.query(
        `SELECT ra."roomType", ra."roomIndex", ra."lengthM", ra."widthM", ra."heightM",
                ra.sqm, ra.condition, ra.issues, ra.features, ra."imageUrl", ra.confidence,
                pa."roomCount", pa."totalSqmMeasured", pa."overallCondition",
                pa."conditionScore", pa."issuesDetected", pa."estimatedRefurbCost"
         FROM vision.property_analyses pa
         JOIN vision.room_analyses ra ON ra."analysisId" = pa.id
         WHERE pa."propertyId" = $1
         ORDER BY ra."roomIndex"`,
        [propertyId],
      );
      if (roomRows.length) {
        rooms = roomRows.map((rm: any) => ({
          type: rm.roomType,
          index: rm.roomIndex,
          lengthM: rm.lengthM != null ? Number(rm.lengthM) : null,
          widthM: rm.widthM != null ? Number(rm.widthM) : null,
          heightM: rm.heightM != null ? Number(rm.heightM) : null,
          sqm: rm.sqm != null ? Number(rm.sqm) : null,
          condition: rm.condition,
          issues: rm.issues ?? [],
          features: rm.features ?? [],
          imageUrl: rm.imageUrl,
          confidence: rm.confidence != null ? Number(rm.confidence) : null,
        }));
        const first = roomRows[0];
        roomAnalysis = {
          roomCount: first.roomCount,
          totalSqmMeasured: first.totalSqmMeasured != null ? Number(first.totalSqmMeasured) : null,
          overallCondition: first.overallCondition,
          conditionScore: first.conditionScore != null ? Number(first.conditionScore) : null,
          issuesDetected: first.issuesDetected,
          estimatedRefurbCost: first.estimatedRefurbCost != null ? Number(first.estimatedRefurbCost) : null,
        };
      }
    } catch { /* vision tables may not exist yet */ }
    const photos: string[] = Array.isArray(r.photos) ? r.photos : [];
    const agent = r.agentFirstName || r.agentLastName ? {
      firstName: r.agentFirstName,
      lastName: r.agentLastName,
      phone: r.agentPhone,
      email: r.agentEmail,
      agencyName: r.agencyName,
    } : null;

    const property = {
      id: r.id,
      title: r.title ?? `${r.bedrooms} bed ${r.propertyType} in ${r.city}`,
      description: r.description,
      addressLine1: r.addressLine1,
      addressLine2: r.addressLine2,
      city: r.city,
      postcode: r.postcode,
      countryCode: r.country,
      regionCode: r.regionCode,
      listingType: r.listingType,
      propertyType: r.propertyType,
      status: r.status,
      featured: r.featured ?? false,
      sponsored: r.sponsored ?? false,
      bedrooms: Number(r.bedrooms),
      bathrooms: Number(r.bathrooms),
      receptions: Number(r.receptions) || 0,
      floorAreaSqm: r.floorAreaSqm ? Number(r.floorAreaSqm) : null,
      price: Number(r.price),
      currency: r.currency,
      pricePerWeek: r.pricePerWeek != null ? Number(r.pricePerWeek) : null,
      epcRating: r.epcRating,
      councilTaxBand: r.councilTaxBand,
      tenure: r.tenure,
      serviceCharge: r.serviceCharge !== null && r.serviceCharge !== undefined ? Number(r.serviceCharge) : null,
      groundRent: r.groundRent !== null && r.groundRent !== undefined ? Number(r.groundRent) : null,
      deposit: r.deposit != null ? Number(r.deposit) : null,
      holdingDeposit: r.holdingDeposit != null ? Number(r.holdingDeposit) : null,
      furnished: r.furnished || null,
      parking: r.parking || null,
      petFriendly: r.petFriendly ?? false,
      evCharging: r.evCharging ?? false,
      availabilityDate: r.availabilityDate || null,
      features: r.features ?? [],
      media: photos.map((url: string, i: number) => ({ url, isPrimary: i === 0 })),
      videos: Array.isArray(r.videos) ? r.videos : [],
      floorPlans: Array.isArray(r.floorPlans) ? r.floorPlans : [],
      documents: Array.isArray(r.documents) ? r.documents : [],
      hasVirtualTour: !!r.virtualTourUrl,
      virtualTourUrl: r.virtualTourUrl,
      agencyName: r.agencyName,
      developer: r.developer ?? r.agencyName,
      completionDate: r.completionDate,
      completionYear: r.completionYear,
      unitsAvailable: r.unitsAvailable,
      agent,
      thumbnailUrl: photos[0] ?? null,
      latitude: r.lat !== null && r.lat !== undefined ? Number(r.lat) : null,
      longitude: r.lng !== null && r.lng !== undefined ? Number(r.lng) : null,
      publishedAt: r.publishedAt,
      viewCount: Number(r.viewCount) || 0,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      agencyId: r.agencyId,
      agentId: r.agentId,
      rooms,
      roomAnalysis,
    };

    // â”€â”€ Geocoding fallback: if lat/lng is missing OR invalid (0,0), try postcodes.io â”€â”€
    if ((!property.latitude || !property.longitude) && r.postcode) {
      const coords = await this.geocodeAndFillProperty(propertyId, r.postcode);
      if (coords) {
        property.latitude = coords.lat;
        property.longitude = coords.lng;
      }
    }

    await this.redis.setex(cacheKey, 300, JSON.stringify(property));

    // Track view (fire-and-forget)
    if (viewerId) {
      this.trackView(propertyId, viewerId).catch(() => {});
    }

    return property;
  }

  // â”€â”€ Dashboard property detail (reads from crm.properties â€” any status) â”€â”€
  async getDashboardProperty(propertyId: string, actor: { id: string; role?: string }, agencyId?: string): Promise<any> {
    const prop = await this.properties.findOne({ where: { id: propertyId } as any });
    if (!prop) throw new NotFoundException('Property not found');
    // Agency-wide roles can open any property in their agency (including
    // imports whose agentId belongs to a provisioned external agent).
    const isWide = ['admin', 'super_admin', 'property_manager'].includes(actor?.role || '');
    const allowed = isWide
      ? !!agencyId && prop.agencyId === agencyId
      : prop.agentId === actor.id || prop.landlordId === actor.id || prop.agencyId === actor.id;
    if (!allowed) throw new ForbiddenException('You do not have access to this property');

    const mediaRows = await this.dataSource.query(
      `SELECT id, url, "isPrimary", "mediaType", "sortOrder", caption
       FROM crm.media WHERE "propertyId" = $1 ORDER BY "sortOrder"`,
      [propertyId],
    ).catch(() => []);

    const photos = mediaRows.filter((m: any) => m.mediaType === 'image');
    const videos = mediaRows.filter((m: any) => m.mediaType === 'video');
    const agentRow = await this.dataSource.query(
      `SELECT "firstName", "lastName", email, phone FROM auth.users WHERE id = $1`,
      [(prop as any).agentId],
    ).catch(() => []);

    let rooms: any[] = [];
    let roomAnalysis: any = null;
    try {
      const roomRows = await this.dataSource.query(
        `SELECT ra."roomType", ra."roomIndex", ra."lengthM", ra."widthM", ra."heightM",
                ra.sqm, ra.condition, ra.issues, ra.features, ra."imageUrl", ra.confidence,
                pa."roomCount", pa."totalSqmMeasured", pa."overallCondition",
                pa."conditionScore", pa."issuesDetected", pa."estimatedRefurbCost"
         FROM vision.property_analyses pa
         JOIN vision.room_analyses ra ON ra."analysisId" = pa.id
         WHERE pa."propertyId" = $1
         ORDER BY ra."roomIndex"`,
        [propertyId],
      );
      if (roomRows.length) {
        rooms = roomRows.map((rm: any) => ({
          type: rm.roomType, index: rm.roomIndex,
          lengthM: rm.lengthM != null ? Number(rm.lengthM) : null,
          widthM: rm.widthM != null ? Number(rm.widthM) : null,
          heightM: rm.heightM != null ? Number(rm.heightM) : null,
          sqm: rm.sqm != null ? Number(rm.sqm) : null,
          condition: rm.condition, issues: rm.issues ?? [],
          features: rm.features ?? [], imageUrl: rm.imageUrl,
          confidence: rm.confidence != null ? Number(rm.confidence) : null,
        }));
        const first = roomRows[0];
        roomAnalysis = {
          roomCount: first.roomCount,
          totalSqmMeasured: first.totalSqmMeasured != null ? Number(first.totalSqmMeasured) : null,
          overallCondition: first.overallCondition,
          conditionScore: first.conditionScore != null ? Number(first.conditionScore) : null,
          issuesDetected: first.issuesDetected,
          estimatedRefurbCost: first.estimatedRefurbCost != null ? Number(first.estimatedRefurbCost) : null,
        };
      }
    } catch { /* vision tables may not exist yet */ }

    return {
      id: prop.id,
      title: `${prop.bedrooms || 0} bed ${prop.propertyType || 'property'} in ${prop.city || prop.postcode}`,
      description: prop.description,
      addressLine1: prop.addressLine1,
      addressLine2: prop.addressLine2,
      city: prop.city,
      postcode: prop.postcode,
      countryCode: prop.countryCode,
      regionCode: prop.regionCode,
      listingType: prop.listingType,
      propertyType: prop.propertyType,
      status: prop.status,
      bedrooms: prop.bedrooms,
      bathrooms: prop.bathrooms,
      floorAreaSqm: prop.sqm,
      price: prop.price,
      currency: prop.currency,
      epcRating: prop.epcRating,
      features: prop.features ?? [],
      media: photos.map((m: any) => ({ id: m.id, url: m.url, isPrimary: m.isPrimary, caption: m.caption, sortOrder: m.sortOrder })),
      videos: videos.map((v: any) => v.url),
      latitude: prop.geoPoint?.coordinates?.[1] ?? null,
      longitude: prop.geoPoint?.coordinates?.[0] ?? null,
      publishedAt: prop.publishedAt,
      createdAt: prop.createdAt,
      updatedAt: prop.updatedAt,
      agencyId: prop.agencyId,
      agentId: prop.agentId,
      agent: agentRow[0] ?? null,
      rooms,
      roomAnalysis,
      metadata: prop.metadata,
    };
  }

  private async trackView(propertyId: string, userId: string): Promise<void> {
    // Deduplicate: one view per user per hour
    const dedupKey = `view:dedup:${propertyId}:${userId}`;
    const alreadyViewed = await this.redis.set(dedupKey, '1', 'EX', 3600, 'NX');
    if (!alreadyViewed) return;

    await this.propertyViews.save({ propertyId, userId, viewedAt: new Date() });
    await this.dataSource.query(
      `UPDATE properties.properties SET "viewCount" = COALESCE("viewCount", 0) + 1 WHERE id = $1`,
      [propertyId],
    ).catch(() => {});
  }

  async saveProperty(propertyId: string, userId: string): Promise<void> {
    const existing = await this.savedProperties.findOne({ where: { propertyId, userId } });
    if (existing) return; // already saved â€” idempotent
    await this.savedProperties.save({ propertyId, userId });
  }

  async unsaveProperty(propertyId: string, userId: string): Promise<void> {
    await this.savedProperties.delete({ propertyId, userId });
  }

  async requestBrochure(propertyId: string, userId: string): Promise<{ success: boolean }> {
    const [property] = await this.dataSource.query(
      `SELECT p.*, u."email" AS user_email, u."firstName" AS user_name
       FROM properties.properties p
       JOIN crm.users u ON u.id = $2
       WHERE p.id = $1`, [propertyId, userId],
    );
    if (!property) throw new NotFoundException('Property not found');
    this.logger.log(`Brochure requested: property=${propertyId} user=${userId} agent=${property.agentId}`);
    await this.kafka.emit('property.brochure.requested', {
      propertyId, userId, agentId: property.agentId, userEmail: property.user_email,
    }).catch(() => {});
    return { success: true };
  }

  // â”€â”€ VIDEO â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  // Append an MP4 URL to the property's videos jsonb array. The URL is
  // produced by the controller after streaming the upload to blob storage.
  async addVideo(propertyId: string, url: string): Promise<string[]> {
    await this.dataSource.query(
      `UPDATE properties.properties
       SET videos = COALESCE(videos, '[]'::jsonb) || to_jsonb($2::text),
           "updatedAt" = NOW()
       WHERE id = $1`,
      [propertyId, url],
    );
    // Invalidate the read-through cache so the new video shows immediately.
    await this.redis.del(`property:${propertyId}`).catch(() => {});
    const rows = await this.dataSource.query(
      `SELECT videos FROM properties.properties WHERE id = $1`,
      [propertyId],
    );
    return Array.isArray(rows[0]?.videos) ? rows[0].videos : [];
  }

  // â”€â”€ IMAGE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  async addImage(
    propertyId: string,
    agencyId: string,
    url: string,
    filename: string,
    sizeBytes: number,
    isPrimary: boolean,
    sortOrder: number,
  ): Promise<Media> {
    const media = this.media.create({
      propertyId,
      agencyId,
      mediaType: 'image',
      url,
      filename,
      sizeBytes,
      isPrimary,
      sortOrder,
    });
    await this.media.save(media);

    // Also update the properties.properties.photos jsonb array for portal compatibility
    await this.dataSource.query(
      `UPDATE properties.properties
       SET photos = COALESCE(photos, '[]'::jsonb) || jsonb_build_array($2::text),
           "updatedAt" = NOW()
       WHERE id = $1`,
      [propertyId, url],
    ).catch(err => this.logger.warn(`Failed to sync photo to portal table for ${propertyId}: ${err.message}`));

    await this.redis.del(`property:${propertyId}`).catch(() => {});
    return media;
  }

  async deleteImage(propertyId: string, mediaId: string, agencyId: string, userId?: string): Promise<void> {
    // Find the media item â€” try with agencyId first, fall back to just propertyId (for admin/owner)
    let mediaItem = await this.media.findOne({ where: { id: mediaId, propertyId } });
    if (!mediaItem) throw new NotFoundException('Image not found');

    // If agencyId is provided, verify ownership
    if (agencyId && mediaItem.agencyId !== agencyId) {
      // Allow if the user owns the property directly (landlord without agency)
      if (userId) {
        const prop = await this.properties.findOne({ where: { id: propertyId } });
        if (prop && prop.agentId !== userId && prop.landlordId !== userId) {
          throw new NotFoundException('Image not found');
        }
      } else {
        throw new NotFoundException('Image not found');
      }
    }

    // Delete the CRM media record
    await this.media.delete(mediaId);

    // Rebuild the portal table from remaining CRM media (reliable, no fragile JSONB surgery)
    await this.syncToPortalTable(propertyId);

    await this.redis.del(`property:${propertyId}`).catch(() => {});
  }

  async updateImage(
    propertyId: string,
    mediaId: string,
    agencyId: string,
    updates: { caption?: string; sortOrder?: number; isPrimary?: boolean },
  ): Promise<Media> {
    let mediaItem = await this.media.findOne({ where: { id: mediaId, propertyId } });
    if (!mediaItem) throw new NotFoundException('Image not found');

    if (agencyId && mediaItem.agencyId !== agencyId) {
      throw new NotFoundException('Image not found');
    }

    if (updates.isPrimary) {
      await this.media.update({ propertyId, mediaType: 'image' }, { isPrimary: false });
    }

    Object.assign(mediaItem, updates);
    await this.media.save(mediaItem);
    await this.syncToPortalTable(propertyId);
    await this.redis.del(`property:${propertyId}`).catch(() => {});
    return mediaItem;
  }

  async invalidateCache(propertyId: string): Promise<void> {
    await this.redis.del(`property:${propertyId}`).catch(() => {});
  }

  async getSavedProperties(userId: string, page = 1, limit = 24): Promise<any> {
    const [results, total] = await this.savedProperties.findAndCount({
      where: { userId },
      relations: ['property'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { results: results.map((s: any) => s.property), total };
  }

  async getMyProperties(userId: string): Promise<any[]> {
    const rows = await this.dataSource.query(
      `SELECT p.id, p."addressLine1", p."addressLine2", p.city, p.postcode,
              p.status, p."listingType", p."propertyType",
              p.bedrooms, p.bathrooms, p.price, p.currency, p."publishedAt",
              t."rentAmount" AS rent, t."rentFrequency" AS "rentFrequency",
              t.status AS "tenancyStatus"
       FROM crm.properties p
       LEFT JOIN LATERAL (
         SELECT "rentAmount", "rentFrequency", status
         FROM tenancy.tenancies
         WHERE "propertyId" = p.id AND status = 'active'
         ORDER BY "createdAt" DESC
         LIMIT 1
       ) t ON true
       WHERE (p."landlordId" = $1 OR p."agentId" = $1) AND p."deletedAt" IS NULL
       ORDER BY p."createdAt" DESC`,
      [userId],
    );
    return rows.map((p: any) => ({
      id: p.id,
      addressLine1: p.addressLine1,
      addressLine2: p.addressLine2,
      city: p.city,
      postcode: p.postcode,
      status: p.status,
      listingType: p.listingType,
      propertyType: p.propertyType,
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      price: p.price != null ? Number(p.price) : null,
      currency: p.currency,
      publishedAt: p.publishedAt,
      rent: p.rent != null ? Number(p.rent) : 0,
      rentFrequency: p.rentFrequency,
      tenancyStatus: p.tenancyStatus,
    }));
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // PROPERTY COUNT (for plan gating)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  async getPropertyCount(actor: { id: string; role?: string }, agencyId?: string): Promise<{ count: number; plan: string; limit: number; region: string }> {
    // Agency-wide roles see every property in the agency; agents/landlords only their own
    const isWide = ['admin', 'super_admin', 'property_manager'].includes(actor?.role || '');
    const where = isWide && agencyId
      ? { agencyId, deletedAt: undefined as any }
      : [{ agentId: actor.id, deletedAt: undefined as any }, { landlordId: actor.id, deletedAt: undefined as any }];
    const count = await this.properties.count({ where });

    // Find the user's agency from their properties
    const sampleProp = isWide && agencyId
      ? await this.properties.findOne({ where: { agencyId } })
      : await this.properties.findOne({ where: [{ agentId: actor.id }, { landlordId: actor.id }] });
    const resolvedAgencyId = (isWide && agencyId) || sampleProp?.agencyId;

    let plan = 'free';
    let limit = 5;
    let region = 'GB';

    if (resolvedAgencyId) {
      const sub = await this.subscriptionService.getSubscriptionWithPlan(resolvedAgencyId);
      if (sub?.subscription?.plan) {
        plan = sub.subscription.plan;
        region = sub.subscription.regionCode ?? 'GB';
        const regionPlans = REGIONAL_PLANS[region as RegionCode];
        const planDef = regionPlans?.plans?.[plan as keyof typeof regionPlans.plans];
        limit = planDef?.unitLimit ?? 5;
      }
    }

    return { count, plan, limit: limit === -1 ? Infinity : limit, region };
  }

  async listAgencyProperties(
    actor: { id: string; role?: string },
    agencyId: string | undefined,
    query: { page?: number; limit?: number; keywords?: string } = {},
  ): Promise<{ results: any[]; total: number }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 12));
    const offset = (page - 1) * limit;

    // Agency-wide roles (admin/super_admin/property_manager) see the whole
    // agency's pipeline â€” including imports whose agentId is a provisioned
    // external agent. Agents/landlords keep seeing only their own.
    const isWide = ['admin', 'super_admin', 'property_manager'].includes(actor?.role || '');
    const conditions: string[] = isWide && agencyId
      ? ['p."agencyId" = $1', 'p."deletedAt" IS NULL']
      : ['(p."landlordId" = $1 OR p."agentId" = $1)', 'p."deletedAt" IS NULL'];
    const params: any[] = [isWide && agencyId ? agencyId : actor.id];
    let paramIdx = 2;

    if (query.keywords) {
      conditions.push(`(p."addressLine1" ILIKE $${paramIdx} OR p.city ILIKE $${paramIdx} OR p.postcode ILIKE $${paramIdx})`);
      params.push(`%${query.keywords}%`);
      paramIdx++;
    }

    const whereSql = conditions.join(' AND ');
    const [rows, countRows] = await Promise.all([
      this.dataSource.query(
        `SELECT p.id, p."addressLine1", p."addressLine2", p.city, p.postcode,
                p.status, p."listingType", p."propertyType",
                p.bedrooms, p.bathrooms, p.price, p.currency, p."publishedAt",
                p."epcRating", p.sqm,
                t."rentAmount" AS rent, t."rentFrequency" AS "rentFrequency",
                t.status AS "tenancyStatus",
                u."firstName" AS "agentFirstName", u."lastName" AS "agentLastName",
                u.email AS "agentEmail", u.phone AS "agentPhone",
                COALESCE(m.photos, '[]'::json) AS media
         FROM crm.properties p
         LEFT JOIN LATERAL (
           SELECT "rentAmount", "rentFrequency", status
           FROM tenancy.tenancies
           WHERE "propertyId" = p.id AND status = 'active'
           ORDER BY "createdAt" DESC
           LIMIT 1
         ) t ON true
         LEFT JOIN auth.users u ON u.id = p."agentId"
         LEFT JOIN LATERAL (
           SELECT json_agg(json_build_object('url', med.url, 'isPrimary', med."isPrimary", 'type', med."mediaType") ORDER BY med."sortOrder") AS photos
           FROM crm.media med
           WHERE med."propertyId" = p.id
         ) m ON true
         WHERE ${whereSql}
         ORDER BY p."createdAt" DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset],
      ),
      this.dataSource.query(
        `SELECT COUNT(*)::int AS total FROM crm.properties p WHERE ${whereSql}`,
        params,
      ),
    ]);

    return {
      results: rows.map((p: any) => ({
        id: p.id,
        addressLine1: p.addressLine1,
        addressLine2: p.addressLine2,
        city: p.city,
        postcode: p.postcode,
        status: p.status,
        listingType: p.listingType,
        propertyType: p.propertyType,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        price: p.price != null ? Number(p.price) : null,
        currency: p.currency,
        publishedAt: p.publishedAt,
        epcRating: p.epcRating || null,
        sqm: p.sqm != null ? Number(p.sqm) : null,
        rent: p.rent != null ? Number(p.rent) : 0,
        rentFrequency: p.rentFrequency,
        tenancyStatus: p.tenancyStatus,
        media: p.media ?? [],
        agent: p.agentFirstName ? {
          firstName: p.agentFirstName,
          lastName: p.agentLastName,
          email: p.agentEmail,
          phone: p.agentPhone,
        } : null,
      })),
      total: countRows[0]?.total ?? 0,
    };
  }

  async createSavedSearch(
    userId: string,
    filters: SearchPropertiesDto,
    alertFrequency: 'instant' | 'daily' | 'weekly',
  ): Promise<any> {
    const search = this.savedSearches.create({
      userId, filters, alertFrequency,
      name: this.generateSearchName(filters),
    });
    return this.savedSearches.save(search);
  }

  async getSavedSearches(userId: string): Promise<any> {
    const results = await this.savedSearches.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return { results, total: results.length };
  }

  async deleteSavedSearch(userId: string, id: string): Promise<void> {
    await this.savedSearches.delete({ userId, id });
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // HELPERS
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  private generateRef(propertyType: string, postcode: string): string {
    const typeCode = (propertyType || '').slice(0, 3).toUpperCase();
    const pc = String(postcode || '').replace(/\s/g, '').toUpperCase().slice(0, 4);
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `NR-${typeCode}-${pc}-${rand}`;
  }

  private generateSearchName(filters: SearchPropertiesDto): string {
    const parts: string[] = [];
    if (filters.minBeds) parts.push(`${filters.minBeds}+ beds`);
    if (filters.maxPrice) parts.push(`up to Â£${filters.maxPrice.toLocaleString()}`);
    if (filters.postcode) parts.push(`near ${filters.postcode}`);
    if (filters.listingType) parts.push(filters.listingType);
    return parts.length ? parts.join(', ') : 'Property search';
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  // VIRTUAL TOUR
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  async getVirtualTour(propertyId: string) {
    const raw = await this.redis.get(`tour:${propertyId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  }

  async saveVirtualTour(propertyId: string, body: any, agencyId: string): Promise<any> {
    const property = await this.properties.findOne({
      where: { id: propertyId } as any,
    });
    if (!property) throw new NotFoundException(`Property ${propertyId} not found`);
    if ((property as any).agencyId !== agencyId) {
      throw new ForbiddenException('You do not own this property');
    }

    const tourId  = `tour-${propertyId}`;
    const tourData = {
      tourId,
      propertyId,
      scenes:     body.scenes ?? [],
      createdAt:  new Date().toISOString(),
      updatedAt:  new Date().toISOString(),
      embedUrl:   `${this.config.get('FRONTEND_URL', 'https://nextroof.co.uk').replace(/\/+$/, '')}/embed/tour/${tourId}`,
    };

    // Persist in Redis (cache + lightweight store â€” in prod would write to DB/storage)
    await this.redis.setex(`tour:${propertyId}`, 365 * 86400, JSON.stringify(tourData));

    // Update property's virtualTourUrl
    await this.properties.update(propertyId, { virtualTourUrl: tourData.embedUrl } as any);

    await this.kafka.emit('property.tour.saved', { propertyId, agencyId, sceneCount: tourData.scenes.length });
    this.logger.log(`Virtual tour saved: property=${propertyId} scenes=${tourData.scenes.length}`);

    return tourData;
  }

  async deleteVirtualTour(propertyId: string, agencyId: string): Promise<void> {
    const property = await this.properties.findOne({ where: { id: propertyId } as any });
    if (!property) throw new NotFoundException(`Property ${propertyId} not found`);
    if ((property as any).agencyId !== agencyId) throw new ForbiddenException('Not authorised');

    await this.redis.del(`tour:${propertyId}`);
    await this.properties.update(propertyId, { virtualTourUrl: null } as any);
    this.logger.log(`Virtual tour deleted: property=${propertyId}`);
  }
}

