import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class EnergyCertificateAdapter extends BaseIntegrationAdapter {
  readonly id = 'energy-certificate';
  readonly name = 'EPC Register Data';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.epcregister.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'EPC Register API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting EPC Register for agency ${agencyId}`);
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

  async lookupByPostcode(config: IntegrationConfig, postcode: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ certificates: any[] }>(
        `${this.BASE_URL}/v1/search?postcode=${postcode.replace(/\s/g, '').toUpperCase()}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return (response.certificates ?? []).map(cert => ({
        address: cert.address,
        uprn: cert.uprn,
        currentRating: cert.currentEnergyRating,
        potentialRating: cert.potentialEnergyRating,
        validUntil: cert.validUntil,
        lodgementDate: cert.lodgementDate,
      }));
    } catch {
      return [];
    }
  }

  async lookupByUPRN(config: IntegrationConfig, uprn: string): Promise<Record<string, any> | null> {
    try {
      const response = await this.makeRequest<{ certificate: Record<string, any> }>(
        `${this.BASE_URL}/v1/certificate?uprn=${uprn}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.certificate ?? null;
    } catch {
      return null;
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

  async checkValidity(config: IntegrationConfig, postcode: string, addressLine1?: string): Promise<{ valid: boolean; expiryDate?: string; rating?: string }> {
    try {
      const certs = await this.lookupByPostcode(config, postcode);
      const match = addressLine1
        ? certs.find(c => c.address?.toLowerCase().includes(addressLine1.toLowerCase()))
        : certs[0];

      if (!match) return { valid: false };
      const expiry = new Date(match.validUntil);
      return {
        valid: expiry > new Date(),
        expiryDate: match.validUntil,
        rating: match.currentRating,
      };
    } catch {
      return { valid: false };
    }
  }
}
