export type SegmentCategory =
  | 'tenant-referencing'
  | 'property-management'
  | 'maintenance'
  | 'compliance'
  | 'aml-verification'
  | 'marketing'
  | 'valuations'
  | 'lead-management'
  | 'communication'
  | 'sales-progression'
  | 'accounting'
  | 'utilities'
  | 'portals'
  | 'insurance'
  | 'document-management'
  | 'iot'
  | 'payments';

export type ConnectionState = 'disconnected' | 'connected' | 'error' | 'pending' | 'rate-limited';

export type DataDirection = 'inbound' | 'outbound' | 'bidirectional';

export type SyncFrequency = 'realtime' | 'hourly' | 'daily' | 'weekly' | 'manual';

export interface SegmentMetadata {
  id: SegmentCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
  partners: PartnerMetadata[];
}

export interface PartnerMetadata {
  id: string;
  name: string;
  logo?: string;
  description: string;
  website: string;
  regions: string[];
  authType: 'oauth2' | 'apikey' | 'basic' | 'bearer' | 'webhook' | 'none';
  dataDirection: DataDirection;
  syncFrequency: SyncFrequency;
  features: string[];
  setupGuide?: string;
  pricing?: string;
}

export interface ConnectorConfig {
  agencyId: string;
  partnerId: string;
  segmentId: SegmentCategory;
  credentials: Record<string, any>;
  settings?: Record<string, any>;
  enabled: boolean;
}

export interface ConnectorStatus {
  partnerId: string;
  segmentId: SegmentCategory;
  state: ConnectionState;
  lastSyncAt?: Date;
  lastError?: string;
  syncCount: number;
  errorCount: number;
}

export interface SyncResult {
  success: boolean;
  partnerId: string;
  segmentId: SegmentCategory;
  itemsProcessed: number;
  itemsCreated: number;
  itemsUpdated: number;
  itemsFailed: number;
  errors: Array<{ itemId: string; error: string }>;
  duration: number;
  timestamp: Date;
}

export interface IntegrationEvent {
  type: 'connected' | 'disconnected' | 'sync_started' | 'sync_completed' | 'sync_failed' | 'error';
  partnerId: string;
  segmentId: SegmentCategory;
  agencyId: string;
  data?: Record<string, any>;
  timestamp: Date;
}

export interface ConnectorAdapter {
  readonly id: string;
  readonly partnerId: string;
  readonly segmentId: SegmentCategory;

  connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }>;
  disconnect(agencyId: string): Promise<void>;
  testConnection(config: ConnectorConfig): Promise<boolean>;
  sync(config: ConnectorConfig, options?: SyncOptions): Promise<SyncResult>;
  getStatus(agencyId: string): Promise<ConnectorStatus>;
}

export interface SyncOptions {
  direction: DataDirection;
  batchSize?: number;
  since?: Date;
  forceFullSync?: boolean;
  entityTypes?: string[];
}

export interface SegmentSyncHandler<TInput = any, TOutput = any> {
  segmentId: SegmentCategory;
  entityType: string;
  direction: DataDirection;
  mapInbound(data: TInput): any;
  mapOutbound(data: any): TOutput;
  validate?(data: TInput): boolean;
}
