import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class TwilioAdapter extends BaseIntegrationAdapter {
  readonly id = 'twilio';
  readonly name = 'Twilio';
  readonly category = 'communications' as const;
  readonly authType = 'basic' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://api.twilio.com/2010-04-01';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ sid: string; friendly_name: string }>(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}.json`,
        {
          headers: this.buildAuthHeaders(config),
        },
      );
      return {
        success: !!response.sid,
        connectedAt: new Date(),
        metadata: { accountSid: response.sid, friendlyName: response.friendly_name },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Twilio authentication failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Twilio for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}.json`,
        { headers: this.buildAuthHeaders(config) },
      );
      return true;
    } catch {
      return false;
    }
  }

  async sendSMS(config: IntegrationConfig, to: string, body: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ sid: string }>(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: JSON.stringify({
            To: to,
            From: config.credentials.fromNumber,
            Body: body,
          }),
        },
      );
      return { success: true, messageId: response.sid };
    } catch {
      return { success: false };
    }
  }

  async sendWhatsApp(config: IntegrationConfig, to: string, body: string): Promise<{ success: boolean; messageId?: string }> {
    try {
      const response = await this.makeRequest<{ sid: string }>(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: JSON.stringify({
            To: `whatsapp:${to}`,
            From: `whatsapp:${config.credentials.whatsappNumber}`,
            Body: body,
          }),
        },
      );
      return { success: true, messageId: response.sid };
    } catch {
      return { success: false };
    }
  }

  async getMessages(config: IntegrationConfig, limit: number = 50): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ messages: any[] }>(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}/Messages.json?PageSize=${limit}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.messages ?? [];
    } catch {
      return [];
    }
  }

  async createVoiceCall(config: IntegrationConfig, to: string, url: string): Promise<{ success: boolean; callSid?: string }> {
    try {
      const response = await this.makeRequest<{ sid: string }>(
        `${this.BASE_URL}/Accounts/${config.credentials.accountSid}/Calls.json`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: JSON.stringify({
            To: to,
            From: config.credentials.fromNumber,
            Url: url,
          }),
        },
      );
      return { success: true, callSid: response.sid };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.MessageStatus ?? (payload as any)?.CallStatus;
    this.logger.log(`Twilio webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
