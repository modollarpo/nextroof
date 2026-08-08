import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class ZooplaValuationAdapter extends BaseIntegrationAdapter {
  readonly id = 'zoopla-valuation';
  readonly name = 'Zoopla Property Valuation';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.zoopla.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Zoopla Valuation API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Zoopla Valuation for agency ${agencyId}`);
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

  async estimateValue(config: IntegrationConfig, postcode: string, bedrooms?: number, propertyType?: string): Promise<{ estimate: number; range: { min: number; max: number }; confidence: number }> {
    try {
      const params = new URLSearchParams({ postcode });
      if (bedrooms) params.set('bedrooms', bedrooms.toString());
      if (propertyType) params.set('property_type', propertyType);

      const response = await this.makeRequest<{ estimate: number; range: { min: number; max: number }; confidence: number }>(
        `${this.BASE_URL}/v1/valuation/estimate?${params.toString()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { estimate: 0, range: { min: 0, max: 0 }, confidence: 0 };
    }
  }

  async getComparableProperties(config: IntegrationConfig, postcode: string, limit: number = 10): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ properties: any[] }>(
        `${this.BASE_URL}/v1/valuation/comparables?postcode=${postcode}&limit=${limit}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.properties ?? [];
    } catch {
      return [];
    }
  }

  async getAreaStatistics(config: IntegrationConfig, postcode: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/v1/area-stats?postcode=${postcode}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
    } catch {
      return null;
    }
  }
}
