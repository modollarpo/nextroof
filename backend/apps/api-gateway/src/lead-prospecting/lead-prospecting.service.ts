import {
  Injectable, NotFoundException, BadRequestException,
  Logger, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService, EVENT_TOPICS } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { Property } from '../common/entities/entities';
import {
  ProspectingList, ProspectingTarget, ProspectingOutreach,
} from './lead-prospecting.entity';
import {
  CreateProspectingListDto, RunProspectingDto, UpdateOutreachStatusDto,
  FilterProspectingTargetsDto, SendOutreachDto, BulkSendOutreachDto,
} from './dto';

@Injectable()
export class LeadProspectingService {
  private readonly logger = new Logger(LeadProspectingService.name);

  constructor(
    @InjectRepository(ProspectingList) private lists: Repository<ProspectingList>,
    @InjectRepository(ProspectingTarget) private targets: Repository<ProspectingTarget>,
    @InjectRepository(ProspectingOutreach) private outreach: Repository<ProspectingOutreach>,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // LISTS
  // ═══════════════════════════════════════════════════════════

  async createList(dto: CreateProspectingListDto, agencyId: string): Promise<ProspectingList> {
    const list = this.lists.create({
      ...dto,
      agencyId,
      status: 'draft',
      totalProperties: 0,
      matchedProperties: 0,
    });
    await this.lists.save(list);

    await this.kafka.emit('prospecting.list.created', {
      listId: list.id, agencyId, agentId: dto.agentId,
    });

    return list;
  }

  async getList(listId: string, agencyId: string): Promise<ProspectingList> {
    const list = await this.lists.findOne({
      where: { id: listId, agencyId },
      relations: ['targets'],
    });
    if (!list) throw new NotFoundException('Prospecting list not found');
    return list;
  }

  async getLists(
    agencyId: string,
    filters: { status?: string; page?: number; limit?: number } = {},
  ): Promise<{ results: ProspectingList[]; total: number }> {
    const { status, page = 1, limit = 50 } = filters;
    const where: any = { agencyId };
    if (status) where.status = status;

    const [results, total] = await this.lists.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { results, total };
  }

  // ═══════════════════════════════════════════════════════════
  // AI PROSPECTING
  // ═══════════════════════════════════════════════════════════

  async runProspecting(
    listId: string,
    dto: RunProspectingDto,
    agencyId: string,
  ): Promise<{ matched: number; total: number }> {
    const list = await this.lists.findOne({ where: { id: listId, agencyId } });
    if (!list) throw new NotFoundException('Prospecting list not found');
    if (list.status === 'running') throw new BadRequestException('Prospecting already in progress');

    await this.lists.update(listId, { status: 'running' });

    try {
      // 1. Find matching properties via PostgreSQL
      const query = this.properties.createQueryBuilder('p')
        .where('p.agencyId = :agencyId', { agencyId })
        .andWhere('p.status = :status', { status: 'published' });

      if (list.targetArea) {
        query.andWhere('LOWER(p.city) = LOWER(:area) OR LOWER(p.postcode) LIKE :areaLike', {
          area: list.targetArea,
          areaLike: `%${list.targetArea}%`,
        });
      }
      if (list.minPropertyValue) {
        query.andWhere('p.price >= :minPrice', { minPrice: list.minPropertyValue });
      }
      if (list.maxPropertyValue) {
        query.andWhere('p.price <= :maxPrice', { maxPrice: list.maxPropertyValue });
      }
      if (list.propertyTypes?.length) {
        query.andWhere('p.propertyType IN (:...types)', { types: list.propertyTypes });
      }

      const properties = await query.getMany();
      await this.lists.update(listId, { totalProperties: properties.length });

      // 2. Score each property with AI
      let matchedCount = 0;
      const BATCH_SIZE = 10;

      for (let i = 0; i < properties.length; i += BATCH_SIZE) {
        const batch = properties.slice(i, i + BATCH_SIZE);
        const scoreResults = await Promise.all(
          batch.map(property => this.scoreProperty(property, list)),
        );

        for (const result of scoreResults) {
          if (result.matchScore >= 50) {
            const existing = await this.targets.findOne({
              where: { listId, propertyId: result.propertyId },
            });
            if (!existing) {
              await this.targets.save(this.targets.create({
                listId,
                propertyId: result.propertyId,
                matchScore: result.matchScore,
                matchReasons: result.matchReasons,
                estimatedValue: result.estimatedValue,
                estimatedFee: result.estimatedFee,
                outreachStatus: 'not_contacted',
              }));
              matchedCount++;
            }
          }
        }
      }

      await this.lists.update(listId, {
        status: 'ready',
        matchedProperties: matchedCount,
        estimatedConversionRate: matchedCount > 0
          ? parseFloat(((matchedCount * 0.05) * 100).toFixed(2))
          : 0,
      });

      await this.kafka.emit(EVENT_TOPICS.CRM_LEAD_SCORED, {
        listId, agencyId,
        totalScanned: properties.length,
        matched: matchedCount,
      });

      return { matched: matchedCount, total: properties.length };
    } catch (err) {
      await this.lists.update(listId, { status: 'paused' });
      this.logger.error(`Prospecting run failed for list ${listId}: ${err}`);
      throw new BadRequestException('Prospecting run failed');
    }
  }

  private async scoreProperty(
    property: Property,
    list: ProspectingList,
  ): Promise<{
    propertyId: string;
    matchScore: number;
    matchReasons: string[];
    estimatedValue: number;
    estimatedFee: number;
  }> {
    const systemPrompt = `You are a real estate lead scoring AI. Analyse whether a property owner is likely to sell soon.
Return JSON: { "matchScore": number (0-100), "matchReasons": string[], "estimatedValue": number, "estimatedFee": number }
Score based on: property age, time since last sale, owner duration, market conditions, property condition signals.`;

    const userPrompt = `Property: ${property.addressLine1}, ${property.city} ${property.postcode}
Type: ${property.propertyType}, Bedrooms: ${property.bedrooms}, Price: ${property.currency} ${property.price}
Year Built: ${property.yearBuilt ?? 'Unknown'}, Status: ${property.status}
Target Area: ${list.targetArea}
Price Range: ${list.minPropertyValue ?? 'Any'} - ${list.maxPropertyValue ?? 'Any'}`;

    const result = await this.ai.generateJson<{
      matchScore: number;
      matchReasons: string[];
      estimatedValue: number;
      estimatedFee: number;
    }>([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    return {
      propertyId: property.id,
      matchScore: result?.matchScore ?? 0,
      matchReasons: result?.matchReasons ?? [],
      estimatedValue: result?.estimatedValue ?? Number(property.price),
      estimatedFee: result?.estimatedFee ?? 0,
    };
  }

  // ═══════════════════════════════════════════════════════════
  // OUTREACH
  // ═══════════════════════════════════════════════════════════

  async generateOutreach(
    targetId: string,
    channel: string,
    template?: string,
  ): Promise<{ subject: string; body: string }> {
    const target = await this.targets.findOne({
      where: { id: targetId },
      relations: ['list', 'property'],
    });
    if (!target) throw new NotFoundException('Prospecting target not found');

    const property = await this.properties.findOne({ where: { id: target.propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const channelTone: Record<string, string> = {
      email: 'professional yet warm email',
      sms: 'brief and friendly text message',
      whatsapp: 'casual and approachable WhatsApp message',
      letter: 'formal printed letter',
      phone: 'phone script notes',
    };

    const systemPrompt = `You are a real estate outreach specialist. Generate a personalised ${channelTone[channel] ?? 'message'} to a homeowner.
The message should reference the property, highlight market conditions, and gently suggest a conversation about selling.
Be respectful, not pushy. Keep it concise.
Return JSON: { "subject": string, "body": string }`;

    const userPrompt = `Property: ${property.addressLine1}, ${property.city}
Estimated Value: ${property.currency} ${property.price}
Match Score: ${target.matchScore}/100
Match Reasons: ${target.matchReasons?.join(', ') ?? 'Strong market position'}
${template ? `Template guidance: ${template}` : ''}`;

    const result = await this.ai.generateJson<{ subject: string; body: string }>([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    return result ?? { subject: '', body: '' };
  }

  async sendOutreach(
    targetId: string,
    dto: SendOutreachDto,
    agencyId: string,
  ): Promise<ProspectingOutreach> {
    const target = await this.targets.findOne({ where: { id: targetId } });
    if (!target) throw new NotFoundException('Prospecting target not found');

    const content = dto.customMessage
      ? { subject: dto.channel === 'email' ? 'Regarding your property' : '', body: dto.customMessage }
      : await this.generateOutreach(targetId, dto.channel, dto.templateId);

    const record = this.outreach.create({
      targetId,
      channel: dto.channel,
      direction: 'outbound',
      subject: content.subject,
      body: content.body,
      aiGenerated: !dto.customMessage,
      sentAt: dto.scheduleAt ? new Date(dto.scheduleAt) : new Date(),
      templateId: dto.templateId,
      metadata: { agencyId, scheduled: !!dto.scheduleAt },
    });
    await this.outreach.save(record);

    await this.targets.update(targetId, {
      outreachStatus: 'contacted',
      outreachChannel: dto.channel,
      lastContactedAt: new Date(),
      contactAttempts: () => 'contactAttempts + 1',
    });

    await this.kafka.emit('prospecting.outreach.sent', {
      targetId, channel: dto.channel, agencyId,
    });

    return record;
  }

  async bulkSendOutreach(
    listId: string,
    dto: BulkSendOutreachDto,
    agencyId: string,
  ): Promise<{ queued: number }> {
    const where: any = { listId, outreachStatus: 'not_contacted' };
    if (dto.minMatchScore !== undefined) {
      where.matchScore = MoreThanOrEqual(dto.minMatchScore);
    }

    const targets = await this.targets.find({ where });
    let queued = 0;

    for (const target of targets) {
      try {
        await this.sendOutreach(target.id, {
          channel: dto.channel,
          templateId: dto.templateId,
          customMessage: dto.customMessage,
          scheduleAt: dto.scheduleAt,
        }, agencyId);
        queued++;
      } catch (err) {
        this.logger.warn(`Failed to send outreach to target ${target.id}: ${err}`);
      }
    }

    await this.kafka.emit('prospecting.outreach.bulk_sent', {
      listId, agencyId, channel: dto.channel, queued,
    });

    return { queued };
  }

  async updateOutreachStatus(
    dto: UpdateOutreachStatusDto,
    agencyId: string,
  ): Promise<ProspectingTarget> {
    const target = await this.targets.findOne({ where: { id: dto.targetId } });
    if (!target) throw new NotFoundException('Prospecting target not found');

    await this.targets.update(dto.targetId, {
      outreachStatus: dto.status,
      notes: dto.notes ?? target.notes,
      lastContactedAt: new Date(),
    });

    await this.kafka.emit('prospecting.outreach.status_updated', {
      targetId: dto.targetId, status: dto.status, agencyId,
    });

    return this.targets.findOne({ where: { id: dto.targetId } }) as Promise<ProspectingTarget>;
  }

  // ═══════════════════════════════════════════════════════════
  // TARGETS
  // ═══════════════════════════════════════════════════════════

  async getTargets(
    filters: FilterProspectingTargetsDto,
    agencyId: string,
  ): Promise<{ results: ProspectingTarget[]; total: number }> {
    const { listId, outreachStatus, minMatchScore, maxMatchScore, sortBy, page = 1, limit = 50 } = filters;

    const qb = this.targets.createQueryBuilder('t')
      .leftJoinAndMapOne('t.property', Property, 'property', 'property.id = t."propertyId"::uuid')
      .leftJoinAndSelect('t.list', 'list')
      .where('list.agencyId = :agencyId', { agencyId });

    if (listId) qb.andWhere('t.listId = :listId', { listId });
    if (outreachStatus) qb.andWhere('t.outreachStatus = :outreachStatus', { outreachStatus });
    if (minMatchScore !== undefined) qb.andWhere('t.matchScore >= :minMatchScore', { minMatchScore });
    if (maxMatchScore !== undefined) qb.andWhere('t.matchScore <= :maxMatchScore', { maxMatchScore });

    const orderColumn = sortBy === 'score' ? 't.matchScore' : 't.createdAt';
    qb.orderBy(orderColumn, 'DESC');
    qb.skip((page - 1) * limit).take(limit);

    const [results, total] = await qb.getManyAndCount();
    return { results, total };
  }

  async getTarget(targetId: string, agencyId: string): Promise<ProspectingTarget> {
    const target = await this.targets.findOne({
      where: { id: targetId },
      relations: ['list'],
    });
    if (!target || !target.list || target.list.agencyId !== agencyId) {
      throw new NotFoundException('Prospecting target not found');
    }
    return target;
  }

  async rescoreTarget(targetId: string, agencyId: string): Promise<ProspectingTarget> {
    const target = await this.getTarget(targetId, agencyId);
    const property = await this.properties.findOne({ where: { id: target.propertyId } });
    if (!property) throw new NotFoundException('Property not found');
    const result = await this.scoreProperty(property, target.list);
    await this.targets.update(targetId, {
      matchScore: result.matchScore,
      matchReasons: result.matchReasons,
      estimatedValue: result.estimatedValue,
      estimatedFee: result.estimatedFee,
    });
    return this.getTarget(targetId, agencyId);
  }

  async analyzeArea(
    dto: { postcode: string; radius?: number },
    agencyId: string,
    userId: string,
  ): Promise<{ matched: number; total: number }> {
    const postcode = (dto.postcode || '').trim();
    if (!postcode) throw new BadRequestException('Postcode is required');
    const area = postcode.split(' ')[0];

    let list = await this.lists.findOne({
      where: { agencyId, targetArea: area, status: In(['draft', 'ready']) },
    });
    if (!list) {
      list = await this.createList({
        name: `Area Analysis ${area}`,
        targetArea: area,
        agentId: userId,
      } as CreateProspectingListDto, agencyId);
    }

    return this.runProspecting(list.id, { channels: ['email', 'sms'] } as RunProspectingDto, agencyId);
  }

  // ═══════════════════════════════════════════════════════════
  // ANALYTICS
  // ═══════════════════════════════════════════════════════════

  async getOutreachAnalytics(listId: string): Promise<any> {
    const [statusCounts, channelCounts, outreachTimeline] = await Promise.all([
      this.targets
        .createQueryBuilder('t')
        .select('t.outreachStatus', 'status')
        .addSelect('COUNT(*)::int', 'count')
        .where('t.listId = :listId', { listId })
        .groupBy('t.outreachStatus')
        .getRawMany(),

      this.outreach
        .createQueryBuilder('o')
        .innerJoin('o.target', 't', 't.listId = :listId', { listId })
        .select('o.channel', 'channel')
        .addSelect('COUNT(*)::int', 'count')
        .addSelect('COUNT(*) FILTER (WHERE o.openedAt IS NOT NULL)::int', 'opened')
        .addSelect('COUNT(*) FILTER (WHERE o.respondedAt IS NOT NULL)::int', 'responded')
        .groupBy('o.channel')
        .getRawMany(),

      this.outreach
        .createQueryBuilder('o')
        .innerJoin('o.target', 't', 't.listId = :listId', { listId })
        .select("DATE_TRUNC('day', o.sentAt)", 'day')
        .addSelect('COUNT(*)::int', 'sent')
        .addSelect('COUNT(*) FILTER (WHERE o.openedAt IS NOT NULL)::int', 'opened')
        .addSelect('COUNT(*) FILTER (WHERE o.respondedAt IS NOT NULL)::int', 'responded')
        .groupBy("DATE_TRUNC('day', o.sentAt)")
        .orderBy("DATE_TRUNC('day', o.sentAt)", 'ASC')
        .getRawMany(),
    ]);

    const totalTargets = statusCounts.reduce((sum, s) => sum + s.count, 0);
    const listed = statusCounts.find(s => s.status === 'listed')?.count ?? 0;

    return {
      funnel: {
        total: totalTargets,
        byStatus: statusCounts,
      },
      channels: channelCounts,
      timeline: outreachTimeline,
      conversionRate: totalTargets > 0
        ? parseFloat(((listed / totalTargets) * 100).toFixed(2))
        : 0,
    };
  }

  // ═══════════════════════════════════════════════════════════
  // PAUSE / RESUME
  // ═══════════════════════════════════════════════════════════

  async pauseList(listId: string, agencyId: string): Promise<ProspectingList> {
    const list = await this.lists.findOne({ where: { id: listId, agencyId } });
    if (!list) throw new NotFoundException('Prospecting list not found');
    if (!['ready', 'running'].includes(list.status)) {
      throw new BadRequestException('Cannot pause list in current status');
    }

    await this.lists.update(listId, { status: 'paused' });
    await this.kafka.emit('prospecting.list.paused', { listId, agencyId });

    return this.lists.findOne({ where: { id: listId } }) as Promise<ProspectingList>;
  }

  async resumeList(listId: string, agencyId: string): Promise<ProspectingList> {
    const list = await this.lists.findOne({ where: { id: listId, agencyId } });
    if (!list) throw new NotFoundException('Prospecting list not found');
    if (list.status !== 'paused') {
      throw new BadRequestException('Can only resume paused lists');
    }

    await this.lists.update(listId, { status: 'ready' });
    await this.kafka.emit('prospecting.list.resumed', { listId, agencyId });

    return this.lists.findOne({ where: { id: listId } }) as Promise<ProspectingList>;
  }

  // ═══════════════════════════════════════════════════════════
  // CRON: Weekly re-score stale targets
  // ═══════════════════════════════════════════════════════════

  @Cron('0 10 * * 1')
  async handleWeeklyRescore(): Promise<void> {
    this.logger.log('Running weekly prospecting re-score');

    const staleLists = await this.lists.find({
      where: { status: 'ready' },
    });

    for (const list of staleLists) {
      try {
        // Find targets not contacted in 30+ days
        const staleTargets = await this.targets
          .createQueryBuilder('t')
          .where('t.listId = :listId', { listId: list.id })
          .andWhere('t.outreachStatus = :status', { status: 'not_contacted' })
          .andWhere('t.createdAt < :cutoff', {
            cutoff: new Date(Date.now() - 30 * 86_400_000),
          })
          .getMany();

        for (const target of staleTargets) {
          const property = await this.properties.findOne({ where: { id: target.propertyId } });
          if (!property) continue;

          const rescore = await this.scoreProperty(property, list);
          await this.targets.update(target.id, {
            matchScore: rescore.matchScore,
            matchReasons: rescore.matchReasons,
            estimatedValue: rescore.estimatedValue,
            estimatedFee: rescore.estimatedFee,
          });
        }

        this.logger.log(`Re-scored ${staleTargets.length} targets for list ${list.id}`);
      } catch (err) {
        this.logger.error(`Re-score failed for list ${list.id}: ${err}`);
      }
    }
  }
}
