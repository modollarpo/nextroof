import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AgencyIntegration, Property } from '../common/entities/entities';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { IntegrationRegistryService } from './integration-registry.service';
import { IntegrationHealthService } from './integration-health.service';
import { PropertyMapperService } from './property-mapper.service';
import { LeadMapperService } from './lead-mapper.service';
import { IntegrationConfig, SyncResult, PortalLead } from './adapters/base.adapter';

export interface SyncJob {
  id: string;
  integrationId: string;
  agencyId: string;
  direction: 'inbound' | 'outbound';
  status: 'queued' | 'in_progress' | 'completed' | 'failed';
  itemsTotal: number;
  itemsProcessed: number;
  itemsSucceeded: number;
  itemsFailed: number;
  errors: Array<{ itemId: string; error: string }>;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
}

@Injectable()
export class SyncEngineService {
  private readonly logger = new Logger(SyncEngineService.name);
  private readonly SYNC_QUEUE_PREFIX = 'sync:queue';
  private readonly SYNC_LOCK_PREFIX = 'sync:lock';
  private readonly SYNC_JOB_PREFIX = 'sync:job';
  private readonly DEDUP_PREFIX = 'sync:dedup';

  constructor(
    @InjectRepository(AgencyIntegration)
    private agencyIntegrations: Repository<AgencyIntegration>,
    @InjectRepository(Property)
    private properties: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private registry: IntegrationRegistryService,
    private health: IntegrationHealthService,
    private propertyMapper: PropertyMapperService,
    private leadMapper: LeadMapperService,
  ) {}

  async syncProperty(
    integrationId: string,
    propertyId: string,
    direction: 'inbound' | 'outbound',
    agencyId?: string,
  ): Promise<SyncResult> {
    const adapter = this.registry.getAdapter(integrationId);
    const startTime = Date.now();

    const property = await this.properties.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException(`Property '${propertyId}' not found`);

    const effectiveAgencyId = agencyId ?? property.agencyId;
    const config = await this.getAgencyConfig(integrationId, effectiveAgencyId);

    const dedupKey = `${this.DEDUP_PREFIX}:${integrationId}:${propertyId}:${direction}:${Date.now()}`;
    const isDuplicate = await this.redis.set(dedupKey, '1', 'EX', 60, 'NX');
    if (!isDuplicate) {
      this.logger.debug(`Dedup: skipping ${propertyId} for ${integrationId}`);
      return { success: true, itemsProcessed: 0, itemsSucceeded: 0, itemsFailed: 0, errors: [], duration: 0 };
    }

    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await this.createJob(jobId, integrationId, effectiveAgencyId, direction, 1);

    try {
      if (direction === 'outbound') {
        const mapping = this.propertyMapper.mapToGeneric(property);
        const result = await (adapter as any).publishProperty?.(config, mapping) ?? { success: true };
        await this.completeJob(jobId, 1, result.success ? 1 : 0, result.success ? 0 : 1);
        return {
          success: result.success,
          itemsProcessed: 1,
          itemsSucceeded: result.success ? 1 : 0,
          itemsFailed: result.success ? 0 : 1,
          errors: result.success ? [] : [{ itemId: propertyId, error: result.error ?? 'Publish failed' }],
          duration: Date.now() - startTime,
        };
      } else {
        const result = await (adapter as any).fetchProperty?.(config, property.externalRef);
        if (result) {
          const mapped = this.propertyMapper.mapFromExternal(result, integrationId);
          await this.properties.update(propertyId, mapped as any);
          await this.completeJob(jobId, 1, 1, 0);
        }
        return {
          success: true,
          itemsProcessed: 1,
          itemsSucceeded: 1,
          itemsFailed: 0,
          errors: [],
          duration: Date.now() - startTime,
        };
      }
    } catch (err) {
      await this.completeJob(jobId, 1, 0, 1);
      await this.health.recordSyncAttempt(integrationId, effectiveAgencyId, false, Date.now() - startTime, 0, 1);
      throw err;
    }
  }

  async syncAllProperties(
    integrationId: string,
    agencyId: string,
    direction: 'inbound' | 'outbound',
    batchSize: number = 50,
  ): Promise<SyncJob> {
    const adapter = this.registry.getAdapter(integrationId);
    const config = await this.getAgencyConfig(integrationId, agencyId);

    const properties = await this.properties.find({
      where: { agencyId, status: 'published' },
      take: batchSize,
    });

    const jobId = `bulk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await this.createJob(jobId, integrationId, agencyId, direction, properties.length);

    await this.redis.setex(
      `${this.SYNC_LOCK_PREFIX}:${integrationId}:${agencyId}`,
      3600,
      jobId,
    );

    await this.kafka.emit('integration.sync.started', {
      jobId,
      integrationId,
      agencyId,
      direction,
      totalItems: properties.length,
    });

    let succeeded = 0;
    let failed = 0;
    const errors: Array<{ itemId: string; error: string }> = [];

    for (const property of properties) {
      try {
        if (direction === 'outbound') {
          const mapping = this.propertyMapper.mapToGeneric(property);
          await (adapter as any).publishProperty?.(config, mapping);
        } else {
          const result = await (adapter as any).fetchProperty?.(config, property.externalRef);
          if (result) {
            const mapped = this.propertyMapper.mapFromExternal(result, integrationId);
            await this.properties.update(property.id, mapped as any);
          }
        }
        succeeded++;
        await this.redis.hincrby(`sync:job:${jobId}`, 'itemsProcessed', '1');
        await this.redis.hincrby(`sync:job:${jobId}`, 'itemsSucceeded', '1');
      } catch (err) {
        failed++;
        errors.push({ itemId: property.id, error: (err as Error).message });
        await this.redis.hincrby(`sync:job:${jobId}`, 'itemsProcessed', '1');
        await this.redis.hincrby(`sync:job:${jobId}`, 'itemsFailed', '1');
      }

      await this.kafka.emit('integration.sync.progress', {
        jobId,
        integrationId,
        agencyId,
        processed: succeeded + failed,
        total: properties.length,
      });
    }

    const completedAt = new Date();
    await this.redis.hset(`sync:job:${jobId}`, {
      status: 'completed',
      itemsSucceeded: succeeded.toString(),
      itemsFailed: failed.toString(),
      completedAt: completedAt.toISOString(),
    });
    await this.redis.del(`${this.SYNC_LOCK_PREFIX}:${integrationId}:${agencyId}`);

    await this.health.recordSyncAttempt(integrationId, agencyId, failed === 0, 0, succeeded, failed);

    await this.kafka.emit('integration.sync.completed', {
      jobId,
      integrationId,
      agencyId,
      direction,
      succeeded,
      failed,
      total: properties.length,
    });

    return this.getJob(jobId);
  }

  async syncLeads(integrationId: string, agencyId: string): Promise<SyncResult> {
    const adapter = this.registry.getAdapter(integrationId);
    const config = await this.getAgencyConfig(integrationId, agencyId);
    const startTime = Date.now();

    try {
      const rawLeads: PortalLead[] = await (adapter as any).fetchLeads?.(config) ?? [];
      let succeeded = 0;
      let failed = 0;
      const errors: Array<{ itemId: string; error: string }> = [];

      for (const rawLead of rawLeads) {
        try {
          const dedupKey = `${this.DEDUP_PREFIX}:lead:${integrationId}:${rawLead.externalId}`;
          const isDuplicate = await this.redis.set(dedupKey, '1', 'EX', 86400, 'NX');
          if (!isDuplicate) continue;

          const mapped = await this.leadMapper.mapPortalLead(rawLead, integrationId);
          const isDuplicateLead = await this.leadMapper.deduplicateLead(mapped, agencyId);
          if (isDuplicateLead) continue;

          await this.leadMapper.routeLead(mapped, agencyId);
          succeeded++;
        } catch (err) {
          failed++;
          errors.push({ itemId: rawLead.externalId, error: (err as Error).message });
        }
      }

      return {
        success: failed === 0,
        itemsProcessed: rawLeads.length,
        itemsSucceeded: succeeded,
        itemsFailed: failed,
        errors,
        duration: Date.now() - startTime,
      };
    } catch (err) {
      this.logger.error(`Lead sync failed for ${integrationId}:`, err);
      return {
        success: false,
        itemsProcessed: 0,
        itemsSucceeded: 0,
        itemsFailed: 1,
        errors: [{ itemId: 'batch', error: (err as Error).message }],
        duration: Date.now() - startTime,
      };
    }
  }

  async syncViewings(integrationId: string, agencyId: string): Promise<SyncResult> {
    const adapter = this.registry.getAdapter(integrationId);
    const config = await this.getAgencyConfig(integrationId, agencyId);
    const startTime = Date.now();

    try {
      const viewings = await (adapter as any).fetchViewings?.(config) ?? [];
      let succeeded = 0;
      let failed = 0;

      for (const viewing of viewings) {
        try {
          await this.kafka.emit('crm.viewing.synced', {
            agencyId,
            integrationId,
            externalId: viewing.externalId,
            data: viewing,
          });
          succeeded++;
        } catch {
          failed++;
        }
      }

      return {
        success: failed === 0,
        itemsProcessed: viewings.length,
        itemsSucceeded: succeeded,
        itemsFailed: failed,
        errors: [],
        duration: Date.now() - startTime,
      };
    } catch (err) {
      return {
        success: false,
        itemsProcessed: 0,
        itemsSucceeded: 0,
        itemsFailed: 1,
        errors: [{ itemId: 'batch', error: (err as Error).message }],
        duration: Date.now() - startTime,
      };
    }
  }

  async getLastSyncStatus(integrationId: string): Promise<Record<string, any>> {
    const keys = await this.redis.keys(`sync:job:${integrationId}:*`);
    if (keys.length === 0) {
      return { integrationId, lastSync: null, status: 'never_synced' };
    }

    const latestKey = keys.sort().pop()!;
    const jobData = await this.redis.hgetall(latestKey);
    return {
      integrationId,
      jobId: latestKey,
      status: jobData.status ?? 'unknown',
      itemsProcessed: parseInt(jobData.itemsProcessed ?? '0', 10),
      itemsSucceeded: parseInt(jobData.itemsSucceeded ?? '0', 10),
      itemsFailed: parseInt(jobData.itemsFailed ?? '0', 10),
      startedAt: jobData.startedAt,
      completedAt: jobData.completedAt,
    };
  }

  async retryFailedSyncs(integrationId: string, agencyId: string): Promise<SyncJob> {
    const keys = await this.redis.keys(`sync:job:${integrationId}:*`);
    const allErrors: Array<{ itemId: string; error: string }> = [];

    for (const key of keys) {
      const jobData = await this.redis.hgetall(key);
      if (jobData.status === 'failed' && jobData.errors) {
        try {
          const errors = JSON.parse(jobData.errors);
          allErrors.push(...errors);
        } catch { /* skip malformed */ }
      }
    }

    if (allErrors.length === 0) {
      return { id: `retry-${Date.now()}`, integrationId, agencyId, direction: 'outbound' as const, status: 'completed' as const, itemsTotal: 0, itemsProcessed: 0, itemsSucceeded: 0, itemsFailed: 0, errors: [], createdAt: new Date() };
    }

    this.logger.log(`Retrying ${allErrors.length} failed syncs for ${integrationId}`);
    return this.syncAllProperties(integrationId, agencyId, 'outbound');
  }

  async handleInboundLead(integrationId: string, agencyId: string, lead: PortalLead): Promise<void> {
    const dedupKey = `${this.DEDUP_PREFIX}:lead:${integrationId}:${lead.externalId}`;
    const isDuplicate = await this.redis.set(dedupKey, '1', 'EX', 86400, 'NX');
    if (!isDuplicate) return;

    const mapped = await this.leadMapper.mapPortalLead(lead, integrationId);
    const isDup = await this.leadMapper.deduplicateLead(mapped, agencyId);
    if (!isDup) {
      await this.leadMapper.routeLead(mapped, agencyId);
    }
  }

  private async getAgencyConfig(integrationId: string, agencyId: string): Promise<IntegrationConfig> {
    const connection = await this.agencyIntegrations.findOne({
      where: { agencyId, integrationId },
    });

    if (!connection || connection.status !== 'active') {
      throw new BadRequestException(`Integration '${integrationId}' is not connected for agency '${agencyId}'`);
    }

    const config = JSON.parse(connection.config ?? '{}');
    return {
      agencyId,
      integrationId,
      credentials: config.credentials ?? {},
      settings: config.settings ?? {},
      accessToken: config.oauth?.accessToken,
      refreshToken: config.oauth?.refreshToken,
      tokenExpiresAt: config.oauth?.expiresAt,
    };
  }

  private async createJob(
    jobId: string,
    integrationId: string,
    agencyId: string,
    direction: string,
    totalItems: number,
  ): Promise<void> {
    await this.redis.hset(`sync:job:${jobId}`, {
      integrationId,
      agencyId,
      direction,
      status: 'in_progress',
      itemsTotal: totalItems.toString(),
      itemsProcessed: '0',
      itemsSucceeded: '0',
      itemsFailed: '0',
      errors: '[]',
      startedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    await this.redis.expire(`sync:job:${jobId}`, 86400);
  }

  private async completeJob(
    jobId: string,
    processed: number,
    succeeded: number,
    failed: number,
  ): Promise<void> {
    await this.redis.hset(`sync:job:${jobId}`, {
      status: failed > 0 ? 'partial' : 'completed',
      itemsProcessed: processed.toString(),
      itemsSucceeded: succeeded.toString(),
      itemsFailed: failed.toString(),
      completedAt: new Date().toISOString(),
    });
  }

  private async getJob(jobId: string): Promise<SyncJob> {
    const data = await this.redis.hgetall(`sync:job:${jobId}`);
    return {
      id: jobId,
      integrationId: data.integrationId ?? '',
      agencyId: data.agencyId ?? '',
      direction: (data.direction as any) ?? 'outbound',
      status: (data.status as any) ?? 'queued',
      itemsTotal: parseInt(data.itemsTotal ?? '0', 10),
      itemsProcessed: parseInt(data.itemsProcessed ?? '0', 10),
      itemsSucceeded: parseInt(data.itemsSucceeded ?? '0', 10),
      itemsFailed: parseInt(data.itemsFailed ?? '0', 10),
      errors: data.errors ? JSON.parse(data.errors) : [],
      startedAt: data.startedAt ? new Date(data.startedAt) : undefined,
      completedAt: data.completedAt ? new Date(data.completedAt) : undefined,
      createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
    };
  }
}
