import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class OpenRentAdapter extends BaseIntegrationAdapter {
  readonly id = 'openrent';
  readonly name = 'OpenRent';
  readonly category = 'portal' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.openrent.com';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ landlord_id: string; verified: boolean }>(
        `${this.BASE_URL}/v1/landlord/verify`,
        {
          headers: { 'X-API-Key': config.credentials.apiKey },
        },
      );
      return {
        success: response.verified,
        connectedAt: new Date(),
        metadata: { landlordId: response.landlord_id },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'OpenRent API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting OpenRent for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return true;
    } catch {
      return false;
    }
  }

  async publishProperty(config: IntegrationConfig, property: PropertyMapping): Promise<{ success: boolean; externalId?: string; error?: string }> {
    try {
      const response = await this.makeRequest<{ property_id: string }>(
        `${this.BASE_URL}/v1/properties`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: {
            reference: property.externalId,
            rent: property.price,
            rent_frequency: 'pcm',
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            property_type: property.propertyType,
            address: {
              line1: property.address.line1,
              city: property.address.city,
              postcode: property.address.postcode,
            },
            description: property.description,
            images: property.images.map(img => img.url),
            available_from: new Date().toISOString(),
          },
        },
      );
      return { success: true, externalId: response.property_id };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  async fetchLeads(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ enquiries: any[] }>(
        `${this.BASE_URL}/v1/enquiries`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return (response.enquiries ?? []).map(e => ({
        externalId: e.id,
        portal: 'openrent',
        firstName: e.name.split(' ')[0],
        lastName: e.name.split(' ').slice(1).join(' '),
        email: e.email,
        phone: e.phone,
        message: e.message,
        propertyRef: e.property_id,
        currency: 'GBP',
        createdAt: new Date(e.created_at),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`OpenRent webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
