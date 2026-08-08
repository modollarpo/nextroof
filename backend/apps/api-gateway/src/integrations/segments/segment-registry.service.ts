import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  SegmentCategory, SegmentMetadata, PartnerMetadata,
  ConnectorConfig, ConnectorStatus, ConnectorAdapter,
  IntegrationEvent, SyncResult,
} from './segment.types';

@Injectable()
export class SegmentRegistry {
  private readonly logger = new Logger(SegmentRegistry.name);
  private readonly segments = new Map<SegmentCategory, SegmentMetadata>();
  private readonly adapters = new Map<string, ConnectorAdapter>();
  private readonly connections = new Map<string, ConnectorConfig>();
  private readonly statuses = new Map<string, ConnectorStatus>();

  constructor(private readonly events: EventEmitter2) {}

  // ── Segment Registration ──────────────────────────────────
  registerSegment(metadata: SegmentMetadata): void {
    this.segments.set(metadata.id, metadata);
    this.logger.log(`Segment registered: ${metadata.name} (${metadata.id})`);
  }

  getSegment(id: SegmentCategory): SegmentMetadata | undefined {
    return this.segments.get(id);
  }

  getAllSegments(): SegmentMetadata[] {
    return Array.from(this.segments.values());
  }

  // ── Adapter Registration ──────────────────────────────────
  registerAdapter(adapter: ConnectorAdapter): void {
    this.adapters.set(adapter.partnerId, adapter);
    this.logger.log(`Adapter registered: ${adapter.partnerId} for segment ${adapter.segmentId}`);
  }

  getAdapter(partnerId: string): ConnectorAdapter | undefined {
    return this.adapters.get(partnerId);
  }

  getAdaptersBySegment(segmentId: SegmentCategory): ConnectorAdapter[] {
    return Array.from(this.adapters.values()).filter(a => a.segmentId === segmentId);
  }

  getAllAdapters(): ConnectorAdapter[] {
    return Array.from(this.adapters.values());
  }

  // ── Connection Management ─────────────────────────────────
  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    const adapter = this.adapters.get(config.partnerId);
    if (!adapter) {
      return { success: false, error: `No adapter found for partner: ${config.partnerId}` };
    }

    const key = this.connectionKey(config.agencyId, config.partnerId);
    this.statuses.set(key, {
      partnerId: config.partnerId,
      segmentId: config.segmentId,
      state: 'pending',
      syncCount: 0,
      errorCount: 0,
    });

    try {
      const result = await adapter.connect(config);
      if (result.success) {
        this.connections.set(key, config);
        this.statuses.set(key, {
          ...this.statuses.get(key)!,
          state: 'connected',
          lastSyncAt: new Date(),
        });
        this.emitEvent({
          type: 'connected',
          partnerId: config.partnerId,
          segmentId: config.segmentId,
          agencyId: config.agencyId,
          timestamp: new Date(),
        });
      } else {
        this.statuses.set(key, {
          ...this.statuses.get(key)!,
          state: 'error',
          lastError: result.error,
        });
      }
      return result;
    } catch (error: any) {
      this.statuses.set(key, {
        ...this.statuses.get(key)!,
        state: 'error',
        lastError: error.message,
      });
      return { success: false, error: error.message };
    }
  }

  async disconnect(agencyId: string, partnerId: string): Promise<void> {
    const adapter = this.adapters.get(partnerId);
    if (!adapter) return;

    const key = this.connectionKey(agencyId, partnerId);
    await adapter.disconnect(agencyId);
    this.connections.delete(key);
    this.statuses.delete(key);

    this.emitEvent({
      type: 'disconnected',
      partnerId,
      segmentId: adapter.segmentId,
      agencyId,
      timestamp: new Date(),
    });
  }

  async getStatus(agencyId: string, partnerId: string): Promise<ConnectorStatus | undefined> {
    const adapter = this.adapters.get(partnerId);
    if (!adapter) return undefined;
    return adapter.getStatus(agencyId);
  }

  getAgencyConnections(agencyId: string): ConnectorConfig[] {
    return Array.from(this.connections.values()).filter(c => c.agencyId === agencyId);
  }

  getAgencyStatuses(agencyId: string): ConnectorStatus[] {
    return Array.from(this.statuses.values()).filter(s => {
      const key = this.connectionKey(agencyId, s.partnerId);
      return this.connections.has(key);
    });
  }

  // ── Sync Orchestration ────────────────────────────────────
  async syncPartner(agencyId: string, partnerId: string, options?: {
    direction?: 'inbound' | 'outbound' | 'bidirectional';
    forceFullSync?: boolean;
    entityTypes?: string[];
  }): Promise<SyncResult> {
    const adapter = this.adapters.get(partnerId);
    if (!adapter) {
      return this.emptyResult(partnerId, 'unknown' as SegmentCategory, 'No adapter found');
    }

    const config = this.connections.get(this.connectionKey(agencyId, partnerId));
    if (!config) {
      return this.emptyResult(partnerId, adapter.segmentId, 'Not connected');
    }

    const status = this.statuses.get(this.connectionKey(agencyId, partnerId));
    if (status?.state === 'rate-limited') {
      return this.emptyResult(partnerId, adapter.segmentId, 'Rate limited');
    }

    this.emitEvent({
      type: 'sync_started',
      partnerId,
      segmentId: adapter.segmentId,
      agencyId,
      timestamp: new Date(),
    });

    try {
      const result = await adapter.sync(config, {
        direction: options?.direction || 'bidirectional',
        forceFullSync: options?.forceFullSync,
        entityTypes: options?.entityTypes,
      });

      const eventType = result.success ? 'sync_completed' : 'sync_failed';
      this.emitEvent({
        type: eventType,
        partnerId,
        segmentId: adapter.segmentId,
        agencyId,
        data: { itemsProcessed: result.itemsProcessed, duration: result.duration },
        timestamp: new Date(),
      });

      const key = this.connectionKey(agencyId, partnerId);
      const currentStatus = this.statuses.get(key);
      if (currentStatus) {
        this.statuses.set(key, {
          ...currentStatus,
          lastSyncAt: new Date(),
          syncCount: currentStatus.syncCount + 1,
          errorCount: result.success ? currentStatus.errorCount : currentStatus.errorCount + 1,
        });
      }

      return result;
    } catch (error: any) {
      this.emitEvent({
        type: 'error',
        partnerId,
        segmentId: adapter.segmentId,
        agencyId,
        data: { error: error.message },
        timestamp: new Date(),
      });

      return this.emptyResult(partnerId, adapter.segmentId, error.message);
    }
  }

  async syncAll(agencyId: string): Promise<SyncResult[]> {
    const connections = this.getAgencyConnections(agencyId);
    const results: SyncResult[] = [];
    for (const config of connections) {
      if (config.enabled) {
        results.push(await this.syncPartner(agencyId, config.partnerId));
      }
    }
    return results;
  }

  async syncSegment(agencyId: string, segmentId: SegmentCategory): Promise<SyncResult[]> {
    const adapters = this.getAdaptersBySegment(segmentId);
    const results: SyncResult[] = [];
    for (const adapter of adapters) {
      const config = this.connections.get(this.connectionKey(agencyId, adapter.partnerId));
      if (config?.enabled) {
        results.push(await this.syncPartner(agencyId, adapter.partnerId));
      }
    }
    return results;
  }

  // ── Test Connections ──────────────────────────────────────
  async testAll(agencyId: string): Promise<Map<string, boolean>> {
    const results = new Map<string, boolean>();
    const connections = this.getAgencyConnections(agencyId);
    for (const config of connections) {
      const adapter = this.adapters.get(config.partnerId);
      if (adapter) {
        results.set(config.partnerId, await adapter.testConnection(config));
      }
    }
    return results;
  }

  // ── Helpers ───────────────────────────────────────────────
  private connectionKey(agencyId: string, partnerId: string): string {
    return `${agencyId}:${partnerId}`;
  }

  private emptyResult(partnerId: string, segmentId: SegmentCategory, error: string): SyncResult {
    return {
      success: false,
      partnerId,
      segmentId,
      itemsProcessed: 0,
      itemsCreated: 0,
      itemsUpdated: 0,
      itemsFailed: 0,
      errors: [{ itemId: 'global', error }],
      duration: 0,
      timestamp: new Date(),
    };
  }

  private emitEvent(event: IntegrationEvent): void {
    this.events.emit('integration.event', event);
  }
}
