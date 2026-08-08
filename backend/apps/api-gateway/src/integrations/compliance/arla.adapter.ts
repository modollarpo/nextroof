import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class ARLAAdapter extends BaseIntegrationAdapter {
  readonly id = 'arla';
  readonly name = 'ARLA Propertymark';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.arlPropertymark.co.uk';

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
      return { success: false, connectedAt: new Date(), message: 'ARLA membership verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting ARLA for agency ${agencyId}`);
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

  async verifyCompliance(config: IntegrationConfig, agentId: string): Promise<{ compliant: boolean; details: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ compliant: boolean; details: Record<string, any> }>(
        `${this.BASE_URL}/v1/agent/${agentId}/compliance`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { compliant: false, details: {} };
    }
  }

  async checkCPD(config: IntegrationConfig, agentId: string): Promise<{ current: boolean; expiry?: string; hoursCompleted?: number }> {
    try {
      const response = await this.makeRequest<{ current: boolean; expiry: string; hours_completed: number }>(
        `${this.BASE_URL}/v1/agent/${agentId}/cpd`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        current: response.current,
        expiry: response.expiry,
        hoursCompleted: response.hours_completed,
      };
    } catch {
      return { current: false };
    }
  }
}
