import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class EPCDirectAdapter extends BaseIntegrationAdapter {
  readonly id = 'epc-direct';
  readonly name = 'EPC Direct';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.epcdirect.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'EPC Direct API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting EPC Direct for agency ${agencyId}`);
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

  async lookupEPC(config: IntegrationConfig, postcode: string, addressLine1?: string): Promise<{ found: boolean; certificates?: any[] }> {
    try {
      const params = new URLSearchParams({ postcode });
      if (addressLine1) params.set('address', addressLine1);

      const response = await this.makeRequest<{ certificates: any[] }>(
        `${this.BASE_URL}/v1/lookup?${params.toString()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return { found: (response.certificates?.length ?? 0) > 0, certificates: response.certificates };
    } catch {
      return { found: false };
    }
  }

  async getCertificateDetails(config: IntegrationConfig, certificateId: string): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/v1/certificates/${certificateId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
    } catch {
      return null;
    }
  }

  async requestAssessment(config: IntegrationConfig, propertyId: string, address: Record<string, string>): Promise<{ success: boolean; reference?: string }> {
    try {
      const response = await this.makeRequest<{ reference: string }>(
        `${this.BASE_URL}/v1/assessments`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: { property_id: propertyId, address },
        },
      );
      return { success: true, reference: response.reference };
    } catch {
      return { success: false };
    }
  }
}
