import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class XeroAdapter extends BaseIntegrationAdapter {
  readonly id = 'xero';
  readonly name = 'Xero';
  readonly category = 'accounting' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB', 'AU', 'NZ', 'US'];

  private readonly BASE_URL = 'https://api.xero.com';
  private readonly AUTH_URL = 'https://login.xero.com';
  private readonly TOKEN_URL = 'https://identity.xero.com/connect/token';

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
      return { success: false, connectedAt: new Date(), message: 'Xero OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Xero for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/connections`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async getTenants(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<any[]>(`${this.BASE_URL}/connections`, {
        headers: this.buildAuthHeaders(config),
      });
      return response;
    } catch {
      return [];
    }
  }

  async createInvoice(config: IntegrationConfig, tenantId: string, invoice: Record<string, any>): Promise<{ success: boolean; invoiceId?: string }> {
    try {
      const response = await this.makeRequest<{ invoices: any[] }>(
        `${this.BASE_URL}/api.xro/2.0/Invoices`,
        {
          method: 'POST',
          headers: {
            ...this.buildAuthHeaders(config),
            'Xero-Tenant-Id': tenantId,
          },
          body: { invoices: [invoice] },
        },
      );
      return { success: true, invoiceId: response.invoices?.[0]?.InvoiceID };
    } catch {
      return { success: false };
    }
  }

  async getContacts(config: IntegrationConfig, tenantId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ Contacts: any[] }>(
        `${this.BASE_URL}/api.xro/2.0/Contacts`,
        {
          headers: {
            ...this.buildAuthHeaders(config),
            'Xero-Tenant-Id': tenantId,
          },
        },
      );
      return response.Contacts ?? [];
    } catch {
      return [];
    }
  }

  async getBankTransactions(config: IntegrationConfig, tenantId: string, since?: Date): Promise<any[]> {
    try {
      const params = since ? `?where=Date>=DateTime(${since.toISOString()})` : '';
      const response = await this.makeRequest<{ BankTransactions: any[] }>(
        `${this.BASE_URL}/api.xro/2.0/BankTransactions${params}`,
        {
          headers: {
            ...this.buildAuthHeaders(config),
            'Xero-Tenant-Id': tenantId,
          },
        },
      );
      return response.BankTransactions ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.events?.[0]?.eventType;
    this.logger.log(`Xero webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
