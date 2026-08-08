import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AgencyIntegration } from '../common/entities/entities';
import { IntegrationRegistryService } from './integration-registry.service';

export interface HealthCheckResult {
  integrationId: string;
  integrationName: string;
  agencyId: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'disconnected';
  lastChecked: Date;
  lastSuccessfulSync?: Date;
  error?: string;
  latencyMs: number;
}

export interface SyncMetrics {
  integrationId: string;
  agencyId: string;
  totalSyncs: number;
  successfulSyncs: number;
  failedSyncs: number;
  lastSyncAt?: Date;
  lastSyncDuration?: number;
  lastSyncStatus?: 'success' | 'failed' | 'in_progress';
  itemsSynced: number;
  itemsPending: number;
  itemsFailed: number;
  averageSyncDuration: number;
  uptime: number;
}

@Injectable()
export class IntegrationHealthService {
  private readonly logger = new Logger(IntegrationHealthService.name);
  private readonly HEALTH_TTL = 300; // 5 minutes
  private readonly METRICS_PREFIX = 'integration:metrics';

  constructor(
    @InjectRepository(AgencyIntegration)
    private agencyIntegrations: Repository<AgencyIntegration>,
    @InjectRedis() private redis: Redis,
    private registry: IntegrationRegistryService,
  ) {}

  async checkHealth(integrationId: string, agencyId: string): Promise<HealthCheckResult> {
    const adapter = this.registry.getAdapter(integrationId);
    const startTime = Date.now();

    const connection = await this.agencyIntegrations.findOne({
      where: { agencyId, integrationId },
    });

    if (!connection || connection.status !== 'active') {
      const result: HealthCheckResult = {
        integrationId,
        integrationName: adapter.name,
        agencyId,
        status: 'disconnected',
        lastChecked: new Date(),
        latencyMs: 0,
      };
      await this.cacheHealth(integrationId, agencyId, result);
      return result;
    }

    try {
      const config = JSON.parse(connection.config ?? '{}');
      const isHealthy = await adapter.testConnection({
        agencyId,
        integrationId,
        credentials: config.credentials ?? {},
        accessToken: config.oauth?.accessToken,
      });

      const latencyMs = Date.now() - startTime;
      const metrics = await this.getSyncMetrics(integrationId, agencyId);

      const result: HealthCheckResult = {
        integrationId,
        integrationName: adapter.name,
        agencyId,
        status: isHealthy
          ? metrics.failedSyncs > metrics.successfulSyncs * 0.1
            ? 'degraded'
            : 'healthy'
          : 'unhealthy',
        lastChecked: new Date(),
        lastSuccessfulSync: metrics.lastSyncAt,
        latencyMs,
      };

      await this.cacheHealth(integrationId, agencyId, result);
      return result;
    } catch (err) {
      const result: HealthCheckResult = {
        integrationId,
        integrationName: adapter.name,
        agencyId,
        status: 'unhealthy',
        lastChecked: new Date(),
        error: (err as Error).message,
        latencyMs: Date.now() - startTime,
      };
      await this.cacheHealth(integrationId, agencyId, result);
      return result;
    }
  }

  async checkAllHealth(agencyId: string): Promise<HealthCheckResult[]> {
    const connections = await this.agencyIntegrations.find({ where: { agencyId } });
    const results: HealthCheckResult[] = [];

    for (const conn of connections) {
      try {
        const result = await this.checkHealth(conn.integrationId, agencyId);
        results.push(result);
      } catch {
        results.push({
          integrationId: conn.integrationId,
          integrationName: conn.integrationId,
          agencyId,
          status: 'unhealthy',
          lastChecked: new Date(),
          error: 'Health check failed',
          latencyMs: 0,
        });
      }
    }

    return results;
  }

  async getSyncMetrics(integrationId: string, agencyId: string): Promise<SyncMetrics> {
    const key = `${this.METRICS_PREFIX}:${integrationId}:${agencyId}`;
    const data = await this.redis.hgetall(key);

    return {
      integrationId,
      agencyId,
      totalSyncs: parseInt(data.totalSyncs ?? '0', 10),
      successfulSyncs: parseInt(data.successfulSyncs ?? '0', 10),
      failedSyncs: parseInt(data.failedSyncs ?? '0', 10),
      lastSyncAt: data.lastSyncAt ? new Date(data.lastSyncAt) : undefined,
      lastSyncDuration: data.lastSyncDuration ? parseInt(data.lastSyncDuration, 10) : undefined,
      lastSyncStatus: (data.lastSyncStatus as SyncMetrics['lastSyncStatus']) ?? undefined,
      itemsSynced: parseInt(data.itemsSynced ?? '0', 10),
      itemsPending: parseInt(data.itemsPending ?? '0', 10),
      itemsFailed: parseInt(data.itemsFailed ?? '0', 10),
      averageSyncDuration: parseInt(data.averageSyncDuration ?? '0', 10),
      uptime: parseFloat(data.uptime ?? '100'),
    };
  }

  async recordSyncAttempt(
    integrationId: string,
    agencyId: string,
    success: boolean,
    duration: number,
    itemsProcessed: number,
    itemsFailed: number,
  ): Promise<void> {
    const key = `${this.METRICS_PREFIX}:${integrationId}:${agencyId}`;
    const pipeline = this.redis.pipeline();

    pipeline.hincrby(key, 'totalSyncs', 1);
    if (success) {
      pipeline.hincrby(key, 'successfulSyncs', 1);
    } else {
      pipeline.hincrby(key, 'failedSyncs', 1);
    }
    pipeline.hincrby(key, 'itemsSynced', itemsProcessed);
    pipeline.hincrby(key, 'itemsFailed', itemsFailed);
    pipeline.hset(key, 'lastSyncAt', new Date().toISOString());
    pipeline.hset(key, 'lastSyncDuration', duration.toString());
    pipeline.hset(key, 'lastSyncStatus', success ? 'success' : 'failed');
    pipeline.expire(key, 86400 * 30); // 30 day retention

    await pipeline.exec();
  }

  private async cacheHealth(
    integrationId: string,
    agencyId: string,
    result: HealthCheckResult,
  ): Promise<void> {
    const cacheKey = `health:${integrationId}:${agencyId}`;
    await this.redis.setex(cacheKey, this.HEALTH_TTL, JSON.stringify(result));
  }
}
