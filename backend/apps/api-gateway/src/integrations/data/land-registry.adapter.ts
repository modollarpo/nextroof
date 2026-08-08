import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class LandRegistryAdapter extends BaseIntegrationAdapter {
  readonly id = 'land-registry';
  readonly name = 'HM Land Registry';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://landregistry.data.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/data/hm-land-registry/ed`);
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Land Registry API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Land Registry for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/data/hm-land-registry/ed`);
      return true;
    } catch {
      return false;
    }
  }

  async getSoldPrices(config: IntegrationConfig, postcode: string, maxResults: number = 100): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ results: any[] }>(
        `${this.BASE_URL}/data/hm-land-registry/ppi?propertyAddress.postcode=${postcode.replace(/\s/g, '').toUpperCase()}&_limit=${maxResults}&_sort=-transactionDate`,
      );
      return (response.results ?? []).map(r => ({
        price: r.price,
        date: r.transactionDate,
        address: `${r.propertyAddress.paon} ${r.propertyAddress.street}, ${r.propertyAddress.town}`,
        propertyType: r.propertyType,
        tenure: r.tenure,
      }));
    } catch {
      return [];
    }
  }

  async getPricePaid(config: IntegrationConfig, uprn: string): Promise<Record<string, any> | null> {
    try {
      const response = await this.makeRequest<{ results: any[] }>(
        `${this.BASE_URL}/data/hm-land-registry/ppi?propertyAddress.uprn=${uprn}&_limit=1&_sort=-transactionDate`,
      );
      return response.results?.[0] ?? null;
    } catch {
      return null;
    }
  }

  async getPropertyDescription(config: IntegrationConfig, uprn: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/data/hm-land-registry/des?propertyAddress.uprn=${uprn}&_limit=1`,
      );
    } catch {
      return null;
    }
  }
}
