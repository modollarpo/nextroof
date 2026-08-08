import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class GoogleBusinessAdapter extends BaseIntegrationAdapter {
  readonly id = 'google-business';
  readonly name = 'Google Business Profile';
  readonly category = 'crm' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://mybusinessbusinessinformation.googleapis.com';
  private readonly TOKEN_URL = 'https://oauth2.googleapis.com/token';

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
      return { success: false, connectedAt: new Date(), message: 'Google Business OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Google Business for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/accounts`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async getLocations(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ locations: any[] }>(
        `${this.BASE_URL}/v1/accounts/${config.credentials.accountId}/locations`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.locations ?? [];
    } catch {
      return [];
    }
  }

  async getReviews(config: IntegrationConfig, locationId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ reviews: any[] }>(
        `${this.BASE_URL}/v1/accounts/${config.credentials.accountId}/locations/${locationId}/reviews`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.reviews ?? [];
    } catch {
      return [];
    }
  }

  async respondToReview(config: IntegrationConfig, locationId: string, reviewId: string, responseText: string): Promise<{ success: boolean }> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/v1/accounts/${config.credentials.accountId}/locations/${locationId}/reviews/${reviewId}/updateReply`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { comment: responseText },
        },
      );
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  async updatePost(config: IntegrationConfig, locationId: string, postId: string, summary: string): Promise<{ success: boolean }> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/v1/accounts/${config.credentials.accountId}/locations/${locationId}/localPosts/${postId}`,
        {
          method: 'PATCH',
          headers: this.buildAuthHeaders(config),
          body: { summary },
        },
      );
      return { success: true };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.notificationType;
    this.logger.log(`Google Business webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
