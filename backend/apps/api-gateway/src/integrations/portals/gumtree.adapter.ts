import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class GumtreeAdapter extends BaseIntegrationAdapter {
  readonly id = 'gumtree';
  readonly name = 'Gumtree';
  readonly category = 'portal' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.gumtree.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ account_id: string }>(`${this.BASE_URL}/v1/account/verify`, {
        headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Gumtree API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Gumtree for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/ping`, {
        headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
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
          headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
          body: {
            title: `${property.bedrooms} bed ${property.propertyType} in ${property.address.city}`,
            description: property.description,
            price: property.price,
            category: 'property-to-rent',
            location: property.address.city,
            postcode: property.address.postcode,
            attributes: {
              bedrooms: property.bedrooms,
              bathrooms: property.bathrooms,
              type: property.propertyType,
            },
            images: property.images.map(img => img.url),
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
      const response = await this.makeRequest<{ messages: any[] }>(
        `${this.BASE_URL}/v1/messages?type=received`,
        { headers: { Authorization: `Bearer ${config.credentials.apiKey}` } },
      );
      return (response.messages ?? []).map(m => ({
        externalId: m.id,
        portal: 'gumtree',
        firstName: m.sender_name.split(' ')[0],
        lastName: m.sender_name.split(' ').slice(1).join(' '),
        email: m.sender_email,
        phone: m.sender_phone,
        message: m.body,
        propertyRef: m.listing_id,
        currency: 'GBP',
        createdAt: new Date(m.created_at),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Gumtree webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
