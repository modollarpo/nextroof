import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class NRLAAdapter extends BaseIntegrationAdapter {
  readonly id = 'nrla';
  readonly name = 'National Residential Landlords Association';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.nrla.org.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const response = await this.makeRequest<{ membership_id: string; status: string }>(
        `${this.BASE_URL}/v1/membership/verify`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        success: response.status === 'active',
        connectedAt: new Date(),
        metadata: { membershipId: response.membership_id },
      };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'NRLA membership verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting NRLA for agency ${agencyId}`);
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

  async checkLandlordCompliance(config: IntegrationConfig, landlordId: string): Promise<{ compliant: boolean; checks: any[] }> {
    try {
      const response = await this.makeRequest<{ compliant: boolean; checks: any[] }>(
        `${this.BASE_URL}/v1/landlords/${landlordId}/compliance`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { compliant: false, checks: [] };
    }
  }

  async getLegislationUpdates(config: IntegrationConfig, regionCode: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ updates: any[] }>(
        `${this.BASE_URL}/v1/legislation?region=${regionCode}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.updates ?? [];
    } catch {
      return [];
    }
  }
}
