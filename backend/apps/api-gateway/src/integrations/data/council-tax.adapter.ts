import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class CouncilTaxAdapter extends BaseIntegrationAdapter {
  readonly id = 'council-tax';
  readonly name = 'Council Tax Bands';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.voa.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'VOA API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Council Tax for agency ${agencyId}`);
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

  async getCouncilTaxBand(config: IntegrationConfig, postcode: string, addressLine1?: string): Promise<{ band: string; annualCharge: number; council: string }> {
    try {
      const params = new URLSearchParams({ postcode: postcode.replace(/\s/g, '').toUpperCase() });
      if (addressLine1) params.set('address', addressLine1);

      const response = await this.makeRequest<{ band: string; annual_charge: number; council: string }>(
        `${this.BASE_URL}/council-tax?${params.toString()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return { band: response.band, annualCharge: response.annual_charge, council: response.council };
    } catch {
      return { band: '', annualCharge: 0, council: '' };
    }
  }

  async getBusinessRates(config: IntegrationConfig, postcode: string, addressLine1?: string): Promise<{ rateableValue: number; annualCharge: number; description: string }> {
    try {
      const params = new URLSearchParams({ postcode: postcode.replace(/\s/g, '').toUpperCase() });
      if (addressLine1) params.set('address', addressLine1);

      const response = await this.makeRequest<{ rateable_value: number; annual_charge: number; description: string }>(
        `${this.BASE_URL}/business-rates?${params.toString()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        rateableValue: response.rateable_value,
        annualCharge: response.annual_charge,
        description: response.description,
      };
    } catch {
      return { rateableValue: 0, annualCharge: 0, description: '' };
    }
  }

  async getValuationHistory(config: IntegrationConfig, postcode: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ entries: any[] }>(
        `${this.BASE_URL}/council-tax/history?postcode=${postcode.replace(/\s/g, '').toUpperCase()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.entries ?? [];
    } catch {
      return [];
    }
  }
}
