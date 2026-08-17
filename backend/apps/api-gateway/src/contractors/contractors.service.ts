import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService, EVENT_TOPICS } from '../kafka/kafka-producer.service';
import { Contractor, Job } from '../common/entities/entities';
import { EventEmitter2 } from '@nestjs/event-emitter';

export interface CreateContractorDto {
  userId: string;
  businessName: string;
  trades: string[];
  regionCodes: string[];
  phone: string;
  email: string;
  addressLine1: string;
  city: string;
  postcode: string;
  countryCode: string;
  lat: number;
  lon: number;
  insuranceRef?: string;
  insuranceExpiry?: Date;
  vatNumber?: string;
  certifications?: string[];
  bio?: string;
  hourlyRate?: number;
  currency?: string;
}

export interface CreateJobDto {
  tenancyId?: string;
  propertyId: string;
  maintenanceRequestId?: string;
  agencyId: string;
  title: string;
  description: string;
  category: string;
  urgency: 'emergency' | 'urgent' | 'routine';
  estimatedCost?: number;
  budgetMax?: number;
  currency: string;
  preferredDate?: Date;
  autoMatch?: boolean;
}

export interface JobUpdate {
  actualHours?: number;
  actualCost?: number;
  workCompleted?: string;
  photosAfter?: string[];
  invoiceUrl?: string;
  notes?: string;
}

@Injectable()
export class ContractorsService {
  private readonly logger = new Logger(ContractorsService.name);

  constructor(
    @InjectRepository(Contractor) private contractors: Repository<any>,
    @InjectRepository(Job) private jobs: Repository<any>,
    @InjectRedis() private redis: Redis,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private emitter: EventEmitter2,
  ) {}

  // ═══════════════════════════════════════════════════════════
  // CONTRACTOR REGISTRATION
  // ═══════════════════════════════════════════════════════════

  async registerContractor(dto: CreateContractorDto): Promise<any> {
    const existing = await this.contractors.findOne({ where: { userId: dto.userId } });
    if (existing) throw new BadRequestException('User already registered as contractor');

    const contractor = this.contractors.create({
      ...dto,
      geoPoint: { type: 'Point', coordinates: [dto.lon, dto.lat] },
      status: 'pending_verification',
      rating: null,
      ratingCount: 0,
      jobsCompleted: 0,
      responseRatePercent: null,
      avgResponseHours: null,
    });
    await this.contractors.save(contractor);

    await this.kafka.emit('contractors.registered', {
      contractorId: contractor.id,
      userId: dto.userId,
      trades: dto.trades,
      regionCodes: dto.regionCodes,
    });

    return contractor;
  }

  async verifyContractor(contractorId: string): Promise<any> {
    const contractor = await this.contractors.findOne({ where: { id: contractorId } });
    if (!contractor) throw new NotFoundException();

    await this.contractors.update(contractorId, {
      status: 'active',
      verifiedAt: new Date(),
    });

    await this.kafka.emit('contractors.verified', { contractorId });
    return { ...contractor, status: 'active' };
  }

  async updateContractor(
    contractorId: string,
    updates: Partial<CreateContractorDto>,
    userId: string,
  ): Promise<any> {
    const contractor = await this.contractors.findOne({ where: { id: contractorId, userId } });
    if (!contractor) throw new NotFoundException();

    const geoUpdate = (updates.lat && updates.lon)
      ? { geoPoint: { type: 'Point', coordinates: [updates.lon, updates.lat] } }
      : {};

    await this.contractors.update(contractorId, { ...updates, ...geoUpdate });
    return this.contractors.findOne({ where: { id: contractorId } });
  }

  async getContractor(contractorId: string): Promise<any> {
    const contractor = await this.contractors.findOne({ where: { id: contractorId } });
    if (!contractor) throw new NotFoundException('Contractor not found');
    return contractor;
  }

  async getContractorByUserId(userId: string): Promise<any> {
    const contractor = await this.contractors.findOne({ where: { userId } });
    if (!contractor) throw new NotFoundException('Contractor profile not found');
    return contractor;
  }

  async listContractors(
    filters: { trades?: string[]; regionCode?: string; status?: string; page?: number; limit?: number } = {},
  ): Promise<{ results: any[]; total: number }> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const where: any = {};
    if (filters.status) where.status = filters.status;
    if (filters.trades?.length) where.trades = filters.trades;
    if (filters.regionCode) where.regionCodes = filters.regionCode;

    const [results, total] = await this.contractors.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { results, total };
  }

  // ═══════════════════════════════════════════════════════════
  // JOBS
  // ═══════════════════════════════════════════════════════════

  async createJob(dto: CreateJobDto): Promise<any> {
    const job = this.jobs.create({
      ...dto,
      status: 'created',
      createdAt: new Date(),
    });
    await this.jobs.save(job);

    await this.kafka.emit('contractors.job.created', {
      jobId: job.id,
      agencyId: dto.agencyId,
      category: dto.category,
      urgency: dto.urgency,
    });

    // Trigger AI matching async
    if (dto.autoMatch !== false) {
      this.emitter.emit('kiki.contractor.match_requested', {
        jobId: job.id,
        category: dto.category,
        propertyId: dto.propertyId,
        urgency: dto.urgency,
      });
    }

    return job;
  }

  async assignContractor(
    jobId: string,
    contractorId: string,
    agencyId: string,
  ): Promise<any> {
    const [job, contractor] = await Promise.all([
      this.jobs.findOne({ where: { id: jobId, agencyId } }),
      this.contractors.findOne({ where: { id: contractorId, status: 'active' } }),
    ]);
    if (!job) throw new NotFoundException('Job not found');
    if (!contractor) throw new NotFoundException('Active contractor not found');
    if (!['created', 'open'].includes(job.status)) {
      throw new BadRequestException(`Cannot assign contractor to job in status '${job.status}'`);
    }

    await this.jobs.update(jobId, {
      contractorId,
      status: 'assigned',
      assignedAt: new Date(),
    });

    await this.kafka.emit('contractors.job.assigned', {
      jobId, agencyId, contractorId,
    });

    // Notify contractor
    this.emitter.emit('notifications.job.offered', {
      contractorId,
      jobId,
      title: job.title,
      category: job.category,
      urgency: job.urgency,
    });

    return this.jobs.findOne({ where: { id: jobId } });
  }

  async acceptJob(jobId: string, contractorId: string): Promise<any> {
    const job = await this.jobs.findOne({
      where: { id: jobId, contractorId, status: 'assigned' },
    });
    if (!job) throw new NotFoundException('Assigned job not found');

    await this.jobs.update(jobId, {
      status: 'accepted',
      acceptedAt: new Date(),
    });

    await this.kafka.emit('contractors.job.accepted', { jobId, contractorId });
    return { ...job, status: 'accepted' };
  }

  async declineJob(jobId: string, contractorId: string, reason?: string): Promise<void> {
    const job = await this.jobs.findOne({
      where: { id: jobId, contractorId, status: 'assigned' },
    });
    if (!job) throw new NotFoundException();

    await this.jobs.update(jobId, {
      contractorId: null,
      status: 'created', // back to open for re-assignment
      declineReason: reason,
    });

    await this.kafka.emit('contractors.job.declined', { jobId, contractorId });
  }

  async startJob(jobId: string, contractorId: string): Promise<any> {
    const job = await this.jobs.findOne({
      where: { id: jobId, contractorId, status: 'accepted' },
    });
    if (!job) throw new NotFoundException();

    await this.jobs.update(jobId, { status: 'in_progress', startedAt: new Date() });
    await this.kafka.emit('contractors.job.started', { jobId, contractorId });
    return { ...job, status: 'in_progress' };
  }

  async completeJob(
    jobId: string,
    contractorId: string,
    data: JobUpdate,
  ): Promise<any> {
    const job = await this.jobs.findOne({
      where: { id: jobId, contractorId, status: 'in_progress' },
    });
    if (!job) throw new NotFoundException('In-progress job not found');

    await this.jobs.update(jobId, {
      ...data,
      status: 'completed',
      completedAt: new Date(),
    });

    await this.kafka.emit('contractors.job.completed', {
      jobId,
      contractorId,
      agencyId: job.agencyId,
      actualCost: data.actualCost,
    });

    // Notify agency to verify and approve payment
    this.emitter.emit('notifications.job.completed', {
      agencyId: job.agencyId,
      jobId,
      contractorId,
    });

    return this.jobs.findOne({ where: { id: jobId } });
  }

  async verifyAndPay(
    jobId: string,
    verifierId: string,
    agencyId: string,
  ): Promise<{ success: boolean; transactionId: string }> {
    const job = await this.jobs.findOne({ where: { id: jobId, agencyId, status: 'completed' } });
    if (!job) throw new NotFoundException('Completed job not found');

    const contractor = await this.contractors.findOne({ where: { id: job.contractorId } });
    if (!contractor?.walletId) {
      throw new BadRequestException('Contractor does not have a wallet');
    }

    // Emit payment request — payments service handles the transfer
    await this.kafka.emit('contractors.payment.requested', {
      jobId,
      agencyId,
      contractorId: job.contractorId,
      contractorWalletId: contractor.walletId,
      amount: job.actualCost,
      currency: job.currency,
      description: `Job payment: ${job.title}`,
      verifierId,
    });

    const transactionId = `JOB-${jobId.slice(0, 8)}-${Date.now()}`;

    await this.jobs.update(jobId, {
      status: 'paid',
      verifiedAt: new Date(),
      verifiedBy: verifierId,
      paymentReference: transactionId,
    });

    // Update contractor stats
    await this.dataSource.query(`
      UPDATE contractors.contractors
      SET "jobsCompleted" = "jobsCompleted" + 1
      WHERE id = $1
    `, [job.contractorId]);

    return { success: true, transactionId };
  }

  async rateJob(
    jobId: string,
    raterId: string,
    rating: number,
    review: string,
    agencyId: string,
  ): Promise<void> {
    if (rating < 1 || rating > 5) throw new BadRequestException('Rating must be 1–5');

    const job = await this.jobs.findOne({ where: { id: jobId, agencyId, status: 'paid' } });
    if (!job) throw new NotFoundException('Paid job not found');
    if (job.rating) throw new BadRequestException('Job already rated');

    await this.jobs.update(jobId, { rating, review, ratedAt: new Date(), ratedBy: raterId });

    // Recompute contractor average rating
    const stats = await this.dataSource.query(`
      SELECT
        AVG(rating)::numeric AS avg_rating,
        COUNT(*)::int AS count
      FROM contractors.jobs
      WHERE "contractorId" = $1
        AND rating IS NOT NULL
    `, [job.contractorId]);

    if (stats[0]) {
      await this.contractors.update(job.contractorId, {
        rating: parseFloat(parseFloat(stats[0].avg_rating).toFixed(2)),
        ratingCount: stats[0].count,
      });
    }

    await this.kafka.emit('contractors.job.rated', {
      jobId,
      contractorId: job.contractorId,
      rating,
    });
  }

  // ═══════════════════════════════════════════════════════════
  // QUERIES
  // ═══════════════════════════════════════════════════════════

  async getJobs(
    agencyId: string,
    filters: {
      status?: string;
      contractorId?: string;
      propertyId?: string;
      urgency?: string;
      page?: number;
      limit?: number;
    } = {},
  ): Promise<{ results: any[]; total: number }> {
    const { status, contractorId, propertyId, urgency, page = 1, limit = 50 } = filters;

    const where: any = { agencyId };
    if (status) where.status = status;
    if (contractorId) where.contractorId = contractorId;
    if (propertyId) where.propertyId = propertyId;
    if (urgency) where.urgency = urgency;

    const [results, total] = await this.jobs.findAndCount({
      where,
      order: { urgency: 'ASC', createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { results, total };
  }

  async getContractorJobs(
    contractorId: string,
    status?: string,
  ): Promise<any[]> {
    const where: any = { contractorId };
    if (status) where.status = status;
    return this.jobs.find({ where, order: { createdAt: 'DESC' } });
  }

  /**
   * Find verified contractors within a radius of a point, ranked by a
   * composite score that rewards proximity, rating and track record:
   *   match_score = (rating * (1 + jobsCompleted)) / (1 + distanceKm)
   */
  async findNearbyContractors(
    lat: number,
    lon: number,
    radiusKm = 10,
    trades: string[] = [],
    opts: {
      minRating?: number;
      maxHourlyRate?: number;
      regionCodes?: string[];
      limit?: number;
      page?: number;
    } = {},
  ): Promise<any[]> {
    const {
      minRating, maxHourlyRate, regionCodes,
      limit = 20, page = 1,
    } = opts;

    const params: any[] = [lat, lon, radiusKm * 1000];
    const filters: string[] = [];

    if (trades.length) {
      params.push(trades);
      filters.push(`AND $${params.length} && c.trades`);
    }
    if (minRating != null) {
      params.push(minRating);
      filters.push(`AND c.rating >= $${params.length}`);
    }
    if (maxHourlyRate != null) {
      params.push(maxHourlyRate);
      filters.push(`AND c."hourlyRate" <= $${params.length}`);
    }
    if (regionCodes?.length) {
      params.push(regionCodes);
      filters.push(`AND c."regionCodes" && $${params.length}`);
    }
    params.push(limit, (page - 1) * limit);

    const results = await this.dataSource.query(`
      SELECT *,
        ROUND(
          (COALESCE(rating, 0) * (1 + "jobsCompleted")) / (1 + distance_km) * 100
        )::int AS match_score
      FROM (
        SELECT
          c.*,
          ST_Distance(
            c."geoPoint"::geography,
            ST_MakePoint($2, $1)::geography
          ) / 1000 AS distance_km
        FROM contractors.contractors c
        WHERE c.status = 'active'
          AND c."geoPoint" IS NOT NULL
          AND ST_DWithin(
            c."geoPoint"::geography,
            ST_MakePoint($2, $1)::geography,
            $3
          )
          ${filters.join('\n          ')}
      ) ranked
      ORDER BY match_score DESC, distance_km ASC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    return results;
  }

  /**
   * Match verified contractors to a property by its stored geo-location.
   * Returns ranked candidates, emits `contractors.match.found` on the event
   * bus and notifies the top candidates that a job is available near them.
   */
  async matchContractorsForProperty(
    propertyId: string,
    opts: {
      trades?: string[];
      radiusKm?: number;
      minRating?: number;
      limit?: number;
    } = {},
  ): Promise<any> {
    const [property] = await this.dataSource.query(`
      SELECT
        p.id,
        ST_X(p."geoPoint") AS lon,
        ST_Y(p."geoPoint") AS lat,
        p."regionCode", p.city, p.postcode
      FROM crm.properties p
      WHERE p.id = $1
    `, [propertyId]);

    if (!property || property.lat == null || property.lon == null) {
      throw new NotFoundException('Property not found or has no geo-location');
    }

    const candidates = await this.findNearbyContractors(
      +property.lat,
      +property.lon,
      opts.radiusKm ?? 10,
      opts.trades ?? [],
      { minRating: opts.minRating, limit: opts.limit },
    );

    const matches = candidates.map(c => ({
      contractorId: c.id,
      businessName: c.businessName,
      trades: c.trades,
      rating: c.rating,
      ratingCount: c.ratingCount,
      jobsCompleted: c.jobsCompleted,
      hourlyRate: c.hourlyRate,
      currency: c.currency,
      distanceKm: Math.round(Number(c.distance_km) * 10) / 10,
      matchScore: c.match_score,
    }));

    await this.kafka.emit(EVENT_TOPICS.CONTRACTOR_MATCH_FOUND, {
      propertyId,
      property: {
        id: property.id,
        regionCode: property.regionCode,
        city: property.city,
        postcode: property.postcode,
      },
      candidates: matches,
      matchedAt: new Date().toISOString(),
    });

    // Notify the top candidates about the new nearby job opportunity
    for (const c of candidates.slice(0, 3)) {
      this.emitter.emit('notifications.contractor.match_found', {
        userId: c.userId,
        contractorId: c.id,
        propertyId,
        propertyPostcode: property.postcode,
        category: (opts.trades ?? []).join(', '),
        distanceKm: Math.round(Number(c.distance_km) * 10) / 10,
      });
    }

    return { propertyId, property, matches, total: matches.length };
  }
}
