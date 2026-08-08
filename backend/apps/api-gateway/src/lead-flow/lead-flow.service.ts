import {
  Injectable, NotFoundException, BadRequestException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, MoreThanOrEqual, LessThanOrEqual, In } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService, EVENT_TOPICS } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { Lead } from '../common/entities/entities';
import {
  LeadFlowRule, LeadFlowExecution, LeadFlowAssignment,
  LeadFlowAutoResponse, LeadFlowSlaConfig,
} from './lead-flow.entity';
import {
  CreateLeadFlowRuleDto, UpdateLeadFlowRuleDto, TriggerLeadFlowDto,
  UpdateSlaConfigDto, FilterLeadFlowExecutionsDto, FilterLeadFlowAssignmentsDto,
} from './dto';

@Injectable()
export class LeadFlowService {
  private readonly logger = new Logger(LeadFlowService.name);

  constructor(
    @InjectRepository(LeadFlowRule) private rules: Repository<LeadFlowRule>,
    @InjectRepository(LeadFlowExecution) private executions: Repository<LeadFlowExecution>,
    @InjectRepository(LeadFlowAssignment) private assignments: Repository<LeadFlowAssignment>,
    @InjectRepository(LeadFlowAutoResponse) private autoResponses: Repository<LeadFlowAutoResponse>,
    @InjectRepository(LeadFlowSlaConfig) private slaConfigs: Repository<LeadFlowSlaConfig>,
    @InjectRepository(Lead) private leads: Repository<Lead>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // RULES
  // ═══════════════════════════════════════════════════════════

  async createRule(dto: CreateLeadFlowRuleDto, agencyId: string): Promise<LeadFlowRule> {
    const rule = this.rules.create({
      ...dto,
      agencyId,
      isActive: dto.isActive ?? true,
      conditions: dto.conditions ?? {},
      actions: dto.actions ?? {},
    });
    await this.rules.save(rule);

    await this.kafka.emit('lead_flow.rule.created', {
      ruleId: rule.id, agencyId, name: dto.name,
    });

    return rule;
  }

  async getRules(agencyId: string): Promise<LeadFlowRule[]> {
    return this.rules.find({
      where: { agencyId },
      order: { priority: 'ASC', createdAt: 'DESC' },
    });
  }

  async updateRule(
    ruleId: string,
    dto: UpdateLeadFlowRuleDto,
    agencyId: string,
  ): Promise<LeadFlowRule> {
    const rule = await this.rules.findOne({ where: { id: ruleId, agencyId } });
    if (!rule) throw new NotFoundException('Lead flow rule not found');

    await this.rules.update(ruleId, {
      ...dto,
      conditions: dto.conditions ?? rule.conditions,
      actions: dto.actions ?? rule.actions,
    });

    return this.rules.findOne({ where: { id: ruleId } }) as Promise<LeadFlowRule>;
  }

  async toggleRule(ruleId: string, agencyId: string): Promise<LeadFlowRule> {
    const rule = await this.rules.findOne({ where: { id: ruleId, agencyId } });
    if (!rule) throw new NotFoundException('Lead flow rule not found');

    await this.rules.update(ruleId, { isActive: !rule.isActive });

    await this.kafka.emit('lead_flow.rule.toggled', {
      ruleId, agencyId, isActive: !rule.isActive,
    });

    return this.rules.findOne({ where: { id: ruleId } }) as Promise<LeadFlowRule>;
  }

  async deleteRule(ruleId: string, agencyId: string): Promise<void> {
    const rule = await this.rules.findOne({ where: { id: ruleId, agencyId } });
    if (!rule) throw new NotFoundException('Lead flow rule not found');

    await this.rules.update(ruleId, { isActive: false });

    await this.kafka.emit('lead_flow.rule.deleted', {
      ruleId, agencyId,
    });
  }

  // ═══════════════════════════════════════════════════════════
  // FLOW TRIGGER
  // ═══════════════════════════════════════════════════════════

  async triggerFlow(triggerDto: TriggerLeadFlowDto, agencyId: string): Promise<{
    ruleMatched: string | null;
    actionsApplied: string[];
    slaDeadline: Date;
  }> {
    const startTime = Date.now();

    // Evaluate rules by priority
    const activeRules = await this.rules.find({
      where: { agencyId, isActive: true },
      order: { priority: 'ASC' },
    });

    let matchedRule: LeadFlowRule | null = null;

    for (const rule of activeRules) {
      if (this.evaluateConditions(rule.conditions, triggerDto)) {
        matchedRule = rule;
        break;
      }
    }

    const actionsApplied: string[] = [];
    let slaDeadline = new Date(Date.now() + 15 * 60 * 1000);

    if (matchedRule) {
      const slaConfig = await this.slaConfigs.findOne({ where: { agencyId } });
      const responseMinutes = slaConfig?.responseTimeMinutes ?? 15;
      slaDeadline = new Date(Date.now() + responseMinutes * 60_000);

      // Execute actions
      if (matchedRule.actions.autoResponse) {
        await this.executeAutoResponse(
          triggerDto.clientId ?? '',
          triggerDto.channel,
          matchedRule.actions,
          agencyId,
        );
        actionsApplied.push('auto_response');
      }

      if (matchedRule.actions.assignTo) {
        const assignment = await this.executeAssignment(
          triggerDto.clientId ?? '',
          matchedRule.actions.assignTo,
          slaDeadline,
          agencyId,
        );
        actionsApplied.push(`assigned_to_${assignment.agentId}`);
      }

      if (matchedRule.actions.score) {
        actionsApplied.push(`scored_${matchedRule.actions.score}`);
      }

      if (matchedRule.actions.tag) {
        actionsApplied.push(`tagged_${matchedRule.actions.tag}`);
      }

      // Record execution
      const responseTimeMs = Date.now() - startTime;
      await this.executions.save(this.executions.create({
        ruleId: matchedRule.id,
        leadId: triggerDto.clientId ?? '',
        actionsApplied,
        responseTimeMs,
        slaMet: responseTimeMs <= responseMinutes * 60_000,
      }));
    }

    await this.kafka.emit('lead_flow.triggered', {
      agencyId,
      source: triggerDto.source,
      channel: triggerDto.channel,
      ruleMatched: matchedRule?.id ?? null,
      actionsApplied,
      slaDeadline,
    });

    return { ruleMatched: matchedRule?.id ?? null, actionsApplied, slaDeadline };
  }

  private evaluateConditions(conditions: Record<string, any>, trigger: TriggerLeadFlowDto): boolean {
    if (!conditions || Object.keys(conditions).length === 0) return true;

    if (conditions.source && conditions.source !== trigger.source) return false;

    if (conditions.channel && conditions.channel !== trigger.channel) return false;

    if (conditions.propertyType && trigger.propertyId) {
      // Would need property lookup; simplified check
    }

    if (conditions.minBudget && trigger.payload?.budget) {
      if (trigger.payload.budget < conditions.minBudget) return false;
    }

    if (conditions.maxBudget && trigger.payload?.budget) {
      if (trigger.payload.budget > conditions.maxBudget) return false;
    }

    if (conditions.regionCode && trigger.payload?.regionCode) {
      if (conditions.regionCode !== trigger.payload.regionCode) return false;
    }

    if (conditions.timeOfDay) {
      const hour = new Date().getHours();
      if (conditions.timeOfDay === 'business' && (hour < 9 || hour > 17)) return false;
      if (conditions.timeOfDay === 'after_hours' && hour >= 9 && hour <= 17) return false;
    }

    return true;
  }

  private async executeAutoResponse(
    leadId: string,
    channel: string,
    actions: Record<string, any>,
    agencyId: string,
  ): Promise<void> {
    const channelTone: Record<string, string> = {
      email: 'professional email',
      sms: 'brief text message',
      whatsapp: 'friendly WhatsApp message',
    };

    const systemPrompt = `You are a real estate assistant. Generate a ${channelTone[channel] ?? 'message'} responding to a new lead inquiry.
Be prompt, professional, and helpful. Acknowledge their interest and offer next steps.
Return JSON: { "subject": string, "body": string }`;

    const userPrompt = `Lead source: ${actions.source ?? 'website'}
Channel: ${channel}
${actions.customContext ? `Context: ${actions.customContext}` : ''}`;

    const result = await this.ai.generateJson<{ subject: string; body: string }>([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ]);

    if (result) {
      await this.autoResponses.save(this.autoResponses.create({
        leadId,
        channel,
        subject: result.subject,
        body: result.body,
        aiGenerated: true,
        metadata: { agencyId, autoTriggered: true },
      }));
    }
  }

  private async executeAssignment(
    leadId: string,
    assignStrategy: string,
    slaDeadline: Date,
    agencyId: string,
  ): Promise<LeadFlowAssignment> {
    let agentId: string;

    if (assignStrategy === 'round_robin') {
      agentId = await this.getRoundRobinAgent(agencyId);
    } else if (assignStrategy === 'least_workload') {
      agentId = await this.getLeastWorkloadAgent(agencyId);
    } else {
      agentId = assignStrategy;
    }

    const assignment = this.assignments.create({
      leadId,
      agentId,
      slaDeadline,
      slaStatus: 'pending',
    });
    await this.assignments.save(assignment);

    return assignment;
  }

  private async getRoundRobinAgent(agencyId: string): Promise<string> {
    const key = `lead_flow:round_robin:${agencyId}`;
    const lastAgent = await this.redis.get(key);

    const qb = this.dataSource.query(`
      SELECT id FROM auth.users
      WHERE "agencyId" = $1 AND role = 'agent' AND "isActive" = true
      ORDER BY id
    `, [agencyId]);

    const agents: { id: string }[] = await qb;
    if (!agents.length) throw new BadRequestException('No active agents found');

    if (!lastAgent) {
      await this.redis.set(key, agents[0].id);
      return agents[0].id;
    }

    const lastIdx = agents.findIndex(a => a.id === lastAgent);
    const nextIdx = (lastIdx + 1) % agents.length;
    await this.redis.set(key, agents[nextIdx].id);
    return agents[nextIdx].id;
  }

  private async getLeastWorkloadAgent(agencyId: string): Promise<string> {
    const result: any[] = await this.dataSource.query(`
      SELECT u.id, COUNT(a.id)::int AS open_assignments
      FROM auth.users u
      LEFT JOIN crm.lead_flow_assignments a ON a."agentId" = u.id AND a."slaStatus" IN ('pending', 'breached')
      WHERE u."agencyId" = $1 AND u.role = 'agent' AND u."isActive" = true
      GROUP BY u.id
      ORDER BY open_assignments ASC
      LIMIT 1
    `, [agencyId]);

    if (!result.length) throw new BadRequestException('No active agents found');
    return result[0].id;
  }

  // ═══════════════════════════════════════════════════════════
  // ASSIGNMENTS
  // ═══════════════════════════════════════════════════════════

  async getAssignments(
    agencyId: string,
    filters: FilterLeadFlowAssignmentsDto,
  ): Promise<{ results: LeadFlowAssignment[]; total: number }> {
    const { slaStatus, agentId, page = 1, limit = 50 } = filters;

    const qb = this.assignments.createQueryBuilder('a')
      .leftJoinAndSelect('a.lead', 'lead')
      .where('lead.agencyId = :agencyId', { agencyId });

    if (slaStatus) qb.andWhere('a.slaStatus = :slaStatus', { slaStatus });
    if (agentId) qb.andWhere('a.agentId = :agentId', { agentId });

    qb.orderBy('a.assignedAt', 'DESC');
    qb.skip((page - 1) * limit).take(limit);

    const [results, total] = await qb.getManyAndCount();
    return { results, total };
  }

  async assignLead(
    leadId: string,
    agentId: string,
    agencyId: string,
  ): Promise<LeadFlowAssignment> {
    const lead = await this.leads.findOne({ where: { id: leadId, agencyId } });
    if (!lead) throw new NotFoundException('Lead not found');

    const slaConfig = await this.getSlaConfig(agencyId);
    const slaDeadline = new Date(Date.now() + (slaConfig.responseTimeMinutes || 15) * 60_000);

    const assignment = await this.assignments.save({
      leadId,
      agentId,
      assignedAt: new Date(),
      slaDeadline,
      slaStatus: 'pending',
      escalationLevel: 0,
    } as any);

    await this.leads.update(leadId, { agentId, stage: 'assigned' });

    await this.kafka.emit('lead_flow.assignment.created', {
      assignmentId: assignment.id, leadId, agentId, agencyId,
    });

    return assignment;
  }

  async acceptAssignment(assignmentId: string, agentId: string): Promise<LeadFlowAssignment> {
    const assignment = await this.assignments.findOne({ where: { id: assignmentId } });
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.agentId !== agentId) throw new BadRequestException('Not your assignment');
    if (assignment.acceptedAt) throw new BadRequestException('Already accepted');

    const responseTimeMs = Date.now() - new Date(assignment.assignedAt).getTime();
    const slaMet = new Date() <= new Date(assignment.slaDeadline);

    await this.assignments.update(assignmentId, {
      acceptedAt: new Date(),
      responseTimeMs,
      slaStatus: slaMet ? 'met' : 'breached',
    });

    await this.kafka.emit('lead_flow.assignment.accepted', {
      assignmentId, agentId, responseTimeMs, slaMet,
    });

    return this.assignments.findOne({ where: { id: assignmentId } }) as Promise<LeadFlowAssignment>;
  }

  async escalateAssignment(assignmentId: string): Promise<LeadFlowAssignment> {
    const assignment = await this.assignments.findOne({ where: { id: assignmentId } });
    if (!assignment) throw new NotFoundException('Assignment not found');

    const slaConfig = await this.slaConfigs.findOne({
      where: { agencyId: (await this.leads.findOne({ where: { id: assignment.leadId } }))?.agencyId ?? '' },
    });
    const maxEscalations = slaConfig?.maxEscalations ?? 3;

    if (assignment.escalationLevel >= maxEscalations) {
      throw new BadRequestException('Max escalations reached');
    }

    const nextAgent = await this.getLeastWorkloadAgent(
      (await this.leads.findOne({ where: { id: assignment.leadId } }))?.agencyId ?? '',
    );

    await this.assignments.update(assignmentId, {
      escalationLevel: assignment.escalationLevel + 1,
      agentId: nextAgent,
      slaStatus: 'escalated',
      slaDeadline: new Date(Date.now() + (slaConfig?.escalationTimeMinutes ?? 30) * 60_000),
      notes: `Escalated from ${assignment.agentId} to ${nextAgent}`,
    });

    await this.kafka.emit('lead_flow.assignment.escalated', {
      assignmentId, fromAgent: assignment.agentId, toAgent: nextAgent,
    });

    return this.assignments.findOne({ where: { id: assignmentId } }) as Promise<LeadFlowAssignment>;
  }

  // ═══════════════════════════════════════════════════════════
  // SLA CONFIG
  // ═══════════════════════════════════════════════════════════

  async getSlaConfig(agencyId: string): Promise<LeadFlowSlaConfig> {
    let config = await this.slaConfigs.findOne({ where: { agencyId } });
    if (!config) {
      config = this.slaConfigs.create({
        agencyId,
        responseTimeMinutes: 15,
        escalationTimeMinutes: 30,
        maxEscalations: 3,
        isActive: true,
      });
      await this.slaConfigs.save(config);
    }
    return config;
  }

  async updateSlaConfig(agencyId: string, dto: UpdateSlaConfigDto): Promise<LeadFlowSlaConfig> {
    let config = await this.slaConfigs.findOne({ where: { agencyId } });
    if (!config) {
      config = this.slaConfigs.create({ ...dto, agencyId, isActive: true });
    } else {
      await this.slaConfigs.update(config.id, dto);
    }
    await this.slaConfigs.save(config);

    await this.kafka.emit('lead_flow.sla.updated', {
      agencyId, config: dto,
    });

    return config;
  }

  // ═══════════════════════════════════════════════════════════
  // ANALYTICS
  // ═══════════════════════════════════════════════════════════

  async getFlowAnalytics(
    agencyId: string,
    dateRange?: { from?: string; to?: string },
  ): Promise<any> {
    const from = dateRange?.from ?? new Date(Date.now() - 30 * 86_400_000).toISOString();
    const to = dateRange?.to ?? new Date().toISOString();

    const [executionStats, slaStats, agentPerformance, channelStats] = await Promise.all([
      this.executions
        .createQueryBuilder('e')
        .innerJoin('e.rule', 'r', 'r.agencyId = :agencyId', { agencyId })
        .select('COUNT(*)::int', 'totalExecutions')
        .addSelect('AVG(e.responseTimeMs)::int', 'avgResponseTimeMs')
        .addSelect('COUNT(*) FILTER (WHERE e.slaMet = true)::int', 'slaMetCount')
        .addSelect('COUNT(*) FILTER (WHERE e.slaMet = false)::int', 'slaBreachedCount')
        .where('e.matchedAt BETWEEN :from AND :to', { from, to })
        .getRawOne(),

      this.assignments
        .createQueryBuilder('a')
        .innerJoin('a.lead', 'l', 'l.agencyId = :agencyId', { agencyId })
        .select('a.slaStatus', 'status')
        .addSelect('COUNT(*)::int', 'count')
        .where('a.assignedAt BETWEEN :from AND :to', { from, to })
        .groupBy('a.slaStatus')
        .getRawMany(),

      this.dataSource.query(`
        SELECT
          a."agentId" AS "agentId",
          COUNT(*)::int AS "totalAssigned",
          COUNT(*) FILTER (WHERE a."slaStatus" = 'met')::int AS "slaMet",
          COUNT(*) FILTER (WHERE a."acceptedAt" IS NOT NULL)::int AS "accepted",
          AVG(a."responseTimeMs")::int AS "avgResponseMs"
        FROM crm.lead_flow_assignments a
        INNER JOIN crm.leads l ON l.id = a."leadId"
        WHERE l."agencyId" = $1
          AND a."assignedAt" BETWEEN $2 AND $3
        GROUP BY a."agentId"
        ORDER BY "totalAssigned" DESC
      `, [agencyId, from, to]),

      this.autoResponses
        .createQueryBuilder('ar')
        .select('ar.channel', 'channel')
        .addSelect('COUNT(*)::int', 'count')
        .where('ar.sentAt BETWEEN :from AND :to', { from, to })
        .groupBy('ar.channel')
        .getRawMany(),
    ]);

    return {
      summary: {
        totalExecutions: executionStats?.totalExecutions ?? 0,
        avgResponseTimeMs: executionStats?.avgResponseTimeMs ?? 0,
        slaMetCount: executionStats?.slaMetCount ?? 0,
        slaBreachedCount: executionStats?.slaBreachedCount ?? 0,
        slaComplianceRate: (executionStats?.totalExecutions ?? 0) > 0
          ? parseFloat((((executionStats?.slaMetCount ?? 0) / executionStats.totalExecutions) * 100).toFixed(1))
          : 0,
      },
      slaBreakdown: slaStats,
      agentPerformance,
      channels: channelStats,
      dateRange: { from, to },
    };
  }

  // ═══════════════════════════════════════════════════════════
  // CRON: SLA breach check
  // ═══════════════════════════════════════════════════════════

  @Cron('*/5 * * * *')
  async handleSlaBreaches(): Promise<void> {
    const breached = await this.assignments.find({
      where: {
        slaStatus: 'pending',
        slaDeadline: LessThanOrEqual(new Date()),
      },
    });

    for (const assignment of breached) {
      await this.assignments.update(assignment.id, { slaStatus: 'breached' });

      await this.kafka.emit('lead_flow.sla.breached', {
        assignmentId: assignment.id,
        leadId: assignment.leadId,
        agentId: assignment.agentId,
        deadline: assignment.slaDeadline,
      });

      // Auto-escalate if under max level
      const slaConfig = await this.slaConfigs.findOne({
        where: { agencyId: (await this.leads.findOne({ where: { id: assignment.leadId } }))?.agencyId ?? '' },
      });
      if (assignment.escalationLevel < (slaConfig?.maxEscalations ?? 3)) {
        try {
          await this.escalateAssignment(assignment.id);
        } catch (err) {
          this.logger.warn(`Auto-escalation failed for ${assignment.id}: ${err}`);
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════
  // CRON: Daily analytics aggregation
  // ═══════════════════════════════════════════════════════════

  @Cron('0 2 * * *')
  async handleDailyAnalytics(): Promise<void> {
    this.logger.log('Running daily lead flow analytics aggregation');

    const agencies = await this.dataSource.query(`
      SELECT DISTINCT "agencyId" FROM crm.lead_flow_rules
    `);

    for (const { agency_id } of agencies) {
      try {
        const analytics = await this.getFlowAnalytics(agency_id, {
          from: new Date(Date.now() - 86_400_000).toISOString(),
          to: new Date().toISOString(),
        });

        const cacheKey = `lead_flow:analytics:daily:${agency_id}:${new Date().toISOString().slice(0, 10)}`;
        await this.redis.setex(cacheKey, 86_400 * 7, JSON.stringify(analytics));

        this.logger.log(`Daily analytics cached for agency ${agency_id}`);
      } catch (err) {
        this.logger.error(`Daily analytics failed for agency ${agency_id}: ${err}`);
      }
    }
  }
}
