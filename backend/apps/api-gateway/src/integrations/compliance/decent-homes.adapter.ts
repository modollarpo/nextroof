import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class DecentHomesAdapter extends BaseIntegrationAdapter {
  readonly id = 'decent-homes';
  readonly name = 'Decent Homes Standard';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.decenthomes.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Decent Homes Standard API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Decent Homes for agency ${agencyId}`);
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

  async assessProperty(config: IntegrationConfig, propertyId: string, propertyData: Record<string, any>): Promise<{ meetsStandard: boolean; assessment: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ meets_standard: boolean; assessment: Record<string, any> }>(
        `${this.BASE_URL}/v1/assess`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: { property_id: propertyId, ...propertyData },
        },
      );
      return { meetsStandard: response.meets_standard, assessment: response.assessment };
    } catch {
      return { meetsStandard: false, assessment: {} };
    }
  }

  async getHazards(config: IntegrationConfig, propertyId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ hazards: any[] }>(
        `${this.BASE_URL}/v1/hazards?property_id=${propertyId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.hazards ?? [];
    } catch {
      return [];
    }
  }
}
