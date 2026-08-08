import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class ONSHousePricesAdapter extends BaseIntegrationAdapter {
  readonly id = 'ons-house-prices';
  readonly name = 'ONS House Price Index';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.ons.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`);
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'ONS API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting ONS for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`);
      return true;
    } catch {
      return false;
    }
  }

  async getHousePriceIndex(config: IntegrationConfig, postcode?: string, startDate?: string, endDate?: string): Promise<any[]> {
    try {
      const params = new URLSearchParams();
      if (postcode) params.set('postcode', postcode);
      if (startDate) params.set('start_date', startDate);
      if (endDate) params.set('end_date', endDate);

      const response = await this.makeRequest<{ data: any[] }>(
        `${this.BASE_URL}/v1/datasets/house-price-index/editions/time-series?${params.toString()}`,
      );
      return response.data ?? [];
    } catch {
      return [];
    }
  }

  async getRegionalData(config: IntegrationConfig, regionCode: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/v1/datasets/house-price-index/editions/time-series?region=${regionCode}`,
      );
    } catch {
      return null;
    }
  }

  async getAveragePrice(config: IntegrationConfig, postcode: string): Promise<{ average: number; change: number; period: string }> {
    try {
      const response = await this.makeRequest<{ average: number; change: number; period: string }>(
        `${this.BASE_URL}/v1/datasets/uk-hpi/v1/average-price?postcode=${postcode}`,
      );
      return response;
    } catch {
      return { average: 0, change: 0, period: '' };
    }
  }
}
