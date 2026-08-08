import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class HousingOmbudsmanAdapter extends BaseIntegrationAdapter {
  readonly id = 'housing-ombudsman';
  readonly name = 'Housing Ombudsman Service';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.housing-ombudsman.org.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Housing Ombudsman API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Housing Ombudsman for agency ${agencyId}`);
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

  async checkMembership(config: IntegrationConfig, organisationId: string): Promise<{ member: boolean; scheme?: string; details?: Record<string, any> }> {
    try {
      const response = await this.makeRequest(
        `${this.BASE_URL}/v1/organisations/${organisationId}/membership`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response as any;
    } catch {
      return { member: false };
    }
  }

  async getComplaintHistory(config: IntegrationConfig, organisationId: string): Promise<{ count: number; complaints: any[] }> {
    try {
      const response = await this.makeRequest<{ count: number; complaints: any[] }>(
        `${this.BASE_URL}/v1/organisations/${organisationId}/complaints`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { count: 0, complaints: [] };
    }
  }
}
