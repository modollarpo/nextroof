import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { GuestyAdapter } from './guesty.adapter';
import { Property, Media } from '../../common/entities/entities';

@Injectable()
export class GuestyService {
  private readonly logger = new Logger(GuestyService.name);
  private readonly TOKEN_PREFIX = 'guesty:token';
  private readonly BASE_URL = 'https://open-api.guesty.com/v1';

  constructor(
    private readonly adapter: GuestyAdapter,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRepository(Media) private media: Repository<Media>,
    private config: ConfigService,
  ) {}

  private getCredentials() {
    return {
      clientId: this.config.get<string>('GUESTY_CLIENT_ID') || '',
      clientSecret: this.config.get<string>('GUESTY_CLIENT_SECRET') || '',
    };
  }

  private async guestyGet<T = any>(clientId: string, clientSecret: string, agencyId: string, path: string): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    try {
      const token = await (this.adapter as any).getAccessToken({ agencyId, credentials: { clientId, clientSecret }, integrationId: 'guesty' });
      const response = await fetch(`${this.BASE_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: controller.signal,
      });
      const body = await response.text();
      if (!response.ok) throw new Error(`Guesty API ${response.status}: ${body}`);
      return JSON.parse(body);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async guestyPost<T = any>(clientId: string, clientSecret: string, agencyId: string, path: string, body: any): Promise<T> {
    const token = await (this.adapter as any).getAccessToken({ agencyId, credentials: { clientId, clientSecret }, integrationId: 'guesty' });
    const response = await fetch(`${this.BASE_URL}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Guesty API ${response.status}: ${text}`);
    return JSON.parse(text);
  }

  private async guestyPut<T = any>(clientId: string, clientSecret: string, agencyId: string, path: string, body: any): Promise<T> {
    const token = await (this.adapter as any).getAccessToken({ agencyId, credentials: { clientId, clientSecret }, integrationId: 'guesty' });
    const response = await fetch(`${this.BASE_URL}${path}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Guesty API ${response.status}: ${text}`);
    return JSON.parse(text);
  }

  private async guestyDelete(clientId: string, clientSecret: string, agencyId: string, path: string): Promise<void> {
    const token = await (this.adapter as any).getAccessToken({ agencyId, credentials: { clientId, clientSecret }, integrationId: 'guesty' });
    const response = await fetch(`${this.BASE_URL}${path}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Guesty API ${response.status}: ${body}`);
    }
  }

  async getAccount(clientId: string, clientSecret: string, agencyId: string) {
    return this.guestyGet(clientId, clientSecret, agencyId, '/accounts/me');
  }

  async getListings(clientId: string, clientSecret: string, agencyId: string, page = 1, limit = 50) {
    return this.guestyGet(clientId, clientSecret, agencyId, `/listings?page=${page}&limit=${limit}`);
  }

  async getListing(clientId: string, clientSecret: string, agencyId: string, listingId: string) {
    return this.guestyGet(clientId, clientSecret, agencyId, `/listings/${listingId}`);
  }

  async createListing(clientId: string, clientSecret: string, agencyId: string, payload: Record<string, any>) {
    return this.guestyPost(clientId, clientSecret, agencyId, '/listings', payload);
  }

  async updateListing(clientId: string, clientSecret: string, agencyId: string, listingId: string, payload: Record<string, any>) {
    return this.guestyPut(clientId, clientSecret, agencyId, `/listings/${listingId}`, payload);
  }

  async deleteListing(clientId: string, clientSecret: string, agencyId: string, listingId: string) {
    return this.guestyDelete(clientId, clientSecret, agencyId, `/listings/${listingId}`);
  }

  async getReservations(
    clientId: string, clientSecret: string, agencyId: string,
    filters: { listingId?: string; status?: string; page?: number; limit?: number } = {},
  ) {
    const params = new URLSearchParams();
    if (filters.listingId) params.set('listingId', filters.listingId);
    if (filters.status) params.set('status', filters.status);
    params.set('page', String(filters.page || 1));
    params.set('limit', String(filters.limit || 50));
    return this.guestyGet(clientId, clientSecret, agencyId, `/reservations?${params.toString()}`);
  }

  async getReservation(clientId: string, clientSecret: string, agencyId: string, reservationId: string) {
    return this.guestyGet(clientId, clientSecret, agencyId, `/reservations/${reservationId}`);
  }

  async getCalendar(clientId: string, clientSecret: string, agencyId: string, listingId: string, from: string, to: string) {
    return this.guestyGet(clientId, clientSecret, agencyId, `/calendar/listings/${listingId}?from=${from}&to=${to}`);
  }

  async updateCalendar(clientId: string, clientSecret: string, agencyId: string, listingId: string, days: Array<{ date: string; status: string; price?: number; minStay?: number }>) {
    return this.guestyPut(clientId, clientSecret, agencyId, `/calendar/listings/${listingId}`, { days });
  }

  // ═══════════════════════════════════════════════════════════
  // FULL IMPORT: Guesty → NextRoof crm.properties + crm.media
  // ═══════════════════════════════════════════════════════════

  async syncListingsToLocal(clientId: string, clientSecret: string, agencyId: string) {
    const startTime = Date.now();
    const allListings: any[] = [];
    let page = 1;
    let hasMore = true;

    // Paginate through all Guesty listings
    while (hasMore) {
      const response = await this.guestyGet<{ data?: { docs?: any[]; pages?: number } }>(
        clientId, clientSecret, agencyId, `/listings?page=${page}&limit=100`,
      );
      const docs = response.data?.docs ?? [];
      allListings.push(...docs);
      hasMore = docs.length === 100;
      page++;
    }

    this.logger.log(`Fetched ${allListings.length} Guesty listings for agency ${agencyId}`);

    let created = 0;
    let updated = 0;
    let unchanged = 0;
    const errors: Array<{ guestyId: string; error: string }> = [];

    for (const listing of allListings) {
      try {
        const result = await this.upsertGuestyListing(listing, agencyId);
        if (result === 'created') created++;
        else if (result === 'updated') updated++;
        else unchanged++;
      } catch (err) {
        errors.push({ guestyId: listing._id, error: (err as Error).message });
        this.logger.error(`Failed to sync Guesty listing ${listing._id}: ${(err as Error).message}`);
      }
    }

    const duration = Date.now() - startTime;
    this.logger.log(`Guesty sync complete for agency ${agencyId}: ${created} created, ${updated} updated, ${unchanged} unchanged, ${errors.length} errors (${duration}ms)`);

    return {
      success: errors.length === 0,
      synced: allListings.length,
      created,
      updated,
      unchanged,
      errors,
      duration,
    };
  }

  private async upsertGuestyListing(listing: any, agencyId: string): Promise<'created' | 'updated' | 'unchanged'> {
    const externalRef = `guesty:${listing._id}`;

    // Check if property already exists
    const existing = await this.properties.findOne({ where: { externalRef } });

    const propertyData = this.mapGuestyListingToProperty(listing, agencyId, externalRef);

    if (existing) {
      // Check if anything changed (price, status, address)
      const priceChanged = Number(existing.price) !== Number(propertyData.price);
      const statusChanged = existing.status !== propertyData.status;
      const addressChanged = existing.addressLine1 !== propertyData.addressLine1 || existing.city !== propertyData.city;

      if (!priceChanged && !statusChanged && !addressChanged) {
        return 'unchanged';
      }

      // Update existing property
      await this.properties.update(existing.id, propertyData as any);

      // Sync images
      await this.syncGuestyMedia(existing.id, agencyId, listing);

      return 'updated';
    }

    // Create new property
    const property = this.properties.create(propertyData);
    const saved = await this.properties.save(property);

    // Sync images
    await this.syncGuestyMedia(saved.id, agencyId, listing);

    return 'created';
  }

  private mapGuestyListingToProperty(listing: any, agencyId: string, externalRef: string) {
    const address = listing.address || {};
    const lat = address.lat ?? listing.lat;
    const lng = address.lng ?? listing.lng ?? listing.lon;
    const bedrooms = listing.bedrooms || listing.rooms || 1;
    const bathrooms = listing.bathrooms || 1;

    // Map Guesty roomType to NextRoof listingType
    let listingType = 'rental';
    if (listing.roomType?.includes('sale') || listing.listingType === 'sale') {
      listingType = 'sale';
    }

    // Map Guesty property type
    let propertyType = 'apartment';
    if (listing.propertyType) {
      propertyType = listing.propertyType;
    } else if (listing.roomType?.includes('home')) {
      propertyType = 'house';
    }

    // Price: Guesty prices are per night, convert to monthly (x30)
    const nightlyPrice = listing.price?.nightly ?? listing.prices?.nightly ?? listing.price ?? 0;
    const monthlyPrice = Math.round(nightlyPrice * 30);

    const geoPoint = (lat != null && lng != null)
      ? { type: 'Point', coordinates: [Number(lng), Number(lat)] }
      : undefined;

    return {
      agencyId,
      agentId: agencyId,
      externalRef,
      listingType,
      propertyType,
      bedrooms,
      bathrooms,
      price: monthlyPrice || 0,
      currency: listing.price?.currency || listing.currency || 'GBP',
      addressLine1: address.street || address.line1 || listing.title || 'Untitled Property',
      addressLine2: address.line2 || null,
      city: address.city || listing.city || 'Unknown',
      postcode: address.zip || address.postcode || '',
      countryCode: address.country || 'GB',
      regionCode: address.country || 'GB',
      geoPoint: geoPoint as any,
      sqm: listing.sqm || listing.area || null,
      features: this.extractFeatures(listing),
      description: listing.description || listing.summary || '',
      status: listing.active !== false ? 'published' : 'draft',
      metadata: {
        guestyId: listing._id,
        guestyStatus: listing.status,
        guestyActive: listing.active,
        guestyRoomType: listing.roomType,
        accommodates: listing.accommodates,
        minStay: listing.minStay,
        checkInTime: listing.checkInTime,
        checkOutTime: listing.checkOutTime,
        instantBookable: listing.instantBookable,
        guestyUrl: listing.url,
        importedFrom: 'guesty',
        importedAt: new Date().toISOString(),
        nightlyPrice,
      },
    };
  }

  private extractFeatures(listing: any): string[] {
    const features: string[] = [];
    if (listing.amenities?.length) {
      features.push(...listing.amenities.map((a: any) => typeof a === 'string' ? a : a.name || a.label).filter(Boolean));
    }
    if (listing.highlights?.length) {
      features.push(...listing.highlights.map((h: any) => typeof h === 'string' ? h : h.name || h.label).filter(Boolean));
    }
    if (listing.wifi) features.push('WiFi');
    if (listing.parking) features.push('Parking');
    if (listing.pool) features.push('Pool');
    if (listing.airConditioning) features.push('Air Conditioning');
    if (listing.kitchen) features.push('Kitchen');
    if (listing.washer) features.push('Washer');
    if (listing.dryer) features.push('Dryer');
    if (listing.tv) features.push('TV');
    if (listing.hotTub) features.push('Hot Tub');
    if (listing.evCharging) features.push('EV Charging');
    return [...new Set(features)];
  }

  private async syncGuestyMedia(propertyId: string, agencyId: string, listing: any) {
    const photos = listing.pictures ?? listing.photos ?? listing.images ?? [];
    if (!photos.length) return;

    // Get existing media for this property
    const existingMedia = await this.media.find({ where: { propertyId } });
    const existingUrls = new Set(existingMedia.map(m => m.url));

    const newMedia: Partial<Media>[] = [];
    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const url = typeof photo === 'string' ? photo : photo.url;
      if (!url || existingUrls.has(url)) continue;

      newMedia.push({
        propertyId,
        agencyId,
        mediaType: 'image',
        url,
        caption: typeof photo === 'object' ? photo.caption || photo.description : null,
        sortOrder: typeof photo === 'object' ? (photo.order ?? i) : i,
        isPrimary: i === 0,
      });
    }

    if (newMedia.length) {
      await this.media.save(this.media.create(newMedia));
      this.logger.log(`Synced ${newMedia.length} images for property ${propertyId}`);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // SCHEDULED SYNC (every 6 hours)
  // ═══════════════════════════════════════════════════════════

  @Cron(CronExpression.EVERY_6_HOURS)
  async handleScheduledSync() {
    const { clientId, clientSecret } = this.getCredentials();
    if (!clientId || !clientSecret) {
      this.logger.debug('Skipping Guesty scheduled sync: no credentials configured');
      return;
    }

    // Get all agencies with Guesty integration enabled
    // For now, sync all agencies that have properties with guesty: external refs
    const agencies = await this.properties
      .createQueryBuilder('p')
      .select('DISTINCT p."agencyId"')
      .where('p."externalRef" LIKE :prefix', { prefix: 'guesty:%' })
      .getRawMany();

    for (const { agencyId } of agencies) {
      try {
        this.logger.log(`Running scheduled Guesty sync for agency ${agencyId}`);
        await this.syncListingsToLocal(clientId, clientSecret, agencyId);
      } catch (err) {
        this.logger.error(`Scheduled Guesty sync failed for agency ${agencyId}: ${(err as Error).message}`);
      }
    }
  }
}
