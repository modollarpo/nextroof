import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

export interface UseLandPropertyDataDataset {
  name: string;
  title: string;
}

export interface UseLandPropertyDataResource {
  file_count: number;
  file_name: string;
  file_size: string;
  format: string;
  name: string;
  row_count?: number;
}

export interface UseLandPropertyDataMetadata {
  description?: string;
  external?: boolean;
  fee?: string;
  file_count?: number;
  file_size?: string;
  format?: string;
  last_updated?: string;
  licence_id?: string;
  name?: string;
  private?: boolean;
  public_resources?: UseLandPropertyDataResource[];
  resources?: UseLandPropertyDataResource[];
  state?: string;
  tech_spec_url?: string;
  title?: string;
  type?: string;
  update_frequency?: string;
  version?: string;
}

export interface UseLandPropertyDataDownload {
  download_url: string;
  resource: string;
  valid_for_seconds: number;
}

export interface UseLandPropertyDataHistoryEntry {
  file_size: string;
  filename: string;
  last_updated: string;
  unsorted_date: string;
}

interface UlpdListResponse { result: UseLandPropertyDataDataset[]; success: boolean; }
interface UlpdMetadataResponse { result: UseLandPropertyDataMetadata; success: boolean; }
interface UlpdDownloadResponse { result: UseLandPropertyDataDownload; success: boolean; }
interface UlpdHistoryResponse { success: boolean; dataset: string; dataset_history: UseLandPropertyDataHistoryEntry[]; }

@Injectable()
export class UseLandPropertyDataAdapter extends BaseIntegrationAdapter {
  readonly id = 'use-land-property-data';
  readonly name = 'HM Land Registry Use Land and Property Data';
  readonly category = 'data' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://use-land-property-data.service.gov.uk/api/v1';

  private headers(config: IntegrationConfig): Record<string, string> {
    return config.credentials.apiKey
      ? { Authorization: config.credentials.apiKey }
      : {};
  }

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest(`${this.BASE_URL}/datasets`, { headers: this.headers(config) });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Use Land and Property Data API verification failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Use Land and Property Data for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/datasets`, { headers: this.headers(config) });
      return true;
    } catch {
      return false;
    }
  }

  async listDatasets(config: IntegrationConfig): Promise<UseLandPropertyDataDataset[]> {
    try {
      const response = await this.makeRequest<UlpdListResponse>(
        `${this.BASE_URL}/datasets`,
        { headers: this.headers(config) },
      );
      return response.result ?? [];
    } catch {
      return [];
    }
  }

  async getDataset(config: IntegrationConfig, datasetName: string): Promise<UseLandPropertyDataMetadata | null> {
    try {
      const response = await this.makeRequest<UlpdMetadataResponse>(
        `${this.BASE_URL}/datasets/${encodeURIComponent(datasetName)}`,
        { headers: this.headers(config) },
      );
      return response.result ?? null;
    } catch {
      return null;
    }
  }

  async getDownloadUrl(config: IntegrationConfig, datasetName: string, fileName: string): Promise<UseLandPropertyDataDownload | null> {
    try {
      const response = await this.makeRequest<UlpdDownloadResponse>(
        `${this.BASE_URL}/datasets/${encodeURIComponent(datasetName)}/${encodeURIComponent(fileName)}`,
        { headers: this.headers(config) },
      );
      return response.result ?? null;
    } catch {
      return null;
    }
  }

  async getDatasetHistory(config: IntegrationConfig, datasetName: string): Promise<UseLandPropertyDataHistoryEntry[]> {
    try {
      const response = await this.makeRequest<UlpdHistoryResponse>(
        `${this.BASE_URL}/datasets/history/${encodeURIComponent(datasetName)}`,
        { headers: this.headers(config) },
      );
      return response.dataset_history ?? [];
    } catch {
      return [];
    }
  }

  async getHistoricalDownloadUrl(config: IntegrationConfig, datasetName: string, fileName: string): Promise<UseLandPropertyDataDownload | null> {
    try {
      const response = await this.makeRequest<UlpdDownloadResponse>(
        `${this.BASE_URL}/datasets/history/${encodeURIComponent(datasetName)}/${encodeURIComponent(fileName)}`,
        { headers: this.headers(config) },
      );
      return response.result ?? null;
    } catch {
      return null;
    }
  }

  async getLatestResourceDownload(config: IntegrationConfig, datasetName: string, resourceName: string = 'Full File'): Promise<UseLandPropertyDataDownload | null> {
    try {
      const metadata = await this.getDataset(config, datasetName);
      const resource = (metadata?.resources ?? []).find(r => r.name === resourceName);
      if (!resource) return null;
      return await this.getDownloadUrl(config, datasetName, resource.file_name);
    } catch {
      return null;
    }
  }
}
