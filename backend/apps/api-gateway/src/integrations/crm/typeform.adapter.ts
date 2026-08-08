import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class TypeformAdapter extends BaseIntegrationAdapter {
  readonly id = 'typeform';
  readonly name = 'Typeform';
  readonly category = 'crm' as const;
  readonly authType = 'bearer' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://api.typeform.com';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Typeform API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Typeform for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/me`, {
        headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async getForms(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/forms?page_size=100`,
        { headers: { Authorization: `Bearer ${config.credentials.apiKey}` } },
      );
      return response.items ?? [];
    } catch {
      return [];
    }
  }

  async getResponses(config: IntegrationConfig, formId: string, since?: string): Promise<any[]> {
    try {
      const params = since ? `?since=${since}` : '';
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/forms/${formId}/responses${params}`,
        { headers: { Authorization: `Bearer ${config.credentials.apiKey}` } },
      );
      return response.items ?? [];
    } catch {
      return [];
    }
  }

  async getForm(config: IntegrationConfig, formId: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/forms/${formId}`,
        { headers: { Authorization: `Bearer ${config.credentials.apiKey}` } },
      );
    } catch {
      return null;
    }
  }

  async createWebhook(config: IntegrationConfig, formId: string, url: string, tag?: string): Promise<{ success: boolean; webhookId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/forms/${formId}/webhooks${tag ? `?tag=${tag}` : ''}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${config.credentials.apiKey}` },
          body: { url, enabled: true },
        },
      );
      return { success: true, webhookId: response.id };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event_type;
    this.logger.log(`Typeform webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
