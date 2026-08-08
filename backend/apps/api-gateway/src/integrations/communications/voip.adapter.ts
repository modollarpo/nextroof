import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class VoIPAdapter extends BaseIntegrationAdapter {
  readonly id = 'voip';
  readonly name = 'Generic VoIP';
  readonly category = 'communications' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['*'];

  private readonly BASE_URL: string;

  constructor() {
    super();
    this.BASE_URL = '';
  }

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    const baseUrl = config.credentials.baseUrl ?? config.settings?.baseUrl;
    if (!baseUrl) {
      return { success: false, connectedAt: new Date(), message: 'VoIP base URL not configured' };
    }

    try {
      const response = await this.makeRequest<{ status: string }>(
        `${baseUrl}/api/health`,
        {
          headers: {
            'X-API-Key': config.credentials.apiKey,
            Authorization: `Bearer ${config.credentials.apiKey}`,
          },
        },
      );
      return {
        success: response.status === 'ok',
        connectedAt: new Date(),
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'VoIP connection failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting VoIP for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      const baseUrl = config.credentials.baseUrl ?? config.settings?.baseUrl;
      await this.makeRequest(`${baseUrl}/api/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return true;
    } catch {
      return false;
    }
  }

  async makeCall(config: IntegrationConfig, to: string, from?: string): Promise<{ success: boolean; callId?: string }> {
    try {
      const baseUrl = config.credentials.baseUrl ?? config.settings?.baseUrl;
      const response = await this.makeRequest<{ call_id: string }>(
        `${baseUrl}/api/calls`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: {
            to,
            from: from ?? config.credentials.defaultCallerId,
          },
        },
      );
      return { success: true, callId: response.call_id };
    } catch {
      return { success: false };
    }
  }

  async getCallHistory(config: IntegrationConfig, limit: number = 50): Promise<any[]> {
    try {
      const baseUrl = config.credentials.baseUrl ?? config.settings?.baseUrl;
      const response = await this.makeRequest<{ calls: any[] }>(
        `${baseUrl}/api/calls?limit=${limit}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.calls ?? [];
    } catch {
      return [];
    }
  }

  async getVoicemails(config: IntegrationConfig): Promise<any[]> {
    try {
      const baseUrl = config.credentials.baseUrl ?? config.settings?.baseUrl;
      const response = await this.makeRequest<{ voicemails: any[] }>(
        `${baseUrl}/api/voicemails`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.voicemails ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`VoIP webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
