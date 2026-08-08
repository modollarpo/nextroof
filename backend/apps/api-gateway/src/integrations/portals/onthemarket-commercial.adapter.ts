import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class OnTheMarketCommercialAdapter extends BaseIntegrationAdapter {
  readonly id = 'onthemarket-commercial';
  readonly name = 'OnTheMarket Commercial';
  readonly category = 'portal' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.onthemarket.com/commercial';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ agent_id: string; verified: boolean }>(
        `${this.BASE_URL}/v1/agent/verify`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        success: response.verified,
        connectedAt: new Date(),
        metadata: { agentId: response.agent_id },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'OTM Commercial API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting OTM Commercial for agency ${agencyId}`);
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
      const response = await this.makeRequest<{ reference: string }>(
        `${this.BASE_URL}/v1/properties`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: {
            reference: property.externalId,
            type: property.propertyType,
            category: 'commercial',
            subcategory: property.listingType === 'let' ? 'to_let' : 'for_sale',
            price: property.price,
            description: property.description,
            address: {
              line1: property.address.line1,
              town: property.address.city,
              postcode: property.address.postcode,
            },
            sqm: property.sqm,
            images: property.images.map(img => ({ url: img.url, caption: img.caption })),
          },
        },
      );
      return { success: true, externalId: response.reference };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  async fetchLeads(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ leads: any[] }>(
        `${this.BASE_URL}/v1/leads`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return (response.leads ?? []).map(l => ({
        externalId: l.id,
        portal: 'onthemarket-commercial',
        firstName: l.first_name,
        lastName: l.last_name,
        email: l.email,
        phone: l.phone,
        message: l.message,
        propertyRef: l.property_reference,
        currency: 'GBP',
        createdAt: new Date(l.created_at),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    return { received: true, processed: true, event: (payload as any)?.event };
  }
}
