import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class NALAAdapter extends BaseIntegrationAdapter {
  readonly id = 'nala';
  readonly name = 'National Association of Letting Agents';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.nala.org.uk';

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
      return { success: false, connectedAt: new Date(), message: 'NALA membership verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting NALA for agency ${agencyId}`);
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

  async verifyAgent(config: IntegrationConfig, agentId: string): Promise<{ registered: boolean; details?: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ registered: boolean; details: Record<string, any> }>(
        `${this.BASE_URL}/v1/agents/${agentId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { registered: false };
    }
  }

  async checkTenancyDepositCompliance(config: IntegrationConfig, propertyId: string): Promise<{ compliant: boolean; scheme?: string; deadline?: string }> {
    try {
      const response = await this.makeRequest(
        `${this.BASE_URL}/v1/compliance/deposit?property_id=${propertyId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response as any;
    } catch {
      return { compliant: false };
    }
  }
}
