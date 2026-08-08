import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class RightmoveCommercialAdapter extends BaseIntegrationAdapter {
  readonly id = 'rightmove-commercial';
  readonly name = 'Rightmove Commercial';
  readonly category = 'portal' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.rightmove.co.uk/commercial';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number }>(
        `${this.BASE_URL}/oauth/token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(`${config.credentials.clientId}:${config.credentials.clientSecret}`).toString('base64')}`,
          },
          body: JSON.stringify({
            grant_type: 'client_credentials',
            scope: 'commercial:read commercial:write',
          }),
        },
      );
      return {
        success: !!response.access_token,
        connectedAt: new Date(),
        metadata: { expiresIn: response.expires_in },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Rightmove Commercial OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Rightmove Commercial for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: this.buildAuthHeaders(config),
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
          headers: {
            ...this.buildAuthHeaders(config),
            'X-Rightmove-AgentId': config.credentials.agentId,
          },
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
      return { success: true, externalId: response.id };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  async fetchLeads(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ leads: any[] }>(
        `${this.BASE_URL}/v1/leads`,
        { headers: this.buildAuthHeaders(config) },
      );
      return (response.leads ?? []).map(l => ({
        externalId: l.id,
        portal: 'rightmove-commercial',
        firstName: l.enquirer.firstName,
        lastName: l.enquirer.lastName,
        email: l.enquirer.email,
        phone: l.enquirer.phone,
        message: l.message,
        propertyRef: l.propertyReference,
        currency: 'GBP',
        createdAt: new Date(l.createdAt),
      }));
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    return { received: true, processed: true, event: (payload as any)?.event };
  }
}
