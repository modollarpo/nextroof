import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class RingCentralAdapter extends BaseIntegrationAdapter {
  readonly id = 'ringcentral';
  readonly name = 'RingCentral';
  readonly category = 'communications' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://platform.ringcentral.com';
  private readonly TOKEN_URL = 'https://platform.ringcentral.com/oauth/token';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number }>(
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
        metadata: { expiresIn: response.expires_in },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'RingCentral OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting RingCentral for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/restapi/v1.0/account/~/extension/~`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async sendSMS(config: IntegrationConfig, to: string, body: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/restapi/v1.0/account/~/extension/~/sms`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: {
            from: { phoneNumber: config.credentials.fromNumber },
            to: [{ phoneNumber: to }],
            text: body,
          },
        },
      );
      return { success: true, messageId: response.id };
    } catch {
      return { success: false };
    }
  }

  async getCallLog(config: IntegrationConfig, dateFrom?: string): Promise<any[]> {
    try {
      const params = dateFrom ? `?dateFrom=${dateFrom}` : '';
      const response = await this.makeRequest<{ records: any[] }>(
        `${this.BASE_URL}/restapi/v1.0/account/~/call-log${params}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.records ?? [];
    } catch {
      return [];
    }
  }

  async createRingOut(config: IntegrationConfig, to: string, from?: string): Promise<{ success: boolean; callId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/restapi/v1.0/account/~/extension/~/ringout`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: {
            from: { phoneNumber: from ?? config.credentials.fromNumber },
            to: { phoneNumber: to },
          },
        },
      );
      return { success: true, callId: response.id };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`RingCentral webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
