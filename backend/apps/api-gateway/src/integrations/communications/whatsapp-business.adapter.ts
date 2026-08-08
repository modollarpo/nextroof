import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class WhatsAppBusinessAdapter extends BaseIntegrationAdapter {
  readonly id = 'whatsapp-business';
  readonly name = 'WhatsApp Business';
  readonly category = 'communications' as const;
  readonly authType = 'bearer' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://graph.facebook.com/v18.0';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ id: string; verified_name: string }>(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}`,
        {
          headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
        },
      );
      return {
        success: !!response.id,
        connectedAt: new Date(),
        metadata: { phoneNumberId: response.id, verifiedName: response.verified_name },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'WhatsApp Business API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting WhatsApp Business for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}`,
        { headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );
      return true;
    } catch {
      return false;
    }
  }

  async sendMessage(config: IntegrationConfig, to: string, body: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ messages: any[] }>(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.credentials.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: {
            messaging_product: 'whatsapp',
            to,
            type: 'text',
            text: { body },
          },
        },
      );
      return { success: true, messageId: response.messages?.[0]?.id };
    } catch {
      return { success: false };
    }
  }

  async sendTemplate(config: IntegrationConfig, to: string, templateName: string, languageCode: string = 'en'): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ messages: any[] }>(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.credentials.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: {
            messaging_product: 'whatsapp',
            to,
            type: 'template',
            template: {
              name: templateName,
              language: { code: languageCode },
            },
          },
        },
      );
      return { success: true, messageId: response.messages?.[0]?.id };
    } catch {
      return { success: false };
    }
  }

  async sendMedia(config: IntegrationConfig, to: string, mediaUrl: string, mediaType: string = 'image'): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ messages: any[] }>(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.credentials.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: {
            messaging_product: 'whatsapp',
            to,
            type: mediaType,
            [mediaType]: { link: mediaUrl },
          },
        },
      );
      return { success: true, messageId: response.messages?.[0]?.id };
    } catch {
      return { success: false };
    }
  }

  async getMessages(config: IntegrationConfig, limit: number = 50): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ data: any[] }>(
        `${this.BASE_URL}/${config.credentials.phoneNumberId}/messages?limit=${limit}`,
        { headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );
      return response.data ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const entry = (payload as any)?.entry?.[0];
    const change = entry?.changes?.[0];
    const event = change?.field;
    this.logger.log(`WhatsApp Business webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
