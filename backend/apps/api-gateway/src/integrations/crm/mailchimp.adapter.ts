import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class MailchimpAdapter extends BaseIntegrationAdapter {
  readonly id = 'mailchimp';
  readonly name = 'Mailchimp';
  readonly category = 'crm' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly TOKEN_URL = 'https://login.mailchimp.com/oauth2/token';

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
          }),
        },
      );

      return {
        success: !!response.access_token,
        connectedAt: new Date(),
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Mailchimp OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Mailchimp for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      const dc = config.credentials.dataCenter ?? 'us1';
      await this.makeRequest(`https://${dc}.api.mailchimp.com/3.0/ping`, {
        headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async addSubscriber(config: IntegrationConfig, listId: string, email: string, mergeFields?: Record<string, string>): Promise<{ success: boolean; subscriberId?: string }> {
    try {
      const dc = config.credentials.dataCenter ?? 'us1';
      const response = await this.makeRequest<{ id: string }>(
        `https://${dc}.api.mailchimp.com/3.0/lists/${listId}/members`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
          body: {
            email_address: email,
            status: 'subscribed',
            merge_fields: mergeFields ?? {},
          },
        },
      );
      return { success: true, subscriberId: response.id };
    } catch {
      return { success: false };
    }
  }

  async sendCampaign(config: IntegrationConfig, listId: string, subject: string, content: string): Promise<{ success: boolean; campaignId?: string }> {
    try {
      const dc = config.credentials.dataCenter ?? 'us1';
      const campaign = await this.makeRequest<{ id: string }>(
        `https://${dc}.api.mailchimp.com/3.0/campaigns`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
          body: {
            type: 'regular',
            recipients: { list_id: listId },
            settings: { subject_line: subject, from_name: config.credentials.fromName },
          },
        },
      );

      await this.makeRequest(
        `https://${dc}.api.mailchimp.com/3.0/campaigns/${campaign.id}/content`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${config.credentials.accessToken}` },
          body: { html: content },
        },
      );

      await this.makeRequest(
        `https://${dc}.api.mailchimp.com/3.0/campaigns/${campaign.id}/actions/send`,
        { method: 'POST', headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );

      return { success: true, campaignId: campaign.id };
    } catch {
      return { success: false };
    }
  }

  async getLists(config: IntegrationConfig): Promise<any[]> {
    try {
      const dc = config.credentials.dataCenter ?? 'us1';
      const response = await this.makeRequest<{ lists: any[] }>(
        `https://${dc}.api.mailchimp.com/3.0/lists`,
        { headers: { Authorization: `Bearer ${config.credentials.accessToken}` } },
      );
      return response.lists ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.type;
    this.logger.log(`Mailchimp webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
