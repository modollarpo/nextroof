import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult } from '../adapters/base.adapter';

@Injectable()
export class GasSafeRegisterAdapter extends BaseIntegrationAdapter {
  readonly id = 'gas-safe-register';
  readonly name = 'Gas Safety Register';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.gassaferegister.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/v1/auth/verify`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Gas Safe Register API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Gas Safe Register for agency ${agencyId}`);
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

  async verifyEngineer(config: IntegrationConfig, registrationNumber: string): Promise<{ valid: boolean; engineer?: Record<string, any> }> {
    try {
      const response = await this.makeRequest<{ valid: boolean; engineer: Record<string, any> }>(
        `${this.BASE_URL}/v1/engineers/${registrationNumber}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { valid: false };
    }
  }

  async verifyCP12Certificate(config: IntegrationConfig, certificateId: string): Promise<{ valid: boolean; expiresAt?: string; propertyAddress?: string }> {
    try {
      const response = await this.makeRequest(
        `${this.BASE_URL}/v1/certificates/${certificateId}/verify`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response as any;
    } catch {
      return { valid: false };
    }
  }

  async uploadCertificate(config: IntegrationConfig, certificate: Record<string, any>): Promise<{ success: boolean; certificateId?: string }> {
    try {
      const response = await this.makeRequest<{ certificate_id: string }>(
        `${this.BASE_URL}/v1/certificates`,
        {
          method: 'POST',
          headers: { 'X-API-Key': config.credentials.apiKey },
          body: certificate,
        },
      );
      return { success: true, certificateId: response.certificate_id };
    } catch {
      return { success: false };
    }
  }
}
