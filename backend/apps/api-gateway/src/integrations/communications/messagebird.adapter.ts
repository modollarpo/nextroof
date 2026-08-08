import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class MessageBirdAdapter extends BaseIntegrationAdapter {
  readonly id = 'messagebird';
  readonly name = 'MessageBird';
  readonly category = 'communications' as const;
  readonly authType = 'bearer' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://rest.messagebird.com';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ id: string; balance: number }>(
        `${this.BASE_URL}/balance`,
        { headers: { Authorization: `AccessKey ${config.credentials.apiKey}` } },
      );
      return {
        success: !!response.id,
        connectedAt: new Date(),
        metadata: { balance: response.balance },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'MessageBird API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting MessageBird for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/balance`, {
        headers: { Authorization: `AccessKey ${config.credentials.apiKey}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async sendSMS(config: IntegrationConfig, to: string, body: string, from?: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `AccessKey ${config.credentials.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: {
            originator: from ?? config.credentials.fromNumber,
            recipients: [to],
            body,
          },
        },
      );
      return { success: true, messageId: response.id };
    } catch {
      return { success: false };
    }
  }

  async getMessages(config: IntegrationConfig, limit: number = 50): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/messages?limit=${limit}`,
        { headers: { Authorization: `AccessKey ${config.credentials.apiKey}` } },
      );
      return response.items ?? [];
    } catch {
      return [];
    }
  }

  async sendWhatsApp(config: IntegrationConfig, to: string, body: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/whatsapp/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `AccessKey ${config.credentials.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: {
            to,
            from: config.credentials.whatsappNumber,
            body,
          },
        },
      );
      return { success: true, messageId: response.id };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.status;
    this.logger.log(`MessageBird webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
