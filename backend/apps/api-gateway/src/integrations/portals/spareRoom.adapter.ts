import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class SpareRoomAdapter extends BaseIntegrationAdapter {
  readonly id = 'spareRoom';
  readonly name = 'SpareRoom';
  readonly category = 'portal' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB', 'IE'];

  private readonly BASE_URL = 'https://api.spareroom.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'SpareRoom API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting SpareRoom for agency ${agencyId}`);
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
      const response = await this.makeRequest<{ listing_id: string }>(
        `${this.BASE_URL}/v1/listings`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: {
            reference: property.externalId,
            listing_type: 'room',
            title: `${property.bedrooms} bed room in ${property.address.city}`,
            description: property.description,
            rent: property.price,
            rent_frequency: 'pcm',
            available_from: new Date().toISOString(),
            room_features: property.features,
            images: property.images.map(img => img.url),
            address: {
              line1: property.address.line1,
              city: property.address.city,
              postcode: property.address.postcode,
            },
          },
        },
      );
      return { success: true, externalId: response.listing_id };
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
        portal: 'spareRoom',
        firstName: e.sender_name.split(' ')[0],
        lastName: e.sender_name.split(' ').slice(1).join(' '),
        email: e.sender_email,
        message: e.message,
        propertyRef: e.listing_id,
        currency: 'GBP',
        createdAt: new Date(e.created_at),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`SpareRoom webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
