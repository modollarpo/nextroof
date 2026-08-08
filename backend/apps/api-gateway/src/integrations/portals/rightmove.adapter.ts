import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

@Injectable()
export class RightmoveAdapter extends BaseIntegrationAdapter {
  readonly id = 'rightmove';
  readonly name = 'Rightmove';
  readonly category = 'portal' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.rightmove.co.uk';
  private readonly FEED_URL = 'https://feed.rightmove.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    const response = await this.makeRequest<{
      access_token: string;
      expires_in: number;
      token_type: string;
    }>(`${this.BASE_URL}/oauth/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${config.credentials.clientId}:${config.credentials.clientSecret}`).toString('base64')}`,
      },
      body: JSON.stringify({
        grant_type: 'client_credentials',
        scope: 'property:read property:write leads:read',
      }),
    });

    const connected = !!response.access_token;
    return {
      success: connected,
      connectedAt: new Date(),
      metadata: {
        tokenType: response.token_type,
        expiresIn: response.expires_in,
      },
    };
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Rightmove for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      const result = await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/health`, {
        headers: this.buildAuthHeaders(config),
      });
      return result.status === 'ok';
    } catch {
      return false;
    }
  }

  async publishProperty(config: IntegrationConfig, property: PropertyMapping): Promise<{ success: boolean; externalId?: string; error?: string }> {
    try {
      const response = await this.makeRequest<{ id: string; status: string }>(
        `${this.BASE_URL}/v1/properties`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            'X-Rightmove-AgentId': config.credentials.agentId,
          },
          body: {
            reference: property.externalId,
            address: {
              line1: property.address.line1,
              line2: property.address.line2,
              town: property.address.city,
              postcode: property.address.postcode,
              country: property.address.country,
            },
            propertyType: property.propertyType,
            category: property.listingType,
            price: property.price,
            currency: property.currency,
            description: property.description,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            features: property.features,
            images: property.images,
            floorplan: property.floorPlanUrl,
            epc: property.epcRating,
            virtualTour: property.virtualTourUrl,
          },
        },
      );
      return { success: true, externalId: response.id };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  async fetchProperty(config: IntegrationConfig, externalId: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest<Record<string, any>>(
        `${this.BASE_URL}/v1/properties/${externalId}`,
        { headers: this.buildAuthHeaders(config) },
      );
    } catch {
      return null;
    }
  }

  async fetchLeads(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ leads: any[] }>(
        `${this.BASE_URL}/v1/leads?status=new&limit=100`,
        { headers: this.buildAuthHeaders(config) },
      );
      return (response.leads ?? []).map(lead => ({
        externalId: lead.id,
        portal: 'rightmove',
        firstName: lead.enquirer.firstName,
        lastName: lead.enquirer.lastName,
        email: lead.enquirer.email,
        phone: lead.enquirer.phone,
        message: lead.message,
        propertyRef: lead.propertyReference,
        budget: lead.enquirer.budget,
        currency: 'GBP',
        createdAt: new Date(lead.createdAt),
      }));
    } catch {
      return [];
    }
  }

  async fetchViewings(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ viewings: any[] }>(
        `${this.BASE_URL}/v1/viewings?status=scheduled`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.viewings ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Rightmove webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
