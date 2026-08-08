import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class HubSpotAdapter extends BaseIntegrationAdapter {
  readonly id = 'hubspot';
  readonly name = 'HubSpot';
  readonly category = 'crm' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://api.hubapi.com';
  private readonly TOKEN_URL = 'https://api.hubapi.com/oauth/v1/token';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number }>(
        this.TOKEN_URL,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: JSON.stringify({
            grant_type: 'authorization_code',
            code: config.credentials.authCode,
            client_id: config.credentials.clientId,
            client_secret: config.credentials.clientSecret,
            redirect_uri: config.credentials.redirectUri,
          }),
        },
      );

      return {
        success: !!response.access_token,
        connectedAt: new Date(),
        metadata: { expiresIn: response.expires_in },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'HubSpot OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting HubSpot for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/crm/v3/objects/contacts?limit=1`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async createContact(config: IntegrationConfig, contact: Record<string, any>): Promise<{ success: boolean; contactId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/crm/v3/objects/contacts`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { properties: contact },
        },
      );
      return { success: true, contactId: response.id };
    } catch {
      return { success: false };
    }
  }

  async createDeal(config: IntegrationConfig, deal: Record<string, any>): Promise<{ success: boolean; dealId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/crm/v3/objects/deals`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { properties: deal },
        },
      );
      return { success: true, dealId: response.id };
    } catch {
      return { success: false };
    }
  }

  async getContacts(config: IntegrationConfig, limit: number = 100): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ results: any[] }>(
        `${this.BASE_URL}/crm/v3/objects/contacts?limit=${limit}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.results ?? [];
    } catch {
      return [];
    }
  }

  async createTicket(config: IntegrationConfig, ticket: Record<string, any>): Promise<{ success: boolean; ticketId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/crm/v3/objects/tickets`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { properties: ticket },
        },
      );
      return { success: true, ticketId: response.id };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.subscriptionType;
    this.logger.log(`HubSpot webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
