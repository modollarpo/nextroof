import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootClaim, RootPolicy } from '../root-insurance.entity';
import { RootPlatformClient } from '../client/root-platform.client';
import { CreateClaimDto } from '../dto/root-insurance.dto';

interface RootClaimResponse {
  claim_id: string;
  policy_id: string;
  status: string;
  incident_date?: string;
  description?: string;
  amount?: number;
  module: any;
  claimant?: any;
  currency: string;
  created_at: string;
}

@Injectable()
export class RootClaimService {
  private readonly logger = new Logger(RootClaimService.name);

  constructor(
    @InjectRepository(RootClaim)
    private claimRepo: Repository<RootClaim>,
    @InjectRepository(RootPolicy)
    private policyRepo: Repository<RootPolicy>,
    private client: RootPlatformClient,
  ) {}

  async create(agencyId: string, dto: CreateClaimDto): Promise<RootClaim> {
    const localPolicy = await this.policyRepo.findOneBy({ id: dto.policyId });
    if (!localPolicy) throw new NotFoundException('Local policy not found');

    const payload: any = {};
    if (dto.incidentDate) payload.incident_date = dto.incidentDate.toISOString();
    if (dto.description) payload.description = dto.description;
    if (dto.amount) payload.amount = dto.amount;
    if (dto.claimantData) payload.claimant = dto.claimantData;
    if (dto.moduleData) payload.module = dto.moduleData;

    const root = await this.client.post<RootClaimResponse>(
      `/policies/${localPolicy.rootPolicyId}/claims`,
      payload,
    );

    const entity = this.claimRepo.create({
      agencyId,
      rootClaimId: root.claim_id,
      rootPolicyId: localPolicy.rootPolicyId,
      status: root.status,
      incidentDate: root.incident_date ? new Date(root.incident_date) : null,
      description: root.description,
      amount: root.amount,
      moduleData: root.module,
      claimantData: root.claimant,
      currency: root.currency || 'GBP',
    });

    return this.claimRepo.save(entity);
  }

  async findAll(agencyId: string, status?: string): Promise<RootClaim[]> {
    const where: any = { agencyId };
    if (status) where.status = status;
    return this.claimRepo.find({ where, order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<RootClaim> {
    const claim = await this.claimRepo.findOneBy({ id });
    if (!claim) throw new NotFoundException('Claim not found');
    return claim;
  }

  async getDashboard(agencyId: string): Promise<any> {
    const claims = await this.claimRepo.find({ where: { agencyId } });
    return {
      total: claims.length,
      open: claims.filter(c => c.status === 'open').length,
      approved: claims.filter(c => c.status === 'approved').length,
      repudiated: claims.filter(c => c.status === 'repudiated').length,
      closed: claims.filter(c => c.status === 'closed').length,
      totalAmount: claims.reduce((sum, c) => sum + (c.amount || 0), 0),
    };
  }
}
