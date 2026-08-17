import {
  Injectable, NotFoundException, BadRequestException,
  ConflictException, ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, Between, MoreThanOrEqual } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Tenancy, TenancyTenant, RentScheduleEntry, MaintenanceRequest } from '../common/entities/entities';

export interface CreateTenancyDto {
  propertyId: string;
  agencyId: string;
  agentId: string;
  landlordId: string;
  tenants: Array<{ userId: string; isPrimary: boolean }>;
  startDate: Date;
  endDate?: Date;
  monthlyRent: number;
  currency: string;
  depositAmount: number;
  depositScheme?: string;
  rentFrequency: 'weekly' | 'fortnightly' | 'monthly' | 'quarterly';
  rentDueDay: number; // 1–28
  contractId?: string;
  regionCode: string;
  notes?: string;
}

export interface RaiseMaintenance {
  tenancyId: string;
  title: string;
  description: string;
  category: 'plumbing' | 'electrical' | 'heating' | 'structural' | 'appliance' | 'other';
  urgency: 'emergency' | 'urgent' | 'routine';
  photos?: string[];
  reportedByTenantId: string;
}

@Injectable()
export class TenanciesService {
  private readonly logger = new Logger(TenanciesService.name);

  constructor(
    @InjectRepository(Tenancy) private tenancies: Repository<any>,
    @InjectRepository(TenancyTenant) private tenants: Repository<any>,
    @InjectRepository(RentScheduleEntry) private rentSchedule: Repository<any>,
    @InjectRepository(MaintenanceRequest) private maintenance: Repository<any>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private emitter: EventEmitter2,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // TENANCY LIFECYCLE
  // ═══════════════════════════════════════════════════════════

  async createTenancy(dto: CreateTenancyDto): Promise<any> {
    // Check no active tenancy already exists for property
    const existing = await this.tenancies.findOne({
      where: { propertyId: dto.propertyId, status: 'active' },
    });
    if (existing) {
      throw new ConflictException('Property already has an active tenancy');
    }

    const tenancy = this.tenancies.create({
      ...dto,
      status: 'pending',
      tenancyType: (dto as any).tenancyType ?? 'assured_shorthold',
      noticePeriodDays: (dto as any).noticePeriodDays ?? 30,
      arrearsBalance: 0,
      arrearsDays: 0,
      openBankingDataUsed: false,
    });
    await this.tenancies.save(tenancy);

    // Create tenant records
    for (const t of dto.tenants) {
      await this.tenants.save({
        tenancyId: tenancy.id,
        userId: t.userId,
        isPrimary: t.isPrimary,
        status: 'invited',
      });
    }

    await this.kafka.emit('tenancy.created', {
      tenancyId: tenancy.id,
      agencyId: dto.agencyId,
      propertyId: dto.propertyId,
    });

    return this.getTenancy(tenancy.id);
  }

  async activateTenancy(tenancyId: string, agencyId: string): Promise<any> {
    const tenancy = await this.tenancies.findOne({ where: { id: tenancyId, agencyId } });
    if (!tenancy) throw new NotFoundException();
    if (tenancy.status !== 'pending') {
      throw new BadRequestException(`Cannot activate tenancy in status '${tenancy.status}'`);
    }
    if (!tenancy.depositPaid) {
      throw new BadRequestException('Deposit must be paid before activation');
    }
    if (!tenancy.contractId) {
      throw new BadRequestException('Signed contract required before activation');
    }

    // Generate rent schedule
    const schedule = this.generateRentSchedule(tenancy);

    await this.dataSource.transaction(async (em) => {
      await em.update('tenancy.tenancies', tenancyId, {
        status: 'active',
      });
      for (const entry of schedule) {
        await em.save('tenancy.rent_schedule', entry);
      }
    });

    await this.kafka.emit('tenancy.activated', {
      tenancyId,
      agencyId,
      propertyId: tenancy.propertyId,
      landlordId: tenancy.landlordId,
      monthlyRent: tenancy.monthlyRent,
      currency: tenancy.currency,
      scheduleCount: schedule.length,
    });

    return this.getTenancy(tenancyId);
  }

  async endTenancy(
    tenancyId: string,
    endDate: Date,
    reason: string,
    agencyId: string,
  ): Promise<any> {
    const tenancy = await this.tenancies.findOne({ where: { id: tenancyId, agencyId } });
    if (!tenancy) throw new NotFoundException();
    if (tenancy.status !== 'active') {
      throw new BadRequestException('Tenancy is not active');
    }

    await this.tenancies.update(tenancyId, {
      status: 'ended',
      endDate,
    });

    // Cancel outstanding rent schedule entries
    await this.rentSchedule.update(
      { tenancyId, status: 'pending', dueDate: Between(new Date(), endDate) },
      { status: 'cancelled' },
    );

    await this.kafka.emit('tenancy.ended', {
      tenancyId, agencyId,
      propertyId: tenancy.propertyId,
      endDate, reason,
    });

    return this.getTenancy(tenancyId);
  }

  async raiseRent(
    tenancyId: string,
    dto: { newRent: number; effectiveDate?: string; reason?: string },
    agencyId: string,
  ): Promise<any> {
    const tenancy = await this.tenancies.findOne({ where: { id: tenancyId, agencyId } });
    if (!tenancy) throw new NotFoundException();
    if (tenancy.status !== 'active') {
      throw new BadRequestException(`Cannot change rent on a tenancy in status '${tenancy.status}'`);
    }
    const oldRent = Number(tenancy.monthlyRent ?? tenancy.rentAmount ?? 0);
    const newRent = Number(dto.newRent);
    if (!newRent || newRent <= 0 || Number.isNaN(newRent)) {
      throw new BadRequestException('New rent must be a positive number');
    }
    const effective = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();

    await this.dataSource.transaction(async (em) => {
      await em.update('tenancy.tenancies', tenancyId, {
        rentAmount: newRent,
        notes: dto.reason
          ? `${tenancy.notes ? tenancy.notes + '\n' : ''}[${effective.toISOString().slice(0, 10)}] Rent raised from ${oldRent} to ${newRent}: ${dto.reason}`
          : tenancy.notes,
      });

      // Apply the new amount to upcoming unpaid schedule entries
      const upcoming: any[] = await em.find('tenancy.rent_schedule', {
        where: { tenancyId, status: 'pending', dueDate: MoreThanOrEqual(effective) },
      });
      for (const entry of upcoming) {
        await em.update('tenancy.rent_schedule', entry.id, { amount: newRent });
      }
    });

    await this.kafka.emit('tenancy.rent.changed', {
      tenancyId,
      agencyId,
      propertyId: tenancy.propertyId,
      oldRent,
      newRent,
      currency: tenancy.currency,
      effectiveDate: effective,
      reason: dto.reason,
    });

    return this.getTenancy(tenancyId);
  }

  // ═══════════════════════════════════════════════════════════
  // RENT SCHEDULE
  // ═══════════════════════════════════════════════════════════

  private generateRentSchedule(tenancy: any): any[] {
    const entries: any[] = [];
    const start = new Date(tenancy.startDate);
    const end = tenancy.endDate ? new Date(tenancy.endDate) : null;
    const maxMonths = 24; // generate up to 24 months ahead

    let current = new Date(start);
    let month = 0;

    while (month < maxMonths) {
      const dueDate = new Date(current.getFullYear(), current.getMonth(), tenancy.rentDueDay);
      if (dueDate < start) {
        // First payment: next month
        dueDate.setMonth(dueDate.getMonth() + 1);
      }
      if (end && dueDate > end) break;

      entries.push({
        tenancyId: tenancy.id,
        agencyId: tenancy.agencyId,
        propertyId: tenancy.propertyId,
        dueDate,
        amount: tenancy.monthlyRent,
        currency: tenancy.currency,
        status: 'pending',
        lateFeesApplied: false,
      });

      current.setMonth(current.getMonth() + 1);
      month++;
    }

    return entries;
  }

  async getRentSchedule(tenancyId: string, userId: string): Promise<any[]> {
    // Verify user is party to tenancy
    const isTenant = await this.tenants.findOne({ where: { tenancyId, userId } });
    const tenancy = await this.tenancies.findOne({ where: { id: tenancyId } });
    if (!isTenant && tenancy?.landlordId !== userId && tenancy?.agentId !== userId) {
      throw new NotFoundException('Tenancy not found or access denied');
    }

    return this.rentSchedule.find({
      where: { tenancyId },
      order: { dueDate: 'ASC' },
    });
  }

  async recordRentPayment(
    scheduleEntryId: string,
    transactionId: string,
    agencyId: string,
  ): Promise<void> {
    const entry = await this.rentSchedule.findOne({ where: { id: scheduleEntryId } });
    if (!entry) throw new NotFoundException();

    await this.rentSchedule.update(scheduleEntryId, {
      status: 'paid',
      paidAt: new Date(),
      transactionId,
    });

    await this.kafka.emit('tenancy.rent.paid', {
      scheduleEntryId,
      tenancyId: entry.tenancyId,
      amount: entry.amount,
      currency: entry.currency,
      transactionId,
    });
  }

  async markRentArrears(scheduleEntryId: string): Promise<void> {
    const entry = await this.rentSchedule.findOne({ where: { id: scheduleEntryId } });
    if (!entry) return;

    const daysLate = Math.floor(
      (Date.now() - new Date(entry.dueDate).getTime()) / 86_400_000,
    );

    await this.rentSchedule.update(scheduleEntryId, {
      status: 'late',
    });

    await this.kafka.emit('tenancy.rent.late', {
      scheduleEntryId,
      tenancyId: entry.tenancyId,
      daysLate,
      amount: entry.amount,
    });
  }

  // ═══════════════════════════════════════════════════════════
  // MAINTENANCE
  // ═══════════════════════════════════════════════════════════

  /** Called by tenant — auto-resolves their active tenancy from userId */
  async raiseMaintenanceForUser(userId: string, dto: any, agencyId: string): Promise<any> {
    // Find the user's active tenancy via TenancyTenant join
    const tt = await this.tenants.findOne({
      where: { userId, status: 'active' } as any,
    });
    if (!tt) throw new NotFoundException('No active tenancy found for this user');
    return this.raiseMaintenance({
      ...dto,
      tenancyId:           (tt as any).tenancyId,
      reportedByTenantId:  userId,
    }, agencyId);
  }

  async raiseMaintenance(dto: RaiseMaintenance, agencyId: string): Promise<any> {
    const tenancy = await this.tenancies.findOne({
      where: { id: dto.tenancyId, agencyId },
    });

    // Verify reporter is a tenant
    const isTenant = await this.tenants.findOne({
      where: { tenancyId: dto.tenancyId, userId: dto.reportedByTenantId },
    });
    if (!isTenant) throw new BadRequestException('Only tenants can raise maintenance');

    const request = this.maintenance.create({
      ...dto,
      agencyId,
      propertyId: tenancy.propertyId,
      status: 'open',
      priority: dto.urgency,
    });
    await this.maintenance.save(request);

    await this.kafka.emit('tenancy.maintenance.raised', {
      requestId: request.id,
      tenancyId: dto.tenancyId,
      agencyId,
      urgency: dto.urgency,
      category: dto.category,
    });

    // Emergency: also fire alert
    if (dto.urgency === 'emergency') {
      this.emitter.emit('notifications.maintenance.emergency', {
        requestId: request.id,
        agencyId,
        agentId: tenancy.agentId,
        landlordId: tenancy.landlordId,
      });
    }

    return request;
  }

  async updateMaintenanceStatus(
    requestId: string,
    status: 'acknowledged' | 'scheduled' | 'in_progress' | 'completed' | 'closed',
    notes: string | undefined,
    agencyId: string,
  ): Promise<any> {
    const req = await this.maintenance.findOne({ where: { id: requestId, agencyId } });
    if (!req) throw new NotFoundException();

    await this.maintenance.update(requestId, {
      status,
      ...(notes ? { notes } : {}),
      ...(status === 'completed' ? { completedAt: new Date() } : {}),
    });

    await this.kafka.emit('tenancy.maintenance.updated', {
      requestId, agencyId, status,
    });

    return { ...req, status };
  }

  async getMaintenanceRequests(
    agencyId: string,
    filters: { propertyId?: string; status?: string; urgency?: string },
  ): Promise<any[]> {
    const where: any = { agencyId };
    if (filters.propertyId) where.propertyId = filters.propertyId;
    if (filters.status) where.status = filters.status;
    if (filters.urgency) where.urgency = filters.urgency;

    return this.maintenance.find({
      where,
      order: {
        urgency: 'ASC', // emergency first
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Tenant/landlord-scoped maintenance requests resolved from their own
   * tenancies (via TenancyTenant join for tenants, landlordId for landlords).
   */
  async getMaintenanceRequestsForUser(userId: string, role: string): Promise<any[]> {
    const tenancies = await this.getTenanciesForUser(userId, role);
    const ids = tenancies.map((t: any) => t.id);
    if (!ids.length) return [];

    return this.maintenance.find({
      where: ids.map(id => ({ tenancyId: id })),
      order: { urgency: 'ASC', createdAt: 'DESC' },
    });
  }

  // ═══════════════════════════════════════════════════════════
  // SCHEDULED JOBS
  // ═══════════════════════════════════════════════════════════

  @Cron(CronExpression.EVERY_DAY_AT_8AM)
  async checkRentReminders(): Promise<void> {
    const threeDaysFromNow = new Date(Date.now() + 3 * 86_400_000);
    const today = new Date();

    const upcoming = await this.rentSchedule.find({
      where: { status: 'pending', dueDate: Between(today, threeDaysFromNow) },
      relations: ['tenancy'],
    });

    for (const entry of upcoming) {
      await this.kafka.emit('tenancy.rent.due_soon', {
        scheduleEntryId: entry.id,
        tenancyId: entry.tenancyId,
        dueDate: entry.dueDate,
        amount: entry.amount,
        currency: entry.currency,
      });
    }

    this.logger.log(`Sent ${upcoming.length} rent reminders`);
  }

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkArrearsAndMark(): Promise<void> {
    const yesterday = new Date(Date.now() - 86_400_000);

    const overdue = await this.rentSchedule.find({
      where: { status: 'pending' },
    });

    const actuallyOverdue = overdue.filter(
      e => new Date(e.dueDate) < yesterday,
    );

    for (const entry of actuallyOverdue) {
      await this.markRentArrears(entry.id);
      // Trigger Kiki arrears prediction
      this.emitter.emit('kiki.arrears.predict', { tenancyId: entry.tenancyId });
    }

    if (actuallyOverdue.length > 0) {
      this.logger.warn(`Marked ${actuallyOverdue.length} rent entries as late`);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // GETTERS
  // ═══════════════════════════════════════════════════════════

  async getTenancy(tenancyId: string, userId?: string, role?: string): Promise<any> {
    const tenancy = await this.tenancies.findOne({
      where: { id: tenancyId },
      relations: ['tenants'],
    });
    if (!tenancy) throw new NotFoundException();

    // Non-agency roles must be party to the tenancy
    if (
      userId && role &&
      !['agent', 'property_manager', 'admin', 'super_admin'].includes(role)
    ) {
      if (role === 'tenant') {
        const tt = await this.tenants.findOne({ where: { tenancyId, userId } });
        if (!tt) throw new ForbiddenException('Access denied: not party to this tenancy');
      } else if (role === 'landlord') {
        if (tenancy.landlordId !== userId) {
          throw new ForbiddenException('Access denied: not party to this tenancy');
        }
      } else {
        throw new ForbiddenException('Access denied');
      }
    }

    return tenancy;
  }

  async getTenanciesForUser(userId: string, role: string): Promise<any[]> {
    if (role === 'tenant') {
      const tenantRecords = await this.tenants.find({ where: { userId } });
      const ids = tenantRecords.map((t: any) => t.tenancyId);
      if (!ids.length) return [];
      return this.tenancies.find({ where: ids.map(id => ({ id })), relations: ['property'] });
    }
    if (role === 'landlord') {
      return this.tenancies.find({ where: { landlordId: userId }, relations: ['property'] });
    }
    return [];
  }

  async getTenanciesForAgency(
    agencyId: string,
    filters: { status?: string; agentId?: string; page?: number; limit?: number } = {},
  ): Promise<{ results: any[]; total: number }> {
    const { status, agentId, page = 1, limit = 50 } = filters;
    const where: any = { agencyId };
    if (status) where.status = status;
    if (agentId) where.agentId = agentId;

    const [results, total] = await this.tenancies.findAndCount({
      where,
      relations: ['tenants'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { results, total };
  }

  // ─── Tenant Passport ──────────────────────────────────────────
  async getTenantPassport(userId: string): Promise<any> {
    const cacheKey = `passport:${userId}`;
    const cached = await this.redis?.get(cacheKey).catch(() => null);
    if (cached) return JSON.parse(cached);

    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    try {
      // Fetch all tenancy payment records for user
      const payments = await runner.query(
        `SELECT t.id, t."rentAmount" AS "monthlyRent", t."startDate", t."endDate", t.status,
                p."addressLine1" AS property,
                rs."amount", rs."status" AS tx_status, rs."dueDate" AS due_date, rs."paidAt" AS paid_date,
                CASE WHEN rs."paidAt" IS NOT NULL AND rs."paidAt" <= rs."dueDate"
                  THEN true ELSE false END AS on_time,
                COALESCE(GREATEST(0, rs."paidAt"::date - rs."dueDate"), 0) AS days_late
         FROM tenancy.tenancies t
         JOIN tenancy.tenants tt ON tt."tenancyId" = t.id AND tt."userId" = $1
         JOIN crm.properties p ON p.id = t."propertyId"
         LEFT JOIN tenancy.rent_schedule rs ON rs."tenancyId" = t.id AND rs."status" = 'paid'
         ORDER BY rs."dueDate" DESC NULLS LAST
         LIMIT 24`,
        [userId]
      );

      const [user] = await runner.query(
        `SELECT
           EXISTS(SELECT 1 FROM crm.clients c WHERE c."userId" = $1 AND c."kycStatus" = 'approved') AS identity_verified,
           EXISTS(SELECT 1 FROM arrears.open_banking_consents obc WHERE obc."userId" = $1::text AND obc.status = 'active') AS open_banking_linked`,
        [userId]
      );

      const totalPayments   = payments.length;
      const onTimePayments  = payments.filter((p: any) => p.on_time).length;
      const onTimeRate      = totalPayments > 0
        ? Math.round((onTimePayments / totalPayments) * 100) : 0;

      // Total months rented across all tenancies
      const [months] = await runner.query(
        `SELECT COALESCE(SUM(
           EXTRACT(MONTH FROM AGE(LEAST(COALESCE(t."endDate", NOW()), NOW()), t."startDate"))
           + EXTRACT(YEAR FROM AGE(LEAST(COALESCE(t."endDate", NOW()), NOW()), t."startDate")) * 12
         ), 0) AS months
         FROM tenancy.tenancies t
         JOIN tenancy.tenants tt ON tt."tenancyId" = t.id AND tt."userId" = $1`, [userId]
      );

      // Score calculation
      let score = 50;
      score += Math.round(onTimeRate * 0.25);              // up to +25 for 100% on time
      if (user?.identity_verified)   score += 10;
      if (user?.open_banking_linked) score += 8;
      const tenancyMonths = parseInt(months?.months ?? '0');
      score += Math.min(7, Math.floor(tenancyMonths / 6));  // +1 per 6 months, max +7
      score = Math.min(100, Math.max(0, score));

      const passport = {
        score,
        onTimePaymentRate:   onTimeRate,
        totalPayments,
        identityVerified:    !!user?.identity_verified,
        openBankingLinked:   !!user?.open_banking_linked,
        totalMonthsRented:   tenancyMonths,
        recentPayments: payments.slice(0, 12).map((p: any) => ({
          id:        p.id,
          amount:    p.amount,
          property:  p.property,
          date:      p.due_date,
          onTime:    p.on_time,
          daysLate:  parseInt(p.days_late ?? '0'),
        })),
        generatedAt: new Date().toISOString(),
      };

      await this.redis?.setex(cacheKey, 3600, JSON.stringify(passport)).catch(() => {});
      return passport;
    } finally {
      await runner.release();
    }
  }

  async sharePassport(userId: string, agentEmail: string): Promise<{ shareToken: string; expiresAt: string }> {
    const shareToken = `passport_${userId}_${Date.now()}`;
    const expiresAt  = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
    // In production: store in Redis with 72h TTL, send email via SendGrid
    await this.redis?.setex(
      `passport:share:${shareToken}`,
      72 * 3600,
      JSON.stringify({ userId, sharedWith: agentEmail, createdAt: new Date().toISOString() })
    ).catch(() => {});
    return { shareToken, expiresAt };
  }

  async generatePassportPdf(userId: string): Promise<Buffer> {
    const passport = await this.getTenantPassport(userId);
    const PDFDocument = await import('pdfkit').then(m => m.default);
    const doc = new PDFDocument({ margin: 50 });
    const buffers: Buffer[] = [];
    doc.on('data', (b: Buffer) => buffers.push(b));
    const writePromise = new Promise<void>(resolve => doc.on('end', resolve));

    doc.fontSize(24).text('NextRoof Tenant Passport', { align: 'center' });
    doc.moveDown(2);
    doc.fontSize(14).text(`Score: ${passport.score}/100`);
    doc.fontSize(14).text(`On-time payments: ${passport.onTimePaymentRate}%`);
    doc.fontSize(14).text(`Generated: ${passport.generatedAt}`);
    doc.end();
    await writePromise;
    return Buffer.concat(buffers);
  }

}
