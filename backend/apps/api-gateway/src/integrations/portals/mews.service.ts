import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { MewsAdapter, MewsCredentials } from './mews.adapter';
import { Property, Media } from '../../common/entities/entities';

@Injectable()
export class MewsService {
  private readonly logger = new Logger(MewsService.name);

  constructor(
    private readonly adapter: MewsAdapter,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRepository(Media) private media: Repository<Media>,
    private config: ConfigService,
  ) {}

  private getCredentials(): MewsCredentials {
    return {
      clientToken: this.config.get<string>('MEWS_CLIENT_TOKEN') || '',
      accessToken: this.config.get<string>('MEWS_ACCESS_TOKEN') || '',
    };
  }

  async getConfiguration(clientToken: string, accessToken: string) {
    return this.adapter.getConfiguration({ clientToken, accessToken });
  }

  async getResources(clientToken: string, accessToken: string) {
    return this.adapter.getAllResources({ clientToken, accessToken });
  }

  async getServices(clientToken: string, accessToken: string) {
    return this.adapter.getAllServices({ clientToken, accessToken });
  }

  async getRates(clientToken: string, accessToken: string) {
    return this.adapter.getAllRates({ clientToken, accessToken });
  }

  async getReservations(
    clientToken: string,
    accessToken: string,
    states?: string[],
  ) {
    return this.adapter.getAllReservations({ clientToken, accessToken }, { states });
  }

  async getCustomers(clientToken: string, accessToken: string) {
    return this.adapter.getAllCustomers({ clientToken, accessToken });
  }

  async getResourceCategories(clientToken: string, accessToken: string) {
    return this.adapter.getAllResourceCategories({ clientToken, accessToken });
  }

  async getResourceFeatures(clientToken: string, accessToken: string) {
    return this.adapter.getAllResourceFeatures({ clientToken, accessToken });
  }

  async getResourceOccupancy(
    clientToken: string,
    accessToken: string,
    resourceIds: string[],
    startUtc: string,
    endUtc: string,
  ) {
    return this.adapter.getResourceOccupancy(
      { clientToken, accessToken },
      resourceIds,
      startUtc,
      endUtc,
    );
  }

  // ═══════════════════════════════════════════════════════════
  // FULL IMPORT: Mews Resources → NextRoof crm.properties
  // ═══════════════════════════════════════════════════════════

  async syncListingsToLocal(clientToken: string, accessToken: string) {
    const startTime = Date.now();
    const creds = { clientToken, accessToken };

    // Fetch config for property info
    const config = await this.adapter.getConfiguration(creds);
    const enterprise = config.Enterprise || {};
    const agencyId = enterprise.Id || 'mews-default';

    // Fetch all resources (rooms/spaces)
    const resourcesResponse = await this.adapter.getAllResources(creds, 500);
    const resources = resourcesResponse.Resources || [];

    this.logger.log(`Fetched ${resources.length} Mews resources for enterprise ${enterprise.Name}`);

    // Fetch resource categories for type mapping
    const categoriesResponse = await this.adapter.getAllResourceCategories(creds);
    const categories = categoriesResponse.ResourceCategories || [];
    const categoryMap = new Map<string, any>(categories.map((c: any) => [c.Id, c]));

    // Fetch resource features
    const featuresResponse = await this.adapter.getAllResourceFeatures(creds);
    const featureAssignments = featuresResponse.ResourceFeatureAssignments || [];

    let created = 0;
    let updated = 0;
    let unchanged = 0;
    const errors: Array<{ mewsId: string; error: string }> = [];

    for (const resource of resources) {
      try {
        const result = await this.upsertMewsResource(resource, agencyId, enterprise, categoryMap, featureAssignments);
        if (result === 'created') created++;
        else if (result === 'updated') updated++;
        else unchanged++;
      } catch (err) {
        errors.push({ mewsId: resource.Id, error: (err as Error).message });
        this.logger.error(`Failed to sync Mews resource ${resource.Id}: ${(err as Error).message}`);
      }
    }

    const duration = Date.now() - startTime;
    this.logger.log(`Mews sync complete: ${created} created, ${updated} updated, ${unchanged} unchanged, ${errors.length} errors (${duration}ms)`);

    return {
      success: errors.length === 0,
      synced: resources.length,
      created,
      updated,
      unchanged,
      errors,
      duration,
      enterprise: {
        name: enterprise.Name,
        id: enterprise.Id,
        address: enterprise.Address,
      },
    };
  }

  private async upsertMewsResource(
    resource: any,
    agencyId: string,
    enterprise: any,
    categoryMap: Map<string, any>,
    featureAssignments: any[],
  ): Promise<'created' | 'updated' | 'unchanged'> {
    const externalRef = `mews:${resource.Id}`;

    const existing = await this.properties.findOne({ where: { externalRef } });

    const propertyData = this.mapMewsResourceToProperty(
      resource,
      agencyId,
      enterprise,
      categoryMap,
      featureAssignments,
    );

    if (existing) {
      const priceChanged = Number(existing.price) !== propertyData.price;
      const statusChanged = existing.status !== propertyData.status;
      const nameChanged = existing.addressLine1 !== propertyData.addressLine1;

      if (!priceChanged && !statusChanged && !nameChanged) {
        return 'unchanged';
      }

      const { geoPoint, ...rest } = propertyData;
      const updatePayload: any = { ...rest };
      if (geoPoint) {
        updatePayload.geoPoint = () =>
          `ST_SetSRID(ST_MakePoint(${geoPoint.coordinates[0]}, ${geoPoint.coordinates[1]}), 4326)`;
      }
      await this.properties.update(existing.id, updatePayload);
      return 'updated';
    }

    const property = this.properties.create(propertyData as any);
    await this.properties.save(property);
    return 'created';
  }

  private mapMewsResourceToProperty(
    resource: any,
    agencyId: string,
    enterprise: any,
    categoryMap: Map<string, any>,
    featureAssignments: any[],
  ) {
    const address = enterprise.Address || {};
    const lat = address.Latitude;
    const lng = address.Longitude;
    const descriptions = resource.Descriptions || {};
    const description = descriptions['en-US'] || descriptions['en-GB'] || Object.values(descriptions)[0] || '';
    const externalNames = resource.ExternalNames || {};
    const displayName = externalNames['en-US'] || externalNames['en-GB'] || resource.Name;

    // Determine property type from resource category
    let propertyType = 'apartment';
    const categoryId = resource.RequestedResourceCategoryId;
    if (categoryId) {
      const cat = categoryMap.get(categoryId);
      if (cat) {
        const catName = (cat.Name || '').toLowerCase();
        if (catName.includes('suite')) propertyType = 'house';
        else if (catName.includes('dorm')) propertyType = 'house';
        else if (catName.includes('villa')) propertyType = 'house';
        else if (catName.includes('cabin') || catName.includes('lodge')) propertyType = 'house';
      }
    }

    // Map Mews resource features to NextRoof features
    const resourceFeatures = featureAssignments
      .filter((fa: any) => fa.ResourceId === resource.Id)
      .map((fa: any) => fa.FeatureName || fa.Name)
      .filter(Boolean);

    // Determine floor from data
    const data = resource.Data?.Value || {};
    const floor = data.FloorNumber ? parseInt(data.FloorNumber, 10) : null;

    const geoPoint =
      lat != null && lng != null
        ? { type: 'Point', coordinates: [Number(lng), Number(lat)] }
        : undefined;

    // State mapping: Mews states (Clean/Dirty/Inspected) → NextRoof status
    let status = 'published';
    if (resource.State === 'OutOfOrder' || !resource.IsActive) {
      status = 'draft';
    }

    return {
      agencyId,
      agentId: agencyId,
      externalRef: `mews:${resource.Id}`,
      listingType: 'rental',
      propertyType,
      bedrooms: 1,
      bathrooms: 1,
      price: 0,
      currency: enterprise.Currencies?.find((c: any) => c.IsDefault)?.Currency || 'GBP',
      addressLine1: displayName || resource.Name,
      addressLine2: null,
      city: address.City || enterprise.Name || 'Unknown',
      postcode: address.PostalCode || '',
      countryCode: address.CountryCode || enterprise.LegalEnvironmentCode?.split('-')[0] || 'GB',
      regionCode: enterprise.AccommodationEnvironmentCode || 'GB',
      geoPoint,
      features: resourceFeatures,
      description,
      status,
      metadata: {
        mewsId: resource.Id,
        mewsState: resource.State,
        mewsIsActive: resource.IsActive,
        floorNumber: data.FloorNumber,
        locationNotes: data.LocationNotes,
        importedFrom: 'mews',
        importedAt: new Date().toISOString(),
        enterpriseId: enterprise.Id,
        enterpriseName: enterprise.Name,
        timeZone: enterprise.TimeZoneIdentifier,
        legalEnvironment: enterprise.LegalEnvironmentCode,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════
  // WEBHOOK HANDLERS (real-time sync)
  // ═══════════════════════════════════════════════════════════

  async handleWebhook(body: {
    EnterpriseId: string;
    IntegrationId: string;
    Events: Array<{ Discriminator: string; Value: { Id: string } }>;
  }) {
    const { EnterpriseId, Events } = body;
    this.logger.log(`Mews webhook received: ${Events.length} events for enterprise ${EnterpriseId}`);

    // Process asynchronously — don't block the response to Mews
    this.processWebhookEvents(EnterpriseId, Events).catch((err) => {
      this.logger.error(`Webhook processing failed: ${(err as Error).message}`);
    });

    // Return immediately so Mews doesn't retry
    return { success: true };
  }

  private async processWebhookEvents(
    enterpriseId: string,
    events: Array<{ Discriminator: string; Value: { Id: string } }>,
  ) {
    const { clientToken, accessToken } = this.getCredentials();
    if (!clientToken || !accessToken) {
      this.logger.debug('Skipping webhook processing: no credentials');
      return;
    }
    const creds = { clientToken, accessToken };

    // Deduplicate events by discriminator+id
    const seen = new Set<string>();
    const unique = events.filter((e) => {
      const key = `${e.Discriminator}:${e.Value.Id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    for (const event of unique) {
      try {
        switch (event.Discriminator) {
          case 'ResourceUpdated':
            await this.handleResourceUpdated(creds, enterpriseId, event.Value.Id);
            break;
          case 'ServiceOrderUpdated':
            this.logger.debug(`ServiceOrderUpdated: ${event.Value.Id} — reservation sync handled via polling`);
            break;
          case 'CustomerAdded':
          case 'CustomerUpdated':
            this.logger.debug(`Customer event ${event.Discriminator}: ${event.Value.Id}`);
            break;
          default:
            this.logger.debug(`Unhandled webhook event: ${event.Discriminator}`);
        }
      } catch (err) {
        this.logger.error(`Error processing ${event.Discriminator} ${event.Value.Id}: ${(err as Error).message}`);
      }
    }
  }

  private async handleResourceUpdated(
    creds: MewsCredentials,
    enterpriseId: string,
    resourceId: string,
  ) {
    // Fetch all resources and find the one that changed
    const response = await this.adapter.getAllResources(creds, 500);
    const resources = response.Resources || [];
    const resource = resources.find((r: any) => r.Id === resourceId);
    if (!resource) {
      this.logger.debug(`Resource ${resourceId} not found in enterprise ${enterpriseId}`);
      return;
    }

    // Fetch enterprise config for address info
    const config = await this.adapter.getConfiguration(creds);
    const enterprise = config.Enterprise || {};

    // Fetch categories and features
    const categoriesResponse = await this.adapter.getAllResourceCategories(creds);
    const categories = categoriesResponse.ResourceCategories || [];
    const categoryMap = new Map<string, any>(categories.map((c: any) => [c.Id, c]));
    const featuresResponse = await this.adapter.getAllResourceFeatures(creds);
    const featureAssignments = featuresResponse.ResourceFeatureAssignments || [];

    // Upsert this single resource
    const agencyId = enterpriseId;
    const externalRef = `mews:${resourceId}`;
    const existing = await this.properties.findOne({ where: { externalRef } });
    const propertyData = this.mapMewsResourceToProperty(
      resource, agencyId, enterprise, categoryMap, featureAssignments,
    );

    if (existing) {
      const priceChanged = Number(existing.price) !== propertyData.price;
      const statusChanged = existing.status !== propertyData.status;
      const nameChanged = existing.addressLine1 !== propertyData.addressLine1;

      if (!priceChanged && !statusChanged && !nameChanged) {
        this.logger.debug(`Resource ${resourceId} unchanged`);
        return;
      }

      const { geoPoint, ...rest } = propertyData;
      const updatePayload: any = { ...rest };
      if (geoPoint) {
        updatePayload.geoPoint = () =>
          `ST_SetSRID(ST_MakePoint(${geoPoint.coordinates[0]}, ${geoPoint.coordinates[1]}), 4326)`;
      }
      await this.properties.update(existing.id, updatePayload);
      this.logger.log(`Mews resource ${resourceId} updated via webhook`);
    } else {
      const property = this.properties.create(propertyData as any);
      await this.properties.save(property);
      this.logger.log(`Mews resource ${resourceId} created via webhook`);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // SCHEDULED SYNC (every 6 hours)
  // ═══════════════════════════════════════════════════════════

  @Cron(CronExpression.EVERY_6_HOURS)
  async handleScheduledSync() {
    const { clientToken, accessToken } = this.getCredentials();
    if (!clientToken || !accessToken) {
      this.logger.debug('Skipping Mews scheduled sync: no credentials configured');
      return;
    }

    try {
      this.logger.log('Running scheduled Mews sync');
      await this.syncListingsToLocal(clientToken, accessToken);
    } catch (err) {
      this.logger.error(`Scheduled Mews sync failed: ${(err as Error).message}`);
    }
  }
}
