import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class ReceiptBankAdapter extends BaseIntegrationAdapter {
  readonly id = 'receipt-bank';
  readonly name = 'Receipt Bank (Dext)';
  readonly category = 'accounting' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['GB', 'US', 'AU', 'NZ'];

  private readonly BASE_URL = 'https://api.dext.com';
  private readonly TOKEN_URL = 'https://oauth.dext.com/token';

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
      return { success: false, connectedAt: new Date(), message: 'Dext OAuth failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Dext for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/user`, {
        headers: this.buildAuthHeaders(config),
      });
      return true;
    } catch {
      return false;
    }
  }

  async submitReceipt(config: IntegrationConfig, receiptData: Record<string, any>): Promise<{ success: boolean; itemId?: string }> {
    try {
      const response = await this.makeRequest<{ id: string }>(
        `${this.BASE_URL}/v1/items`,
        {
          method: 'POST',
          headers: this.buildAuthHeaders(config),
          body: receiptData,
        },
      );
      return { success: true, itemId: response.id };
    } catch {
      return { success: false };
    }
  }

  async getItems(config: IntegrationConfig, status: string = 'processed'): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/v1/items?status=${status}`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.items ?? [];
    } catch {
      return [];
    }
  }

  async getSuppliers(config: IntegrationConfig): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ suppliers: any[] }>(
        `${this.BASE_URL}/v1/suppliers`,
        { headers: this.buildAuthHeaders(config) },
      );
      return response.suppliers ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const event = (payload as any)?.event;
    this.logger.log(`Dext webhook: ${event}`);
    return { received: true, processed: true, event };
  }
}
