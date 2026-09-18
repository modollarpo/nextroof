import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, UnauthorizedException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Not, IsNull, Between, In } from 'typeorm';
import * as crypto from 'crypto';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Lead, Client, Viewing, Offer, SaleProgression, Communication, Property, User } from '../common/entities/entities';

// ── DTOs ─────────────────────────────────────────────────────
export interface CreateLeadDto {
  clientId?: string;
  propertyId?: string;
  agentId: string;
  source: string;
  budget?: number;
  budgetCurrency?: string;
  notes?: string;
  tags?: string[];
}

export interface UpdateLeadDto {
  stage?: string;
  score?: number;
  notes?: string;
  tags?: string[];
  lostReason?: string;
}

export interface ScheduleViewingDto {
  leadId?: string;
  propertyId: string;
  agentId?: string;
  clientId?: string;
  scheduledAt?: Date;
  date?: string;
  time?: string;
  viewingType?: 'inPerson' | 'virtual';
  notes?: string;
  virtualUrl?: string;
}

export interface SubmitOfferDto {
  leadId?: string;
  propertyId: string;
  clientId?: string;
  amount: number;
  currency?: string;
  depositAmount?: number;
  conditions?: string[];
  expiresAt?: Date;
  financingType?: string;
  financing?: string;
  message?: string;
}

export interface CreateCommunicationDto {
  leadId?: string;
  clientId?: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'call' | 'note';
  direction: 'inbound' | 'outbound';
  subject?: string;
  body: string;
  threadId?: string;
  attachments?: string[];
}

export interface SaleProgressionUpdateDto {
  saleId: string;
  stage: string;
  notes?: string;
  completedChecks?: string[];
}

@Injectable()
export class CrmService {
  private readonly logger = new Logger(CrmService.name);

  constructor(
    @InjectRepository(Lead) private leads: Repository<any>,
    @InjectRepository(Client) private clients: Repository<any>,
    @InjectRepository(Viewing) private viewings: Repository<any>,
    @InjectRepository(Offer) private offers: Repository<any>,
    @InjectRepository(SaleProgression) private saleProgressions: Repository<any>,
    @InjectRepository(Communication) private communications: Repository<any>,
    @InjectRepository(Property) private properties: Repository<any>,
    @InjectRepository(User) private users: Repository<any>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private emitter: EventEmitter2,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // LEADS
  // ═══════════════════════════════════════════════════════════

  async createLead(dto: CreateLeadDto, agencyId: string): Promise<any> {
    const lead = this.leads.create({
      ...dto,
      agencyId,
      stage: 'new',
      score: 0,
      scoredAt: null,
    });
    await this.leads.save(lead);

    await this.kafka.emit('crm.lead.created', {
      leadId: lead.id,
      agencyId,
      agentId: dto.agentId,
      source: dto.source,
    });

    // Trigger async AI scoring if we have enough data
    if (dto.clientId && dto.propertyId) {
      this.emitter.emit('kiki.lead.score_requested', { leadId: lead.id });
    }

    return lead;
  }

  async getLead(leadId: string, agencyId: string): Promise<any> {
    const lead = await this.leads.findOne({
      where: { id: leadId, agencyId },
    });
    if (!lead) throw new NotFoundException('Lead not found');

    const [client, property, agent, viewings, offers] = await Promise.all([
      lead.clientId ? this.clients.findOne({ where: { id: lead.clientId } }) : null,
      lead.propertyId ? this.properties.findOne({ where: { id: lead.propertyId } }) : null,
      lead.agentId ? this.users.findOne({ where: { id: lead.agentId } }) : null,
      this.viewings.find({ where: { leadId: lead.id } }),
      this.offers.find({ where: { leadId: lead.id } }),
    ]);

    return { ...lead, client, property, agent, viewings, offers };
  }

  async getLeads(
    agencyId: string,
    filters: {
      stage?: string;
      agentId?: string;
      minScore?: number;
      stages?: string[];
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ results: any[]; total: number }> {
    const { stage, agentId, minScore, stages, page = 1, limit = 50 } = filters;

    const qb = this.leads
      .createQueryBuilder('l')
      .leftJoin(Client, 'client', 'client.id = l.clientId')
      .leftJoin(Property, 'property', 'property.id = l.propertyId')
      .leftJoin(User, 'agent', 'agent.id = l.agentId')
      .addSelect(['client.id', 'client.firstName', 'client.lastName', 'client.email', 'client.phone'])
      .addSelect(['property.id', 'property.addressLine1', 'property.city', 'property.postcode'])
      .addSelect(['agent.id', 'agent.firstName', 'agent.lastName', 'agent.email'])
      .where('l.agencyId = :agencyId', { agencyId });

    if (stage) qb.andWhere('l.stage = :stage', { stage });
    if (stages?.length) qb.andWhere('l.stage IN (:...stages)', { stages });
    if (agentId) qb.andWhere('l.agentId = :agentId', { agentId });
    if (minScore !== undefined) qb.andWhere('l.score >= :minScore', { minScore });

    qb.orderBy('l.score', 'DESC').addOrderBy('l.updatedAt', 'DESC');
    qb.skip((page - 1) * limit).take(limit);

    const [results, total] = await qb.getManyAndCount();
    return { results, total };
  }

  async updateLeadStage(
    leadId: string,
    stage: string,
    actorId: string,
    agencyId: string,
    extra: { lostReason?: string; notes?: string } = {},
  ): Promise<any> {
    const lead = await this.leads.findOne({ where: { id: leadId, agencyId } });
    if (!lead) throw new NotFoundException('Lead not found');

    const prevStage = lead.stage;

    const validTransitions: Record<string, string[]> = {
      new:         ['contacted', 'lost'],
      contacted:   ['qualified', 'lost'],
      qualified:   ['proposal', 'lost'],
      proposal:    ['negotiation', 'lost'],
      negotiation: ['won', 'lost'],
      won:         [],
      lost:        ['new'], // allow re-opening
    };

    if (!validTransitions[prevStage]?.includes(stage)) {
      throw new BadRequestException(
        `Cannot move lead from '${prevStage}' to '${stage}'`,
      );
    }

    await this.leads.update(leadId, {
      stage,
      ...(stage === 'won' ? { wonAt: new Date() } : {}),
      ...(stage === 'lost' ? { lostAt: new Date(), lostReason: extra.lostReason } : {}),
      ...(extra.notes ? { notes: extra.notes } : {}),
    });

    await this.kafka.emit('crm.lead.stage_changed', {
      leadId, agencyId, actorId,
      from: prevStage, to: stage,
      lostReason: extra.lostReason,
    });

    // Re-score on meaningful moves
    if (['qualified', 'proposal', 'negotiation'].includes(stage)) {
      this.emitter.emit('kiki.lead.score_requested', { leadId });
    }

    return this.getLead(leadId, agencyId);
  }

  async updateLead(leadId: string, dto: UpdateLeadDto, agencyId: string): Promise<any> {
    const lead = await this.leads.findOne({ where: { id: leadId, agencyId } });
    if (!lead) throw new NotFoundException();
    await this.leads.update(leadId, dto);
    return this.getLead(leadId, agencyId);
  }

  async addLeadNote(leadId: string, agencyId: string, content: string): Promise<any> {
    const lead = await this.leads.findOne({ where: { id: leadId, agencyId } });
    if (!lead) throw new NotFoundException('Lead not found');
    if (!content?.trim()) throw new BadRequestException('Note content is required');

    const existing = lead.notes?.trim() ? lead.notes : '';
    const note = `[${new Date().toISOString()}] ${content.trim()}`;
    await this.leads.update(leadId, { notes: existing ? `${existing}\n${note}` : note } as any);
    return this.getLead(leadId, agencyId);
  }

  async getPipelineStats(agencyId: string, agentId?: string): Promise<any> {
    const baseWhere: any = { agencyId };
    if (agentId) baseWhere.agentId = agentId;

    const [stageStats, recentActivity, conversionData] = await Promise.all([
      // Stage counts + total value
      this.dataSource.query(`
        SELECT
          l.stage,
          COUNT(l.id)::int AS count,
          COALESCE(SUM(p.price), 0)::numeric AS total_value,
          AVG(l.score)::numeric AS avg_score
        FROM crm.leads l
        LEFT JOIN crm.properties p ON p.id = l."propertyId"
        WHERE l."agencyId" = $1
          ${agentId ? 'AND l."agentId" = $2' : ''}
          AND l.stage NOT IN ('won','lost')
        GROUP BY l.stage
      `, agentId ? [agencyId, agentId] : [agencyId]),

      // Activity last 7 days
      this.dataSource.query(`
        SELECT
          DATE_TRUNC('day', "createdAt") AS day,
          COUNT(*)::int AS leads,
          stage
        FROM crm.leads
        WHERE "agencyId" = $1
          AND "createdAt" >= NOW() - INTERVAL '7 days'
        GROUP BY day, stage
        ORDER BY day ASC
      `, [agencyId]),

      // Won/lost + conversion rate
      this.dataSource.query(`
        SELECT
          COUNT(*) FILTER (WHERE stage = 'won')::int AS won,
          COUNT(*) FILTER (WHERE stage = 'lost')::int AS lost,
          COUNT(*) FILTER (WHERE stage NOT IN ('won','lost'))::int AS active,
          COUNT(*)::int AS total,
          AVG(CASE WHEN stage = 'won' THEN EXTRACT(EPOCH FROM ("wonAt" - "createdAt"))/86400 END)::numeric AS avg_days_to_close
        FROM crm.leads
        WHERE "agencyId" = $1
          AND "createdAt" >= NOW() - INTERVAL '90 days'
      `, [agencyId]),
    ]);

    const conv = conversionData[0];
    return {
      stages: stageStats,
      recentActivity,
      summary: {
        wonCount: conv.won,
        lostCount: conv.lost,
        activeCount: conv.active,
        totalCount: conv.total,
        conversionRate: conv.total > 0
          ? ((conv.won / conv.total) * 100).toFixed(1)
          : '0.0',
        avgDaysToClose: conv.avg_days_to_close
          ? parseFloat(conv.avg_days_to_close).toFixed(1)
          : null,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════
  // VIEWINGS
  // ═══════════════════════════════════════════════════════════

  /**
   * Self-service resolution for a buyer/tenant/landlord/investor:
   * guarantees a Client + Lead exist under the target (listing) agency
   * for the authenticated user, so the public property page can submit
   * offers / book viewings with just a propertyId.
   */
  private async resolveClientLead(
    property: any,
    targetAgencyId: string,
    userId: string,
    source: string,
    dto?: { leadId?: string; clientId?: string },
  ): Promise<{ clientId: string; leadId: string }> {
    let clientId = dto?.clientId;
    if (!clientId) {
      let client = await this.clients.findOne({ where: { agencyId: targetAgencyId, userId } });
      if (!client) {
        const user = await this.users.findOne({ where: { id: userId } });
        if (!user) throw new UnauthorizedException('Authenticated user not found');
        client = await this.clients.save(this.clients.create({
          agencyId: targetAgencyId,
          userId,
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          email: user.email,
          phone: user.phone ?? null,
        }));
      }
      clientId = client.id;
    }

    let leadId = dto?.leadId;
    if (!leadId) {
      let lead = await this.leads.findOne({
        where: {
          agencyId: targetAgencyId,
          clientId,
          propertyId: property.id,
          status: Not(In(['won', 'lost'])),
        },
      });
      if (!lead) {
        const client = await this.clients.findOne({ where: { id: clientId } });
        lead = await this.leads.save(this.leads.create({
          agencyId: targetAgencyId,
          agentId: property.agentId,
          clientId,
          propertyId: property.id,
          stage: 'new',
          status: 'new',
          source,
          firstName: client?.firstName,
          lastName: client?.lastName,
          email: client?.email,
          phone: client?.phone,
          propertyRef: property.externalRef,
          currency: property.currency,
        }));
        await this.kafka.emit('crm.lead.created', {
          leadId: lead.id,
          agencyId: targetAgencyId,
          agentId: property.agentId,
          source,
        });
      }
      leadId = lead.id;
    }

    return { clientId, leadId };
  }

  async scheduleViewing(dto: ScheduleViewingDto, agencyId: string, userId: string, role: string): Promise<any> {
    const property = await this.properties.findOne({ where: { id: dto.propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const agencyRoles = ['agent', 'property_manager', 'admin', 'super_admin'];
    const isAgency = agencyRoles.includes(role ?? '');
    // Self-service requesters belong to their own agency; the viewing must live
    // with the LISTING agency so its agents can action it.
    const targetAgencyId = isAgency ? agencyId : property.agencyId;

    const { clientId, leadId } = await this.resolveClientLead(
      property, targetAgencyId, userId, 'viewing', dto,
    );

    let scheduledAt = dto.scheduledAt;
    if (!scheduledAt) {
      if (!dto.date || !dto.time) {
        throw new BadRequestException('scheduledAt (or date + time) is required');
      }
      scheduledAt = new Date(`${dto.date}T${dto.time}`);
    }

    const agentId = dto.agentId ?? property.agentId;

    // Conflict check: agent already has a viewing within 90 minutes
    const conflict = await this.viewings
      .createQueryBuilder('v')
      .where('v.agentId = :agentId', { agentId })
      .andWhere('v.status != :cancelled', { cancelled: 'cancelled' })
      .andWhere(
        "v.scheduledAt BETWEEN :start AND :end",
        {
          start: new Date(new Date(scheduledAt).getTime() - 90 * 60_000),
          end:   new Date(new Date(scheduledAt).getTime() + 90 * 60_000),
        },
      )
      .getOne();

    if (conflict) {
      throw new BadRequestException(
        'Agent has another viewing within 90 minutes of this time',
      );
    }

    const viewing = this.viewings.create({
      agencyId: targetAgencyId,
      leadId,
      propertyId: dto.propertyId,
      clientId,
      agentId,
      scheduledAt,
      viewingType: dto.viewingType ?? 'inPerson',
      notes: dto.notes,
      virtualUrl: dto.virtualUrl,
      status: 'confirmed',
      reminderSent: false,
    });
    await this.viewings.save(viewing);

    await this.kafka.emit('crm.viewing.scheduled', {
      viewingId: viewing.id,
      agencyId: targetAgencyId,
      agentId,
      propertyId: dto.propertyId,
      scheduledAt,
    });

    return viewing;
  }

  async updateViewingStatus(
    viewingId: string,
    status: 'confirmed' | 'completed' | 'cancelled' | 'no_show',
    notes: string | undefined,
    agencyId: string,
  ): Promise<any> {
    const viewing = await this.viewings.findOne({ where: { id: viewingId, agencyId } });
    if (!viewing) throw new NotFoundException();

    await this.viewings.update(viewingId, {
      status,
      ...(status === 'completed' ? { completedAt: new Date() } : {}),
      ...(notes ? { notes } : {}),
    });

    await this.kafka.emit('crm.viewing.status_updated', {
      viewingId, agencyId, status,
      leadId: viewing.leadId,
    });

    return { ...viewing, status };
  }

  async getViewings(
    agencyId: string,
    filters: { agentId?: string; propertyId?: string; from?: Date; to?: Date; status?: string; limit?: number },
    requesterId?: string,
    role?: string,
  ): Promise<any[]> {
    const agencyRoles = ['agent', 'property_manager', 'admin', 'super_admin'];
    const params: any[] = [];
    let where = '';

    if (agencyRoles.includes(role ?? '')) {
      params.push(agencyId);
      where = 'v."agencyId" = $1';
    } else {
      params.push(requesterId);
      where = 'v."clientId" IN (SELECT c.id FROM crm.clients c WHERE c."userId" = $1)';
    }

    const isUndef = (v: unknown): boolean => v === undefined || v === null || v === '' || v === 'undefined';

    if (!isUndef(filters.agentId)) { params.push(filters.agentId); where += ` AND v."agentId" = $${params.length}`; }
    if (!isUndef(filters.propertyId)) { params.push(filters.propertyId); where += ` AND v."propertyId" = $${params.length}`; }
    if (!isUndef(filters.status)) { params.push(filters.status); where += ` AND v.status = $${params.length}`; }
    if (!isUndef(filters.from)) { params.push(filters.from); where += ` AND v."scheduledAt" >= $${params.length}`; }
    if (!isUndef(filters.to)) { params.push(filters.to); where += ` AND v."scheduledAt" <= $${params.length}`; }

    const limit = filters.limit || 50;
    params.push(limit);

    const rows = await this.dataSource.query(
      `SELECT v.*,
              json_build_object('id', p.id, 'addressLine1', p."addressLine1", 'city', p.city, 'postcode', p.postcode) AS property,
              json_build_object('id', l.id, 'name', TRIM(COALESCE(l."firstName", '') || ' ' || COALESCE(l."lastName", '')), 'email', l.email, 'phone', l.phone) AS lead
       FROM crm.viewings v
       LEFT JOIN crm.properties p ON p.id = v."propertyId"
       LEFT JOIN crm.leads l ON l.id = v."leadId"
       WHERE ${where}
       ORDER BY v."scheduledAt" ASC
       LIMIT $${params.length}`,
      params,
    );
    return rows;
  }

  // ═══════════════════════════════════════════════════════════
  // OFFERS
  // ═══════════════════════════════════════════════════════════

  async getOffers(
    agencyId: string,
    userId: string,
    role: string,
    filters: { status?: string; propertyId?: string; limit?: number } = {},
  ): Promise<{ results: any[] }> {
    const agencyRoles = ['agent', 'property_manager', 'admin', 'super_admin'];
    const params: any[] = [];
    let where = '';

    if (agencyRoles.includes(role)) {
      params.push(agencyId);
      where = 'o."agencyId" = $1';
    } else {
      params.push(userId);
      where = 'o."clientId" IN (SELECT c.id FROM crm.clients c WHERE c."userId" = $1)';
    }

    if (filters.status) { params.push(filters.status); where += ` AND o.status = $${params.length}`; }
    if (filters.propertyId) { params.push(filters.propertyId); where += ` AND o."propertyId" = $${params.length}`; }

    const limit = filters.limit || 50;
    params.push(limit);

    const rows = await this.dataSource.query(
      `SELECT o.*,
              json_build_object('id', p.id, 'addressLine1', p."addressLine1", 'city', p.city, 'postcode', p.postcode) AS property
       FROM crm.offers o
       LEFT JOIN crm.properties p ON p.id = o."propertyId"
       WHERE ${where}
       ORDER BY o."submittedAt" DESC
       LIMIT $${params.length}`,
      params,
    );
    return { results: rows };
  }

  async submitOffer(dto: SubmitOfferDto, agencyId: string, userId: string, role: string, userCurrency?: string): Promise<any> {
    const property = await this.properties.findOne({ where: { id: dto.propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const agencyRoles = ['agent', 'property_manager', 'admin', 'super_admin'];
    const isAgency = agencyRoles.includes(role ?? '');
    const targetAgencyId = isAgency ? agencyId : property.agencyId;

    // Cannot submit offer if property already has accepted offer
    const accepted = await this.offers.findOne({
      where: { propertyId: dto.propertyId, status: 'accepted' },
    });
    if (accepted) {
      throw new BadRequestException(
        'Property already has an accepted offer',
      );
    }

    const { clientId, leadId } = await this.resolveClientLead(
      property, targetAgencyId, userId, 'offer', dto,
    );

    const currency = dto.currency ?? userCurrency ?? property.currency ?? 'GBP';

    // Preserve the buyer's message on the lead (no message column on offers)
    if (dto.message) {
      const lead = await this.leads.findOne({ where: { id: leadId } });
      await this.leads.update(leadId, {
        notes: lead?.notes ? `${lead.notes}\n${dto.message}` : dto.message,
        lastContactAt: new Date(),
      });
    }

    const offer = this.offers.create({
      agencyId: targetAgencyId,
      leadId,
      propertyId: dto.propertyId,
      clientId,
      amount: dto.amount,
      currency,
      depositAmount: dto.depositAmount,
      conditions: dto.conditions,
      expiresAt: dto.expiresAt,
      financingType: dto.financingType ?? dto.financing,
      status: 'submitted',
      submittedAt: new Date(),
    });
    await this.offers.save(offer);

    await this.kafka.emit('crm.offer.submitted', {
      offerId: offer.id,
      agencyId: targetAgencyId,
      propertyId: dto.propertyId,
      amount: dto.amount,
      currency,
    });

    return offer;
  }

  async respondToOffer(
    offerId: string,
    response: 'accepted' | 'rejected' | 'countered',
    responderId: string,
    agencyId: string,
    counterAmount?: number,
  ): Promise<any> {
    const offer = await this.offers.findOne({ where: { id: offerId, agencyId } });
    if (!offer) throw new NotFoundException();
    if (!['submitted', 'countered'].includes(offer.status)) {
      throw new BadRequestException(`Cannot respond to offer in status '${offer.status}'`);
    }

    await this.offers.update(offerId, {
      status: response,
      respondedAt: new Date(),
      respondedBy: responderId,
      ...(response === 'countered' && counterAmount ? { counterAmount } : {}),
    });

    if (response === 'accepted') {
      // Update lead to won, property to under_offer
      await this.leads.update(offer.leadId, { stage: 'won', wonAt: new Date() });
      await this.properties.update(offer.propertyId, { status: 'under_offer' });

      await this.kafka.emit('crm.offer.accepted', {
        offerId, agencyId,
        propertyId: offer.propertyId,
        amount: offer.amount,
        buyerId: offer.clientId,
      });
    } else {
      await this.kafka.emit('crm.offer.responded', {
        offerId, agencyId, response,
        counterAmount,
      });
    }

    return this.offers.findOne({ where: { id: offerId } });
  }

  // ═══════════════════════════════════════════════════════════
  // SALE PROGRESSION
  // ═══════════════════════════════════════════════════════════

  async createSaleProgression(offerId: string, agencyId: string): Promise<any> {
    const offer = await this.offers.findOne({ where: { id: offerId, agencyId, status: 'accepted' } });
    if (!offer) throw new NotFoundException('Accepted offer not found');

    const existing = await this.saleProgressions.findOne({ where: { offerId } });
    if (existing) return existing;

    const progression = this.saleProgressions.create({
      offerId,
      agencyId,
      propertyId: offer.propertyId,
      buyerId: offer.clientId,
      stage: 'memorandum_of_sale',
      checks: {
        memorandum_of_sale: false,
        solicitors_instructed: false,
        searches_ordered: false,
        mortgage_offer: false,
        survey_booked: false,
        survey_complete: false,
        enquiries_raised: false,
        enquiries_satisfied: false,
        exchange_ready: false,
        exchanged: false,
        completion_date_set: false,
        completed: false,
      },
    });
    await this.saleProgressions.save(progression);

    await this.kafka.emit('crm.sale_progression.created', {
      progressionId: progression.id,
      offerId, agencyId,
    });

    return progression;
  }

  async updateSaleProgression(dto: SaleProgressionUpdateDto, agencyId: string): Promise<any> {
    const prog = await this.saleProgressions.findOne({
      where: { id: dto.saleId, agencyId },
    });
    if (!prog) throw new NotFoundException();

    const updatedChecks = { ...prog.checks };
    if (dto.completedChecks) {
      dto.completedChecks.forEach(c => { updatedChecks[c] = true; });
    }

    await this.saleProgressions.update(dto.saleId, {
      stage: dto.stage ?? prog.stage,
      notes: dto.notes,
      checks: updatedChecks,
      ...(dto.stage === 'completed' ? { completedAt: new Date() } : {}),
    });

    await this.kafka.emit('crm.sale_progression.updated', {
      progressionId: dto.saleId,
      agencyId, stage: dto.stage,
    });

    return this.saleProgressions.findOne({ where: { id: dto.saleId } });
  }

  // ═══════════════════════════════════════════════════════════
  // COMMUNICATIONS
  // ═══════════════════════════════════════════════════════════

  async createCommunication(
    dto: CreateCommunicationDto,
    senderId: string,
    agencyId: string,
  ): Promise<any> {
    const comm = this.communications.create({
      ...dto,
      senderId,
      agencyId,
      threadId: dto.threadId ?? crypto.randomUUID(),
      sentAt: new Date(),
    });
    await this.communications.save(comm);

    await this.kafka.emit('crm.communication.sent', {
      commId: comm.id,
      agencyId, channel: dto.channel,
      leadId: dto.leadId,
    });

    return comm;
  }

  async getThreadMessages(threadId: string, agencyId: string): Promise<any[]> {
    return this.communications.find({
      where: { threadId, agencyId },
      order: { sentAt: 'ASC' },
    });
  }

  // ═══════════════════════════════════════════════════════════
  // CLIENTS (KYC)
  // ═══════════════════════════════════════════════════════════

  async getClient(clientId: string, agencyId: string): Promise<any> {
    const client = await this.clients.findOne({ where: { id: clientId, agencyId } });
    if (!client) throw new NotFoundException('Client not found');
    return client;
  }

  async updateKycStatus(
    clientId: string,
    status: 'pending' | 'submitted' | 'approved' | 'rejected' | 'expired',
    tier: number,
    agencyId: string,
  ): Promise<any> {
    const client = await this.clients.findOne({ where: { id: clientId, agencyId } });
    if (!client) throw new NotFoundException();

    await this.clients.update(clientId, {
      kycStatus: status,
      kycTier: tier,
      ...(status === 'approved' ? { kycApprovedAt: new Date() } : {}),
    });

    await this.kafka.emit('crm.client.kyc_updated', {
      clientId, agencyId, status, tier,
    });

    return { ...client, kycStatus: status, kycTier: tier };
  }

  // ═══════════════════════════════════════════════════════════
  // DASHBOARD AGGREGATES
  // ═══════════════════════════════════════════════════════════

  async getDashboard(agencyId: string, agentId?: string): Promise<any> {
    const cacheKey = `crm:dashboard:${agencyId}:${agentId ?? 'all'}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const where: any = { agencyId };
    if (agentId) where.agentId = agentId;

    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const todayEnd   = new Date(now); todayEnd.setHours(23, 59, 59, 999);
    const weekAgo    = new Date(now.getTime() - 7 * 86_400_000);

    const [
      hotLeads,
      todayViewings,
      pendingOffers,
      newLeadsThisWeek,
      pipeline,
    ] = await Promise.all([
      this.leads.count({ where: { ...where, score: 70, stage: Not(In(['won', 'lost'])) } }),
      this.viewings.count({ where: { ...where, status: 'scheduled', scheduledAt: Between(todayStart, todayEnd) } }),
      this.offers.count({ where: { ...where, status: 'submitted' } }),
      this.leads.count({ where: { ...where, createdAt: Between(weekAgo, now) } }),
      this.getPipelineStats(agencyId, agentId),
    ]);

    const result = {
      hotLeads, todayViewings, pendingOffers, newLeadsThisWeek,
      pipeline,
      generatedAt: new Date().toISOString(),
    };

    await this.redis.setex(cacheKey, 120, JSON.stringify(result)); // 2 min cache
    return result;
  }
}
