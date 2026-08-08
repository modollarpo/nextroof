import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DeepPartial } from 'typeorm';
import { Contractor } from './contractor.entity';
import { MaintenanceJob, ContractorQuote } from './maintenance-job.entity';
import { ContractorVerificationService, ContractorVerification } from './contractor-verification.service';

export interface ContractorProfile {
  id: string;
  name: string;
  trade: string;
  specialities: string[];
  qualifications: string[];
  insurance: {
    publicLiability: boolean;
    publicLiabilityAmount?: number;
    professionalIndemnity: boolean;
    expiryDate?: string;
  };
  serviceAreas: string[];
  rating: number;
  totalJobs: number;
  responseTime: string;
  hourlyRate?: number;
  fixedRates?: Record<string, number>;
  photos: string[];
  availability: {
    monday: boolean;
    tuesday: boolean;
    wednesday: boolean;
    thursday: boolean;
    friday: boolean;
    saturday: boolean;
    sunday: boolean;
  };
  verified: boolean;
  featured: boolean;
  distance?: number;
  postcode?: string;
}

export interface ContractorJob {
  id: string;
  propertyId: string;
  contractorId?: string;
  trade: string;
  category: string;
  description: string;
  priority: 'emergency' | 'urgent' | 'scheduled';
  status: 'open' | 'quoted' | 'accepted' | 'in_progress' | 'completed' | 'invoiced';
  quotedAmount?: number;
  finalAmount?: number;
  scheduledDate?: string;
  completedDate?: string;
  photos: string[];
  rating?: number;
  review?: string;
}

const UK_TRADES = {
  electrician: { name: 'Electrician', icon: '⚡', gasSafe: false, partP: true },
  plumber: { name: 'Plumber', icon: '🔧', gasSafe: true, partP: false },
  carpenter: { name: 'Carpenter', icon: '🪚', gasSafe: false, partP: false },
  painter: { name: 'Painter & Decorator', icon: '🎨', gasSafe: false, partP: false },
  mover: { name: 'Removal Company', icon: '🚚', gasSafe: false, partP: false },
  cleaner: { name: 'Cleaner', icon: '🧹', gasSafe: false, partP: false },
  roofer: { name: 'Roofer', icon: '🏠', gasSafe: false, partP: false },
  gardener: { name: 'Gardener', icon: '🌿', gasSafe: false, partP: false },
  locksmith: { name: 'Locksmith', icon: '🔐', gasSafe: false, partP: false },
  plasterer: { name: 'Plasterer', icon: '🧱', gasSafe: false, partP: false },
  tiler: { name: 'Tiler', icon: '🔲', gasSafe: false, partP: false },
  surveyor: { name: 'Surveyor', icon: '📐', gasSafe: false, partP: false },
  solicitor: { name: 'Solicitor', icon: '⚖️', gasSafe: false, partP: false },
  accountant: { name: 'Accountant', icon: '📊', gasSafe: false, partP: false },
};

@Injectable()
export class ContractorMarketplaceService {
  private readonly logger = new Logger(ContractorMarketplaceService.name);

  constructor(
    @InjectRepository(Contractor) private readonly contractorRepo: Repository<Contractor>,
    @InjectRepository(MaintenanceJob) private readonly jobRepo: Repository<MaintenanceJob>,
    private readonly verificationService: ContractorVerificationService,
  ) {}

  // ── Get Available Trades ───────────────────────────────────
  getTrades() {
    return Object.entries(UK_TRADES).map(([key, value]) => ({
      id: key,
      ...value,
    }));
  }

  // ── Find Contractors ───────────────────────────────────────
  async findContractors(params: {
    trade: string;
    postcode?: string;
    radius?: number;
    maxRate?: number;
    minRating?: number;
    verified?: boolean;
    availability?: string;
  }): Promise<ContractorProfile[]> {
    const qb = this.contractorRepo.createQueryBuilder('c');

    if (params.trade) {
      qb.andWhere('c.trade = :trade', { trade: params.trade });
    }
    if (params.verified !== undefined) {
      qb.andWhere('c.verified = :verified', { verified: params.verified });
    }
    if (params.minRating !== undefined) {
      qb.andWhere('c.rating >= :minRating', { minRating: params.minRating });
    }
    if (params.maxRate !== undefined) {
      qb.andWhere('c.hourlyRate IS NULL OR c.hourlyRate <= :maxRate', { maxRate: params.maxRate });
    }
    if (params.postcode) {
      qb.andWhere('(c.postcode = :pc OR c.serviceAreas @> ARRAY[:pc])', { pc: params.postcode });
    }

    qb.orderBy('c.featured', 'DESC').addOrderBy('c.rating', 'DESC').addOrderBy('c.totalJobs', 'DESC');

    const rows = await qb.getMany();
    return rows.map((c) => this.toProfile(c));
  }

  // ── Register Contractor ────────────────────────────────────
  async registerContractor(dto: Partial<ContractorProfile> & { name: string; trade: string }): Promise<ContractorProfile> {
    const contractor = this.contractorRepo.create({
      name: dto.name,
      trade: dto.trade,
      specialities: dto.specialities ?? [],
      qualifications: dto.qualifications ?? [],
      insurance: dto.insurance ?? { publicLiability: false, professionalIndemnity: false },
      serviceAreas: dto.serviceAreas ?? [],
      rating: 0,
      totalJobs: 0,
      responseTime: dto.responseTime ?? '24h',
      hourlyRate: dto.hourlyRate,
      fixedRates: dto.fixedRates,
      photos: dto.photos ?? [],
      availability: dto.availability ?? {
        monday: true, tuesday: true, wednesday: true, thursday: true,
        friday: true, saturday: false, sunday: false,
      },
      verified: dto.verified ?? false,
      featured: dto.featured ?? false,
      postcode: dto.postcode,
    } as DeepPartial<Contractor>);
    const saved = await this.contractorRepo.save(contractor);
    return this.toProfile(saved);
  }

  // ── Request Quotes ─────────────────────────────────────────
  async requestQuotes(data: {
    propertyId: string;
    trade: string;
    description: string;
    priority: string;
    photos?: string[];
    budget?: number;
  }): Promise<{ jobId: string; contractors: ContractorProfile[]; estimatedResponse: string }> {
    const contractors = await this.findContractors({
      trade: data.trade,
      verified: true,
      availability: data.priority === 'emergency' ? 'today' : 'this_week',
    });

    const job = this.jobRepo.create({
      propertyId: data.propertyId,
      trade: data.trade,
      category: data.trade,
      description: data.description,
      priority: (data.priority as any) || 'scheduled',
      status: 'open',
      photos: data.photos ?? [],
      quotes: [],
    });
    const savedJob = await this.jobRepo.save<MaintenanceJob>(job);

    const notified = contractors.slice(0, 5);

    return {
      jobId: savedJob.id,
      contractors: notified,
      estimatedResponse: data.priority === 'emergency' ? '< 1 hour' : '< 24 hours',
    };
  }

  // ── Accept Quote ───────────────────────────────────────────
  async acceptQuote(quoteId: string, jobId: string): Promise<ContractorJob> {
    const job = await this.jobRepo.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException(`Job ${jobId} not found`);

    const quote = (job.quotes || []).find((q) => q.id === quoteId);
    if (!quote) throw new NotFoundException(`Quote ${quoteId} not found`);

    quote.status = 'accepted';
    job.quotes = job.quotes.map((q) =>
      q.id === quoteId ? quote : { ...q, status: 'rejected' as const },
    );
    job.contractorId = quote.contractorId;
    job.quotedAmount = quote.amount;
    job.status = 'accepted';

    const saved = await this.jobRepo.save<MaintenanceJob>(job);
    return this.toJob(saved);
  }

  // ── Complete Job ───────────────────────────────────────────
  async completeJob(jobId: string, data: {
    finalAmount: number;
    photos?: string[];
    notes?: string;
  }): Promise<ContractorJob> {
    const job = await this.jobRepo.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException(`Job ${jobId} not found`);

    job.status = 'completed';
    job.finalAmount = data.finalAmount;
    job.completedDate = new Date().toISOString();
    job.photos = data.photos ? [...(job.photos || []), ...data.photos] : job.photos;
    if (data.notes) {
      job.quotes = job.quotes || [];
    }

    const saved = await this.jobRepo.save<MaintenanceJob>(job);

    if (job.contractorId) {
      await this.contractorRepo.increment({ id: job.contractorId }, 'totalJobs', 1);
    }

    return this.toJob(saved);
  }

  // ── Rate Contractor ────────────────────────────────────────
  async rateContractor(jobId: string, rating: number, review: string): Promise<ContractorJob> {
    const job = await this.jobRepo.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException(`Job ${jobId} not found`);

    job.rating = rating;
    job.review = review;
    job.status = 'invoiced';
    const saved = await this.jobRepo.save<MaintenanceJob>(job);

    if (job.contractorId) {
      const contractor = await this.contractorRepo.findOne({ where: { id: job.contractorId } });
      if (contractor && contractor.totalJobs > 0) {
        const newRating = (contractor.rating * (contractor.totalJobs - 1) + rating) / contractor.totalJobs;
        await this.contractorRepo.update(job.contractorId, { rating: Math.round(newRating * 10) / 10 });
      }
    }

    return this.toJob(saved);
  }

  // ── Auto-Dispatch for Maintenance ──────────────────────────
  async autoDispatch(maintenance: {
    category: string;
    description: string;
    propertyPostcode: string;
    priority: string;
  }): Promise<ContractorProfile[]> {
    const trade = this.categoriseMaintenance(maintenance.category);
    const contractors = await this.findContractors({
      trade,
      postcode: maintenance.propertyPostcode,
      verified: true,
      availability: maintenance.priority === 'emergency' ? 'today' : 'this_week',
    });

    return contractors.slice(0, 3);
  }

  // ── Get UK Trade Verification ──────────────────────────────
  async verifyUKContractor(
    contractorId: string,
    data?: {
      trade?: string;
      gasSafeRegistrationNumber?: string;
      cscsCardNumber?: string;
      niceicCertificateNumber?: string;
      checkatradeMemberId?: string;
      trustMarkId?: string;
      publicLiability?: boolean;
      publicLiabilityAmount?: number;
      insuranceExpiry?: string;
    },
  ): Promise<ContractorVerification> {
    const result = await this.verificationService.verifyContractor(contractorId, {
      trade: data?.trade || 'general',
      gasSafeRegistrationNumber: data?.gasSafeRegistrationNumber,
      cscsCardNumber: data?.cscsCardNumber,
      niceicCertificateNumber: data?.niceicCertificateNumber,
      checkatradeMemberId: data?.checkatradeMemberId,
      trustMarkId: data?.trustMarkId,
      publicLiability: data?.publicLiability,
      publicLiabilityAmount: data?.publicLiabilityAmount,
      insuranceExpiry: data?.insuranceExpiry,
    });

    if (result.overallVerified) {
      await this.contractorRepo.update(contractorId, { verified: true });
    }

    return result;
  }

  private toProfile(c: Contractor): ContractorProfile {
    return {
      id: c.id,
      name: c.name,
      trade: c.trade,
      specialities: c.specialities ?? [],
      qualifications: c.qualifications ?? [],
      insurance: c.insurance,
      serviceAreas: c.serviceAreas ?? [],
      rating: c.rating,
      totalJobs: c.totalJobs,
      responseTime: c.responseTime,
      hourlyRate: c.hourlyRate,
      fixedRates: c.fixedRates,
      photos: c.photos ?? [],
      availability: c.availability,
      verified: c.verified,
      featured: c.featured,
      postcode: c.postcode,
    };
  }

  private toJob(j: MaintenanceJob): ContractorJob {
    return {
      id: j.id,
      propertyId: j.propertyId,
      contractorId: j.contractorId,
      trade: j.trade,
      category: j.category,
      description: j.description,
      priority: j.priority,
      status: j.status,
      quotedAmount: j.quotedAmount,
      finalAmount: j.finalAmount,
      scheduledDate: j.scheduledDate,
      completedDate: j.completedDate,
      photos: j.photos ?? [],
      rating: j.rating,
      review: j.review,
    };
  }

  private categoriseMaintenance(category: string): string {
    const mapping: Record<string, string> = {
      'plumbing': 'plumber',
      'electrical': 'electrician',
      'heating': 'plumber',
      'roofing': 'roofer',
      'painting': 'painter',
      'cleaning': 'cleaner',
      'gardening': 'gardener',
      'locksmith': 'locksmith',
      'general': 'carpenter',
    };
    return mapping[category.toLowerCase()] || 'carpenter';
  }
}
