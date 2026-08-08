import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class RightmoveHPIAdapter extends BaseIntegrationAdapter {
  readonly id = 'rightmove-house-price-index';
  readonly name = 'Rightmove House Price Index';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.rightmove.co.uk/hpi';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Rightmove HPI API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Rightmove HPI for agency ${agencyId}`);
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

  async getRegionalIndex(config: IntegrationConfig, region: string): Promise<{ index: number; change: number; averagePrice: number; period: string }> {
    try {
      const response = await this.makeRequest<{ index: number; change: number; average_price: number; period: string }>(
        `${this.BASE_URL}/v1/regional?region=${region}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return { index: response.index, change: response.change, averagePrice: response.average_price, period: response.period };
    } catch {
      return { index: 0, change: 0, averagePrice: 0, period: '' };
    }
  }

  async getHistoricalData(config: IntegrationConfig, postcode: string, years: number = 5): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ data: any[] }>(
        `${this.BASE_URL}/v1/historical?postcode=${postcode}&years=${years}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.data ?? [];
    } catch {
      return [];
    }
  }

  async getForecast(config: IntegrationConfig, region: string): Promise<{ forecast: any[] }> {
    try {
      const response = await this.makeRequest<{ forecast: any[] }>(
        `${this.BASE_URL}/v1/forecast?region=${region}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { forecast: [] };
    }
  }
}
