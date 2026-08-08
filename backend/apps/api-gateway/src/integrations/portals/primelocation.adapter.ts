import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class PrimeLocationAdapter extends BaseIntegrationAdapter {
  readonly id = 'primelocation';
  readonly name = 'PrimeLocation';
  readonly category = 'portal' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.primelocation.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'PrimeLocation API key verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting PrimeLocation for agency ${agencyId}`);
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
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/v1/properties`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: {
            reference: property.externalId,
            type: property.propertyType,
            category: property.listingType === 'let' ? 'to_rent' : 'for_sale',
            price: property.price,
            description: property.description,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            address: {
              line1: property.address.line1,
              town: property.address.city,
              postcode: property.address.postcode,
            },
            images: property.images.map(img => ({ url: img.url, caption: img.caption })),
            features: property.features,
          },
        },
      );
      return { success: true, externalId: response.id };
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
        portal: 'primelocation',
        firstName: e.first_name,
        lastName: e.last_name,
        email: e.email,
        phone: e.phone,
        message: e.message,
        propertyRef: e.listing_id,
        budget: e.budget,
        currency: 'GBP',
        createdAt: new Date(e.created_at),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`PrimeLocation webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
