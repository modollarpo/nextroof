import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class BroadbandCheckerAdapter extends BaseIntegrationAdapter {
  readonly id = 'broadband-checker';
  readonly name = 'Ofcom Broadband Data';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.ofcom.org.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Ofcom API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Broadband Checker for agency ${agencyId}`);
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

  async checkBroadband(config: IntegrationConfig, postcode: string): Promise<{ available: any[]; fastest: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ providers: any[]; fastest: Record<string, any> }>(
        `${this.BASE_URL}/v1/broadband?postcode=${postcode.replace(/\s/g, '').toUpperCase()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        available: response.providers ?? [],
        fastest: response.fastest ?? {},
      };
    } catch {
      return { available: [], fastest: {} };
    }
  }

  async getSpeedEstimate(config: IntegrationConfig, postcode: string): Promise<{ download: number; upload: number; technology: string }> {
    try {
      const response = await this.makeRequest<{ download: number; upload: number; technology: string }>(
        `${this.BASE_URL}/v1/speed-estimate?postcode=${postcode.replace(/\s/g, '').toUpperCase()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { download: 0, upload: 0, technology: 'unknown' };
    }
  }
}
