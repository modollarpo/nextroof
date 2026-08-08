import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class FloodRiskAdapter extends BaseIntegrationAdapter {
  readonly id = 'flood-risk';
  readonly name = 'Environment Agency Flood Data';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://environment.data.gov.uk';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/flood-monitoring/id/stations?limit=1`);
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Environment Agency API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Flood Risk for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/flood-monitoring/id/stations?limit=1`);
      return true;
    } catch {
      return false;
    }
  }

  async getFloodRisk(config: IntegrationConfig, latitude: number, longitude: number): Promise<{ riskLevel: string; riskAreas: any[] }> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/flood-risk-assessment/search?lat=${latitude}&long=${longitude}`,
      );
      const items = response.items ?? [];
      return {
        riskLevel: items.length > 0 ? 'high' : 'low',
        riskAreas: items.map((item: any) => ({
          name: item.floodRiskArea?.name,
          type: item.floodRiskArea?.type,
          riskLevel: item.riskLevel,
        })),
      };
    } catch {
      return { riskLevel: 'unknown', riskAreas: [] };
    }
  }

  async getFloodWarnings(config: IntegrationConfig, latitude: number, longitude: number): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/flood-monitoring/id/floods?lat=${latitude}&long=${longitude}`,
      );
      return (response.items ?? []).map((item: any) => ({
        severity: item.severity,
        message: item.message,
        area: item.area,
        timeRaised: item.timeRaised,
      }));
    } catch {
      return [];
    }
  }

  async getRiverLevels(config: IntegrationConfig, stationId: string): Promise<any[]> {
    try {
      const response = await this.makeRequest<{ items: any[] }>(
        `${this.BASE_URL}/flood-monitoring/id/stations/${stationId}/readings?limit=100`,
      );
      return (response.items ?? []).map((item: any) => ({
        value: item.value,
        dateTime: item.dateTime,
        measure: item.measure,
      }));
    } catch {
      return [];
    }
  }
}
