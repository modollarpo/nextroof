import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class PropertymarkAdapter extends BaseIntegrationAdapter {
  readonly id = 'propertymark';
  readonly name = 'Propertymark';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.propertymark.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ membership_id: string; status: string }>(
        `${this.BASE_URL}/v1/membership/verify`,
        {
          headers: { 'X-API-Key': config.credentials.apiKey },
        },
      );
      return {
        success: response.status === 'active',
        connectedAt: new Date(),
        metadata: { membershipId: response.membership_id },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Propertymark membership verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Propertymark for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return true;
    } catch {
      return false;
    }
  }

  async verifyMembership(config: IntegrationConfig, membershipNumber: string): Promise<{ valid: boolean; member?: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ valid: boolean; member: Record<string, any> }>(
        `${this.BASE_URL}/v1/members/${membershipNumber}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { valid: false };
    }
  }

  async checkCompliance(config: IntegrationConfig, agencyId: string): Promise<{ compliant: boolean; checks: any[] }> {
    try {
      const response = await this.makeRequest<{ compliant: boolean; checks: any[] }>(
        `${this.BASE_URL}/v1/compliance/check?agency_id=${agencyId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { compliant: false, checks: [] };
    }
  }
}
