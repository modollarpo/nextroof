import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AgencyIntegration, Lead } from '../common/entities/entities';
import { IntegrationRegistryService } from './integration-registry.service';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { PortalLead } from './adapters/base.adapter';

interface IngestionResult {
  agencyId: string;
  portal: string;
  leadsFound: number;
  leadsCreated: number;
  leadsSkipped: number;
  errors: string[];
  timestamp: Date;
}

@Injectable()
export class PortalLeadIngestionService {
  private readonly logger = new Logger(PortalLeadIngestionService.name);

  constructor(
    @InjectRepository(AgencyIntegration) private integrationRepo: Repository<AgencyIntegration>,
    @InjectRepository(Lead) private leadRepo: Repository<Lead>,
    @InjectRedis() private redis: Redis,
    private registry: IntegrationRegistryService,
    private kafka: KafkaProducerService,
  ) {}

  /**
   * Cron: fetch leads from all connected portal adapters every 15 minutes.
   * Deduplicates by externalId to avoid creating duplicate CRM leads.
   */
  @Cron('0 */15 * * * *')
  async ingestPortalLeads(): Promise<IngestionResult[]> {
    this.logger.log('Starting portal lead ingestion cycle');

    // Find all active portal integrations
    const portalIntegrations = await this.integrationRepo.find({
      where: { status: 'active' },
    });

    // Filter to portal adapters only (integrationId starts with known portal IDs)
    const portalIds = ['rightmove', 'zoopla', 'onthemarket', 'primelocation', 'gumtree', 'openrent', 'spareroom'];
    const activePortals = portalIntegrations.filter(i => portalIds.includes(i.integrationId));

    if (activePortals.length === 0) {
      this.logger.debug('No active portal integrations found');
      return [];
    }

    const results: IngestionResult[] = [];

    for (const integration of activePortals) {
      try {
        const result = await this.ingestFromPortal(integration);
        results.push(result);
      } catch (err) {
        this.logger.error(`Lead ingestion failed for ${integration.integrationId}: ${err}`);
        results.push({
          agencyId: integration.agencyId,
          portal: integration.integrationId,
          leadsFound: 0,
          leadsCreated: 0,
          leadsSkipped: 0,
          errors: [(err as Error).message],
          timestamp: new Date(),
        });
      }
    }

    const totalCreated = results.reduce((sum, r) => sum + r.leadsCreated, 0);
    const totalFound = results.reduce((sum, r) => sum + r.leadsFound, 0);
    if (totalCreated > 0) {
      this.logger.log(`Portal lead ingestion complete: ${totalCreated} new leads from ${totalFound} found across ${results.length} portals`);
    }

    return results;
  }

  /**
   * Ingest leads from a single portal integration.
   */
  private async ingestFromPortal(integration: AgencyIntegration): Promise<IngestionResult> {
    const adapter = this.registry.getAdapter(integration.integrationId);
    if (!adapter) {
      return {
        agencyId: integration.agencyId,
        portal: integration.integrationId,
        leadsFound: 0,
        leadsCreated: 0,
        leadsSkipped: 0,
        errors: [`Adapter not found for ${integration.integrationId}`],
        timestamp: new Date(),
      };
    }

    // Check if adapter supports fetchLeads
    if (!('fetchLeads' in adapter) || typeof (adapter as any).fetchLeads !== 'function') {
      return {
        agencyId: integration.agencyId,
        portal: integration.integrationId,
        leadsFound: 0,
        leadsCreated: 0,
        leadsSkipped: 0,
        errors: [],
        timestamp: new Date(),
      };
    }

    // Parse config from JSON text field
    let configData: Record<string, any> = {};
    try {
      configData = integration.config ? JSON.parse(integration.config) : {};
    } catch {}

    const config = {
      agencyId: integration.agencyId,
      integrationId: integration.integrationId,
      credentials: configData.credentials ?? {},
      settings: configData.settings ?? {},
      accessToken: configData.accessToken,
      refreshToken: configData.refreshToken,
      tokenExpiresAt: configData.tokenExpiresAt,
    };

    const leads: PortalLead[] = await (adapter as any).fetchLeads(config);

    const result: IngestionResult = {
      agencyId: integration.agencyId,
      portal: integration.integrationId,
      leadsFound: leads.length,
      leadsCreated: 0,
      leadsSkipped: 0,
      errors: [],
      timestamp: new Date(),
    };

    for (const lead of leads) {
      try {
        // Deduplicate by externalId + agencyId
        const cacheKey = `lead:seen:${integration.agencyId}:${lead.portal}:${lead.externalId}`;
        const alreadySeen = await this.redis.get(cacheKey);
        if (alreadySeen) {
          result.leadsSkipped++;
          continue;
        }

        // Check if lead already exists by email + agencyId
        const existingLead = await this.leadRepo.findOne({
          where: {
            agencyId: integration.agencyId,
            email: lead.email,
          },
        });

        if (existingLead) {
          // Update existing lead with new interaction
          existingLead.lastContactAt = new Date();
          existingLead.metadata = {
            ...existingLead.metadata,
            [`portal_${lead.portal}_last_seen`]: new Date().toISOString(),
            [`portal_${lead.portal}_external_id`]: lead.externalId,
          };
          await this.leadRepo.save(existingLead);
          await this.redis.setex(cacheKey, 86400 * 7, '1');
          result.leadsSkipped++;
          continue;
        }

        // Create new CRM lead
        const newLead = this.leadRepo.create({
          agencyId: integration.agencyId,
          firstName: lead.firstName,
          lastName: lead.lastName,
          email: lead.email,
          phone: lead.phone,
          source: lead.portal,
          status: 'new',
          priority: lead.budget && lead.budget > 500000 ? 'high' : 'normal',
          notes: lead.message,
          budget: lead.budget,
          currency: lead.currency,
          propertyRef: lead.propertyRef,
          firstContactAt: lead.createdAt,
          lastContactAt: new Date(),
          metadata: {
            portal: lead.portal,
            externalId: lead.externalId,
            rawData: lead.metadata,
          },
        });

        await this.leadRepo.save(newLead);
        await this.redis.setex(cacheKey, 86400 * 7, '1');
        result.leadsCreated++;

        await this.kafka.emit('lead.created', {
          leadId: newLead.id,
          agencyId: integration.agencyId,
          source: lead.portal,
          name: `${lead.firstName} ${lead.lastName}`,
          email: lead.email,
        });
      } catch (err) {
        result.errors.push(`Failed to process lead ${lead.externalId}: ${(err as Error).message}`);
      }
    }

    return result;
  }

  /**
   * Manual trigger for lead ingestion (for a specific agency or all).
   */
  async triggerIngestion(agencyId?: string): Promise<IngestionResult[]> {
    if (agencyId) {
      const portalIds = ['rightmove', 'zoopla', 'onthemarket', 'primelocation', 'gumtree', 'openrent', 'spareroom'];
      const integrations = await this.integrationRepo.find({
        where: { agencyId, status: 'active' },
      });
      const activePortals = integrations.filter(i => portalIds.includes(i.integrationId));
      const results: IngestionResult[] = [];
      for (const integration of activePortals) {
        results.push(await this.ingestFromPortal(integration));
      }
      return results;
    }
    return this.ingestPortalLeads();
  }

  /**
   * Get ingestion stats for an agency.
   */
  async getIngestionStats(agencyId: string): Promise<{
    totalLeads: number;
    portalBreakdown: Record<string, number>;
  }> {
    const leads = await this.leadRepo.find({
      where: { agencyId },
      select: ['source', 'createdAt'],
    });

    const portalBreakdown: Record<string, number> = {};
    for (const lead of leads) {
      const source = lead.source ?? 'direct';
      portalBreakdown[source] = (portalBreakdown[source] ?? 0) + 1;
    }

    return {
      totalLeads: leads.length,
      portalBreakdown,
    };
  }
}
