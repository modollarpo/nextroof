import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class TrustpilotAdapter extends BaseIntegrationAdapter {
  readonly id = 'trustpilot';
  readonly name = 'Trustpilot';
  readonly category = 'crm' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://api.trustpilot.com/v1';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/business-units/${config.credentials.businessUnitId}`, {
        headers: { Authorization: `Basic ${config.credentials.apiKey}` },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Trustpilot API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Trustpilot for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/business-units/${config.credentials.businessUnitId}`, {
        headers: { Authorization: `Basic ${config.credentials.apiKey}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async getReviews(config: IntegrationConfig, page: number = 1, limit: number = 50): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ reviews: any[] }>(
        `${this.BASE_URL}/business-units/${config.credentials.businessUnitId}/reviews?page=${page}&limit=${limit}`,
        { headers: { Authorization: `Basic ${config.credentials.apiKey}` } },
      );
      return response.reviews ?? [];
    } catch {
      return [];
    }
  }

  async respondToReview(config: IntegrationConfig, reviewId: string, message: string): Promise<{ success: boolean }> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/reviews/${reviewId}/response`,
        {
          method: 'POST',
          headers: { Authorization: `Basic ${config.credentials.apiKey}` },
          body: { message },
        },
      );
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  async getStatistics(config: IntegrationConfig): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/business-units/${config.credentials.businessUnitId}/statistics`,
        { headers: { Authorization: `Basic ${config.credentials.apiKey}` } },
      );
    } catch {
      return null;
    }
  }

  async sendInvitation(config: IntegrationConfig, email: string, name: string, referenceId?: string): Promise<{ success: boolean }> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/business-units/${config.credentials.businessUnitId}/invitations`,
        {
          method: 'POST',
          headers: { Authorization: `Basic ${config.credentials.apiKey}` },
          body: {
            items: [{
              email,
              name,
              referenceId: referenceId ?? `nr-${Date.now()}`,
            }],
          },
        },
      );
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Trustpilot webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
