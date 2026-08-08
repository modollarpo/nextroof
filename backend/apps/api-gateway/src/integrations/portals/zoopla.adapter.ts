import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class ZooplaAdapter extends BaseIntegrationAdapter {
  readonly id = 'zoopla';
  readonly name = 'Zoopla';
  readonly category = 'portal' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.zoopla.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    const response = await this.makeRequest<{
      access_token: string;
      expires_in: number;
    }>(`${this.BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        client_id: config.credentials.clientId,
        client_secret: config.credentials.clientSecret,
        scope: 'read write',
      }),
    });

    return {
      success: !!response.access_token,
      connectedAt: new Date(),
    };
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Zoopla for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      const res = await this.makeRequest<{ status: string }>(
        `${this.BASE_URL}/v1/health`,
        { headers: this.buildAuthHeaders(config) },
      );
      return res.status === 'ok';
    } catch {
      return false;
    }
  }

  async publishProperty(config: IntegrationConfig, property: PropertyMapping): Promise<{ success: boolean; externalId?: string; error?: string }> {
    try {
      const response = await this.makeRequest<{ listing_id: string }>(
        `${this.BASE_URL}/v2/listings`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: {
            listing_type: property.listingType === 'let' ? 'to_rent' : 'for_sale',
            property_type: property.propertyType,
            price: property.price,
            description: property.description,
            num_bedrooms: property.bedrooms,
            num_bathrooms: property.bathrooms,
            address: {
              line1: property.address.line1,
              town: property.address.city,
              postcode: property.address.postcode,
              country: 'uk',
            },
            images: property.images.map(img => ({
              url: img.url,
              caption: img.caption,
            })),
            features: property.features,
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
        `${this.BASE_URL}/v2/enquiries`,
        { headers: this.buildAuthHeaders(config) },
      );
      return (response.enquiries ?? []).map(e => ({
        externalId: e.id,
        portal: 'zoopla',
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
    this.logger.log(`Zoopla webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
