import { Logger } from '@nestjs/common';
import {
  SegmentCategory, ConnectorConfig, ConnectorStatus,
  ConnectorAdapter, SyncResult, SyncOptions,
} from './segment.types';

export abstract class BaseSegmentAdapter implements ConnectorAdapter {
  protected readonly logger: Logger;

  abstract readonly id: string;
  abstract readonly partnerId: string;
  abstract readonly segmentId: SegmentCategory;
  abstract readonly name: string;
  abstract readonly description: string;
  abstract readonly regions: string[];

  protected connectionState: Map<string, ConnectorStatus> = new Map();

  constructor() {
    this.logger = new Logger(this.constructor.name);
  }

  abstract connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }>;
  abstract disconnect(agencyId: string): Promise<void>;
  abstract testConnection(config: ConnectorConfig): Promise<boolean>;
  abstract sync(config: ConnectorConfig, options?: SyncOptions): Promise<SyncResult>;

  async getStatus(agencyId: string): Promise<ConnectorStatus> {
    const status = this.connectionState.get(agencyId);
    return status || {
      partnerId: this.partnerId,
      segmentId: this.segmentId,
      state: 'disconnected',
      syncCount: 0,
      errorCount: 0,
    };
  }

  protected updateStatus(agencyId: string, patch: Partial<ConnectorStatus>): void {
    const current = this.connectionState.get(agencyId) || {
      partnerId: this.partnerId,
      segmentId: this.segmentId,
      state: 'disconnected' as const,
      syncCount: 0,
      errorCount: 0,
    };
    this.connectionState.set(agencyId, { ...current, ...patch });
  }

  protected async makeRequest<T = any>(
    url: string,
    options: {
      method?: string;
      headers?: Record<string, string>;
      body?: any;
      timeout?: number;
    } = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeout ?? 30000);

    try {
      const response = await fetch(url, {
        method: options.method ?? 'GET',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorBody}`);
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  protected successResult(
    partnerId: string,
    segmentId: SegmentCategory,
    processed: number,
    created: number,
    updated: number,
    duration: number,
  ): SyncResult {
    return {
      success: true,
      partnerId,
      segmentId,
      itemsProcessed: processed,
      itemsCreated: created,
      itemsUpdated: updated,
      itemsFailed: 0,
      errors: [],
      duration,
      timestamp: new Date(),
    };
  }

  protected errorResult(
    partnerId: string,
    segmentId: SegmentCategory,
    errors: Array<{ itemId: string; error: string }>,
    duration: number,
  ): SyncResult {
    return {
      success: false,
      partnerId,
      segmentId,
      itemsProcessed: 0,
      itemsCreated: 0,
      itemsUpdated: 0,
      itemsFailed: errors.length,
      errors,
      duration,
      timestamp: new Date(),
    };
  }
}
