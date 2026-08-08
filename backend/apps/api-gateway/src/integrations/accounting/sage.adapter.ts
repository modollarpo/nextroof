import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class SageAdapter extends BaseIntegrationAdapter {
  readonly id = 'sage';
  readonly name = 'Sage';
  readonly category = 'accounting' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB', 'US'];

  private readonly BASE_URL = 'https://api.sage.com';
  private readonly TOKEN_URL = 'https://oauth.accounting.sage.com/token';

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
      return { success: false, connectedAt: new Date(), message: 'Sage OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Sage for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/accounts/ledgers`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async getLedgers(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ ledgers: any[] }>(
        `${this.BASE_URL}/accounts/ledgers`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.ledgers ?? [];
    } catch {
      return [];
    }
  }

  async createContact(config: IntegrationConfig, contact: Record<string, any>): Promise<{ success: boolean; contactId?: string }> {
    try {
      const response = await this.makeRequest<{ contact: any }>(
        `${this.BASE_URL}/accounts/contacts`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: contact,
        },
      );
      return { success: true, contactId: response.contact?.contact_id };
    } catch {
      return { success: false };
    }
  }

  async getInvoices(config: IntegrationConfig, ledgerId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ sales_invoices: any[] }>(
        `${this.BASE_URL}/accounts/sales_invoices?ledger_id=${ledgerId}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.sales_invoices ?? [];
    } catch {
      return [];
    }
  }

  async createInvoice(config: IntegrationConfig, ledgerId: string, invoice: Record<string, any>): Promise<{ success: boolean; invoiceId?: string }> {
    try {
      const response = await this.makeRequest<{ sales_invoice: any }>(
        `${this.BASE_URL}/accounts/sales_invoices`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: { ...invoice, ledger_id: ledgerId },
        },
      );
      return { success: true, invoiceId: response.sales_invoice?.sales_invoice_id };
    } catch {
      return { success: false };
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Sage webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
