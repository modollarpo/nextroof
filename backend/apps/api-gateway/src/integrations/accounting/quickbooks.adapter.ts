import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class QuickBooksAdapter extends BaseIntegrationAdapter {
  readonly id = 'quickbooks';
  readonly name = 'QuickBooks';
  readonly category = 'accounting' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['US', 'GB', 'CA', 'AU'];

  private readonly BASE_URL = 'https://quickbooks.api.intuit.com';
  private readonly TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ access_token: string; expires_in: number; refresh_token: string }>(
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
      return { success: false, connectedAt: new Date(), message: 'QuickBooks OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting QuickBooks for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v3/company/${config.credentials.companyId}/companyinfo/${config.credentials.companyId}`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async getCompanyInfo(config: IntegrationConfig): Promise<Record<string, any> | null> {
    try {
      const response = await this.makeRequest<{ CompanyInfo: any }>(
        `${this.BASE_URL}/v3/company/${config.credentials.companyId}/companyinfo/${config.credentials.companyId}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.CompanyInfo;
    } catch {
      return null;
    }
  }

  async createInvoice(config: IntegrationConfig, invoice: Record<string, any>): Promise<{ success: boolean; invoiceId?: string }> {
    try {
      const response = await this.makeRequest<{ Invoice: any }>(
        `${this.BASE_URL}/v3/company/${config.credentials.companyId}/invoice`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            Accept: 'application/json',
          },
          body: invoice,
        },
      );
      return { success: true, invoiceId: response.Invoice?.Id };
    } catch {
      return { success: false };
    }
  }

  async getCustomers(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ QueryResponse: { Customer: any[] } }>(
        `${this.BASE_URL}/v3/company/${config.credentials.companyId}/query?query=SELECT * FROM Customer`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.QueryResponse?.Customer ?? [];
    } catch {
      return [];
    }
  }

  async getAccounts(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ QueryResponse: { Account: any[] } }>(
        `${this.BASE_URL}/v3/company/${config.credentials.companyId}/query?query=SELECT * FROM Account`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.QueryResponse?.Account ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.eventOperation;
    this.logger.log(`QuickBooks webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
