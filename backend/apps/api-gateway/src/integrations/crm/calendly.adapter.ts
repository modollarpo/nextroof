import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class CalendlyAdapter extends BaseIntegrationAdapter {
  readonly id = 'calendly';
  readonly name = 'Calendly';
  readonly category = 'crm' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://api.calendly.com';
  private readonly TOKEN_URL = 'https://auth.calendly.com/oauth/token';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number; owner: string }>(
        this.TOKEN_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${Buffer.from(`${config.credentials.clientId}:${config.credentials.clientSecret}`).toString('base64')}`,
          },
          body: JSON.stringify({
            grant_type: 'authorization_code',
            code: config.credentials.authCode,
            redirect_uri: config.credentials.redirectUri,
          }),
        },
      );

      return {
        success: !!response.access_token,
        connectedAt: new Date(),
        metadata: { owner: response.owner },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Calendly OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Calendly for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/users/me`, {
        headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async getEvents(config: IntegrationConfig, startTime?: string, endTime?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (startTime) params.set('start_time', startTime);
      if (endTime) params.set('end_time', endTime);

      const response = await this.makeRequest<{ collection: any[] }>(
        `${this.BASE_URL}/scheduled_events?${params.toString()}`,
        { headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );
      return response.collection ?? [];
    } catch {
      return [];
    }
  }

  async getEventInvitees(config: IntegrationConfig, eventUri: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ collection: any[] }>(
        `${eventUri}/invitees`,
        { headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );
      return response.collection ?? [];
    } catch {
      return [];
    }
  }

  async createWebhook(config: IntegrationConfig, url: string, events: string[]): Promise<{ success: boolean; webhookId?: string }> {
    try {
      const response = await this.makeRequest<{ uri: string }>(
        `${this.BASE_URL}/webhook_subscriptions`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
          body: {
            url,
            events,
            organization: config.credentials.organizationUri,
            user: config.credentials.userUri,
          },
        },
      );
      return { success: true, webhookId: response.uri };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Calendly webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
