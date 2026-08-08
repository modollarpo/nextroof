import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class FreeAgentAdapter extends BaseIntegrationAdapter {
  readonly id = 'freeagent';
  readonly name = 'FreeAgent';
  readonly category = 'accounting' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.freeagent.com';
  private readonly TOKEN_URL = 'https://api.freeagent.com/v2/token_endpoint';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number }>(
        this.TOKEN_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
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
      return { success: false, connectedAt: new Date(), message: 'FreeAgent OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting FreeAgent for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v2/whoami`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async getContacts(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ contacts: any[] }>(
        `${this.BASE_URL}/v2/contacts`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.contacts ?? [];
    } catch {
      return [];
    }
  }

  async createInvoice(config: IntegrationConfig, invoice: Record<string, any>): Promise<{ success: boolean; invoiceId?: string }> {
    try {
      const response = await this.makeRequest<{ invoice: any }>(
        `${this.BASE_URL}/v2/invoices`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { invoice },
        },
      );
      return { success: true, invoiceId: response.invoice?.url?.split('/').pop() };
    } catch {
      return { success: false };
    }
  }

  async getBankTransactions(config: IntegrationConfig, accountId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ bank_transactions: any[] }>(
        `${this.BASE_URL}/v2/bank_accounts/${accountId}/bank_transactions`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.bank_transactions ?? [];
    } catch {
      return [];
    }
  }

  async getProjects(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ projects: any[] }>(
        `${this.BASE_URL}/v2/projects`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.projects ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`FreeAgent webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
