import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class MapabilityAdapter extends BaseIntegrationAdapter {
  readonly id = 'mapability';
  readonly name = 'Mapability (Transport & Schools)';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.mapability.co.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/v1/health`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Mapability API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Mapability for agency ${agencyId}`);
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

  async getTransportLinks(config: IntegrationConfig, latitude: number, longitude: number, radius: number = 1000): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ stations: any[] }>(
        `${this.BASE_URL}/v1/transport?lat=${latitude}&lng=${longitude}&radius=${radius}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.stations ?? [];
    } catch {
      return [];
    }
  }

  async getSchools(config: IntegrationConfig, latitude: number, longitude: number, radius: number = 2000): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ schools: any[] }>(
        `${this.BASE_URL}/v1/schools?lat=${latitude}&lng=${longitude}&radius=${radius}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response.schools ?? [];
    } catch {
      return [];
    }
  }

  async getCommuteTime(config: IntegrationConfig, fromLat: number, fromLng: number, toLat: number, toLng: number): Promise<{ minutes: number; distance: number; mode: string }> {
    try {
      const response = await this.makeRequest<{ minutes: number; distance: number; mode: string }>(
        `${this.BASE_URL}/v1/commute?from_lat=${fromLat}&from_lng=${fromLng}&to_lat=${toLat}&to_lng=${toLng}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { minutes: 0, distance: 0, mode: 'driving' };
    }
  }

  async getWalkabilityScore(config: IntegrationConfig, latitude: number, longitude: number): Promise<{ score: number; amenities: any[] }> {
    try {
      const response = await this.makeRequest<{ score: number; amenities: any[] }>(
        `${this.BASE_URL}/v1/walkability?lat=${latitude}&lng=${longitude}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return response;
    } catch {
      return { score: 0, amenities: [] };
    }
  }
}
