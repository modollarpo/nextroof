import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class CrimeDataAdapter extends BaseIntegrationAdapter {
  readonly id = 'crime-data';
  readonly name = 'Police Crime Data';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://data.police.uk/api';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/crimes-street/all-crime?lat=51.5074&lng=-0.1278`);
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Police API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Crime Data for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/crimes-street/all-crime?lat=51.5074&lng=-0.1278`);
      return true;
    } catch {
      return false;
    }
  }

  async getCrimesNearLocation(config: IntegrationConfig, latitude: number, longitude: number, date?: string): Promise<any[]> {
    try {
      const params = `lat=${latitude}&lng=${longitude}${date ? `&date=${date}` : ''}`;
      const response = await this.makeRequest<any[]>(
        `${this.BASE_URL}/crimes-street/all-crime?${params}`,
      );
      return (response ?? []).map(crime => ({
        category: crime.category,
        month: crime.month,
        location: {
          latitude: crime.location?.latitude,
          longitude: crime.location?.longitude,
          street: crime.location?.street?.name,
        },
        outcomeStatus: crime.outcome_status?.category,
      }));
    } catch {
      return [];
    }
  }

  async getCrimeRate(config: IntegrationConfig, latitude: number, longitude: number): Promise<{ rate: number; total: number; categories: Record<string, number> }> {
    try {
      const crimes = await this.getCrimesNearLocation(config, latitude, longitude);
      const categories: Record<string, number> = {};
      for (const crime of crimes) {
        categories[crime.category] = (categories[crime.category] ?? 0) + 1;
      }
      return {
        rate: crimes.length,
        total: crimes.length,
        categories,
      };
    } catch {
      return { rate: 0, total: 0, categories: {} };
    }
  }

  async getNearestStation(config: IntegrationConfig, latitude: number, longitude: number): Promise<Record<string, any> | null> {
    try {
      return await this.makeRequest(
        `${this.BASE_URL}/nearest?lat=${latitude}&lng=${longitude}`,
      );
    } catch {
      return null;
    }
  }
}
