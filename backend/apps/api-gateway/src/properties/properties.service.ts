import { Injectable, NotFoundException, BadRequestException, ForbiddenException, Logger, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ComplianceService } from '../compliance/compliance.service';
import { PropertyMarketingService } from '../property-marketing/property-marketing.service';
import { Property, Media, SavedProperty, SavedSearch, PropertyView } from '../common/entities/entities';

// ── DTOs ─────────────────────────────────────────────────────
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
  parking?: string;
  garden?: boolean;
  ensuite?: boolean;
  furnished?: string;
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
  polygon?: Array<[number, number]>; // GeoJSON polygon vertices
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
    @Inject(forwardRef(() => ComplianceService)) private complianceService: ComplianceService,
    @Inject(forwardRef(() => PropertyMarketingService)) private marketingService: PropertyMarketingService,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // CREATE & UPDATE
  // ═══════════════════════════════════════════════════════════

  async createProperty(dto: CreatePropertyDto, agencyId: string, user?: any): Promise<any> {
    const d = dto as any;
    const effectiveAgencyId = agencyId || d.agencyId;
    if (!effectiveAgencyId) throw new BadRequestException('Agency ID is required to create a property');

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

    const property = this.properties.create({ ...dto, ...overrides });
    await this.properties.save(property);

    await this.kafka.emit('property.created', {
      propertyId: property.id, agencyId: effectiveAgencyId,
      listingType: dto.listingType,
    });

    this.emitter.emit('kiki.property.valuation_requested', { propertyId: property.id });

    return property;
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
    propertyType?: string;
    description?: string;
    images?: string[];
    url?: string;
    features?: string[];
    epc?: string;
  }, agencyId: string, user?: any): Promise<any> {
    if (!agencyId) throw new BadRequestException('Agency ID is required');

    const listingType = listing.priceFrequency === 'pw' || listing.priceFrequency === 'pm'
      ? 'rental'
      : 'sale';

    const dto: any = {
      listingType,
      propertyType: listing.propertyType || 'flat',
      bedrooms: listing.bedrooms || 0,
      bathrooms: listing.bathrooms || 0,
      price: Math.round(listing.price),
      currency: 'GBP',
      addressLine1: listing.address,
      city: listing.postcode.split(' ')[0] || '',
      postcode: listing.postcode,
      countryCode: 'GB',
      lat: 0,
      lon: 0,
      description: listing.description || '',
      features: listing.features || [],
      epcRating: listing.epc || undefined,
    };

    const property = await this.createProperty(dto, agencyId, user);

    await this.properties.update(property.id, {
      metadata: {
        ...property.metadata,
        importedFrom: listing.portal,
        portalUrl: listing.url,
        portalTitle: listing.title,
        importedAt: new Date().toISOString(),
      },
    });

    if (listing.images?.length) {
      for (let i = 0; i < listing.images.length; i++) {
        const imageUrl = listing.images[i];
        if (!imageUrl) continue;
        await this.dataSource.query(
          `INSERT INTO crm.media ("propertyId", "agencyId", "mediaType", url, "sortOrder", "isPrimary", "caption", "createdAt")
           VALUES ($1, $2, 'image', $3, $4, $5, $6, NOW())`,
          [property.id, agencyId, imageUrl, i, i === 0, listing.title || null],
        );
      }
    }

    return { ...property, importedImages: listing.images?.length || 0 };
  }

  async updateProperty(
    propertyId: string,
    updates: Partial<CreatePropertyDto>,
    agencyId: string,
  ): Promise<any> {
    const prop = await this.properties.findOne({ where: { id: propertyId, agencyId } });
    if (!prop) throw new NotFoundException('Property not found');

    const geoUpdate = (updates.lat && updates.lon)
      ? { geoPoint: { type: 'Point', coordinates: [updates.lon, updates.lat] } }
      : {};

    await this.properties.update(propertyId, { ...updates, ...geoUpdate });

    // Re-index in ES if published
    if (prop.status === 'published') {
      await this.indexProperty(propertyId);
    }

    await this.kafka.emit('property.updated', { propertyId, agencyId });
    return this.properties.findOne({ where: { id: propertyId } });
  }

  async publishProperty(propertyId: string, agencyId: string, portalChannels?: string[]): Promise<any> {
    const prop = await this.properties.findOne({ where: { id: propertyId, agencyId } });
    if (!prop) throw new NotFoundException();
    if (!['draft', 'unpublished'].includes(prop.status)) {
      throw new BadRequestException(`Cannot publish property in status '${prop.status}'`);
    }

    // Validation: must have at least 3 photos
    const photoCount = await this.media.count({
      where: { propertyId, mediaType: 'image' },
    });
    if (photoCount < 3) {
      throw new BadRequestException('Property must have at least 3 photos to publish');
    }

    // ── COMPLIANCE GATE ───────────────────────────────────────
    // Check all mandatory regional documents before allowing publish
    try {
      await this.complianceService.enforceListing(propertyId, prop.listingType);
    } catch (err: any) {
      // Re-throw as BadRequest with compliance detail
      throw new BadRequestException(err.message ?? 'Compliance requirements not met');
    }
    // ─────────────────────────────────────────────────────────

    await this.properties.update(propertyId, {
      status: 'published',
      publishedAt: new Date(),
    });

    await this.indexProperty(propertyId);

    // ── ONE-CLICK PORTAL PUBLISH ──────────────────────────────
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
    // ─────────────────────────────────────────────────────────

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

  // ═══════════════════════════════════════════════════════════
  // SEARCH (PostgreSQL FTS + PostGIS — replaces Elasticsearch)
  // ═══════════════════════════════════════════════════════════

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
    } = dto;

    const conditions: string[] = ["p.status = 'published'"];
    const params: any[] = [];
    let paramIdx = 1;

    if (listingType) {
      conditions.push(`p."listingType" = $${paramIdx++}`);
      params.push(listingType);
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
      conditions.push(`p.features @> $${paramIdx++}`);
      params.push(features);
    }

    // Full-text search with PostgreSQL FTS
    let tsRankClause = '0';
    if (keywords) {
      conditions.push(`to_tsvector('english', COALESCE(p.description, '') || ' ' || p.city || ' ' || p.postcode) @@ plainto_tsquery('english', $${paramIdx})`);
      tsRankClause = `ts_rank(to_tsvector('english', COALESCE(p.description, '') || ' ' || p.city || ' ' || p.postcode), plainto_tsquery('english', $${paramIdx}))`;
      params.push(keywords);
      paramIdx++;
    }

    // Geo filter (lat/lng numerics — haversine in km)
    let distanceClause = '0';
    if (lat && lon) {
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
             p.bedrooms, p.bathrooms, p.price, p.currency,
             p.city, p.postcode, p.country, p."regionCode",
             p."floorAreaSqm", p.features, p."epcRating",
             p.status, p."publishedAt", p."agencyId",
             p.title, p."addressLine1", p."addressLine2",
             p."councilTaxBand", p."serviceCharge", p."groundRent",
             p."completionDate", p."completionYear", p."unitsAvailable",
             p.lat, p.lng,
             p.photos,
             p.videos,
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
      LIMIT ${paramIdx++} OFFSET ${paramIdx++}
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
      bedrooms: r.bedrooms,
      bathrooms: r.bathrooms,
      price: Number(r.price),
      currency: r.currency,
      city: r.city,
      postcode: r.postcode,
      countryCode: r.country,
      regionCode: r.regionCode,
      floorAreaSqm: r.floorAreaSqm,
      features: r.features ?? [],
      media: (r.photos ?? []).map((url: string, i: number) => ({ url, isPrimary: i === 0 })),
      videos: Array.isArray(r.videos) ? r.videos : [],
      epcRating: r.epcRating,
      councilTaxBand: r.councilTaxBand,
      tenure: r.tenure,
      serviceCharge: r.serviceCharge !== null && r.serviceCharge !== undefined ? Number(r.serviceCharge) : null,
      groundRent: r.groundRent !== null && r.groundRent !== undefined ? Number(r.groundRent) : null,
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
        jsonb_object_agg("propertyType", cnt) as by_type,
        jsonb_object_agg(bedrooms::text, cnt) as by_beds,
        jsonb_object_agg("epcRating", cnt) as by_epc,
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

  // ═══════════════════════════════════════════════════════════
  // INDEXING (PostgreSQL FTS — no separate index needed)
  // ═══════════════════════════════════════════════════════════

  async indexProperty(propertyId: string): Promise<void> {
    // With PostgreSQL FTS, properties are searchable immediately after insert/update
    // No separate indexing step needed — just emit event for any downstream consumers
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

  // ═══════════════════════════════════════════════════════════
  // PORTAL (saved searches, views, favourites)
  // ═══════════════════════════════════════════════════════════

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
              p.country, p."regionCode", p."listingType", p."propertyType", p.status,
              p.bedrooms, p.bathrooms, p."floorAreaSqm", p.price, p.currency,
              p."epcRating", p."councilTaxBand", p.tenure, p."serviceCharge", p."groundRent",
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
       WHERE p.id = $1 AND p.status = 'published'`,
      [propertyId],
    );

    if (!rows.length) throw new NotFoundException('Property not found');

    const r = rows[0];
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
      bedrooms: Number(r.bedrooms),
      bathrooms: Number(r.bathrooms),
      floorAreaSqm: r.floorAreaSqm ? Number(r.floorAreaSqm) : null,
      price: Number(r.price),
      currency: r.currency,
      epcRating: r.epcRating,
      councilTaxBand: r.councilTaxBand,
      tenure: r.tenure,
      serviceCharge: r.serviceCharge !== null && r.serviceCharge !== undefined ? Number(r.serviceCharge) : null,
      groundRent: r.groundRent !== null && r.groundRent !== undefined ? Number(r.groundRent) : null,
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
    };

    await this.redis.setex(cacheKey, 300, JSON.stringify(property));

    // Track view (fire-and-forget)
    if (viewerId) {
      this.trackView(propertyId, viewerId).catch(() => {});
    }

    return property;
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
    if (existing) return; // already saved — idempotent
    await this.savedProperties.save({ propertyId, userId });
  }

  async unsaveProperty(propertyId: string, userId: string): Promise<void> {
    await this.savedProperties.delete({ propertyId, userId });
  }

  // ── VIDEO ───────────────────────────────────────────────────────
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

  // ── IMAGE ──────────────────────────────────────────────────────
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
       SET photos = COALESCE(photos, '[]'::jsonb) || to_jsonb($2::text),
           "updatedAt" = NOW()
       WHERE id = $1`,
      [propertyId, url],
    );

    await this.redis.del(`property:${propertyId}`).catch(() => {});
    return media;
  }

  async deleteImage(propertyId: string, mediaId: string, agencyId: string): Promise<void> {
    const mediaItem = await this.media.findOne({ where: { id: mediaId, propertyId, agencyId } });
    if (!mediaItem) throw new NotFoundException('Image not found');

    // Remove from properties.properties.photos jsonb array
    await this.dataSource.query(
      `UPDATE properties.properties
       SET photos = COALESCE(photos, '[]'::jsonb) - (
         SELECT ordinality - 1
         FROM jsonb_array_elements_text(COALESCE(photos, '[]'::jsonb)) WITH ORDINALITY
         WHERE value = $2
       ),
       "updatedAt" = NOW()
       WHERE id = $1`,
      [propertyId, mediaItem.url],
    );

    await this.media.delete(mediaId);
    await this.redis.del(`property:${propertyId}`).catch(() => {});
  }

  async updateImage(
    propertyId: string,
    mediaId: string,
    agencyId: string,
    updates: { caption?: string; sortOrder?: number; isPrimary?: boolean },
  ): Promise<Media> {
    const mediaItem = await this.media.findOne({ where: { id: mediaId, propertyId, agencyId } });
    if (!mediaItem) throw new NotFoundException('Image not found');

    if (updates.isPrimary) {
      // Reset all other images' isPrimary flag
      await this.media.update({ propertyId, mediaType: 'image' }, { isPrimary: false });
    }

    Object.assign(mediaItem, updates);
    await this.media.save(mediaItem);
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

  async listAgencyProperties(
    userId: string,
    query: { page?: number; limit?: number; keywords?: string } = {},
  ): Promise<{ results: any[]; total: number }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 12));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['(p."landlordId" = $1 OR p."agentId" = $1)', 'p."deletedAt" IS NULL'];
    const params: any[] = [userId];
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

  // ═══════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════

  private generateRef(propertyType: string, postcode: string): string {
    const typeCode = propertyType.slice(0, 3).toUpperCase();
    const pc = postcode.replace(/\s/g, '').toUpperCase().slice(0, 4);
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `NR-${typeCode}-${pc}-${rand}`;
  }

  private generateSearchName(filters: SearchPropertiesDto): string {
    const parts: string[] = [];
    if (filters.minBeds) parts.push(`${filters.minBeds}+ beds`);
    if (filters.maxPrice) parts.push(`up to £${filters.maxPrice.toLocaleString()}`);
    if (filters.postcode) parts.push(`near ${filters.postcode}`);
    if (filters.listingType) parts.push(filters.listingType);
    return parts.length ? parts.join(', ') : 'Property search';
  }

  // ═══════════════════════════════════════════════════════════
  // VIRTUAL TOUR
  // ═══════════════════════════════════════════════════════════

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

    // Persist in Redis (cache + lightweight store — in prod would write to DB/storage)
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

