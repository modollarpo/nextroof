import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootPolicy } from '../root-insurance.entity';
import { RootPlatformClient } from '../client/root-platform.client';
import { RootInsuranceConfig } from '../config/root-insurance.config';
import { IssuePolicyDto, CancelPolicyDto } from '../dto/root-insurance.dto';

interface RootApplication {
  application_id: string;
  policyholder_id: string;
  status: string;
  package_name: string;
  sum_assured: number;
  base_premium: number;
  monthly_premium: number;
  currency: string;
  billing_frequency: string;
  billing_day: number;
  module: any;
  quote_package_id: string;
  created_at: string;
}

interface RootPolicyResponse {
  policy_id: string;
  policy_number: string;
  status: string;
  policyholder_id: string;
  package_name: string;
  sum_assured: number;
  monthly_premium: number;
  base_premium: number;
  billing_amount: number;
  balance: number;
  currency: string;
  billing_day: number;
  billing_frequency: string;
  next_billing_date: string;
  start_date: string;
  end_date: string;
  policy_schedule_uri: string;
  terms_uri: string;
  policy_welcome_letter_uri: string;
  module: any;
  app_data: any;
  charges: any;
  created_at: string;
  claim_ids?: string[];
}

@Injectable()
export class RootPolicyService {
  private readonly logger = new Logger(RootPolicyService.name);

  constructor(
    @InjectRepository(RootPolicy)
    private repo: Repository<RootPolicy>,
    private client: RootPlatformClient,
    private config: RootInsuranceConfig,
  ) {}

  async issue(agencyId: string, dto: IssuePolicyDto): Promise<RootPolicy> {
    const appPayload: any = {
      quote_package_id: dto.quotePackageId,
      policyholder_id: dto.policyholderId,
    };
    if (dto.billingDay) appPayload.billing_day = dto.billingDay;

    const app = await this.client.post<RootApplication>('/applications', appPayload);
    this.logger.log(`Created Root application: ${app.application_id}`);

    const policy = await this.client.post<RootPolicyResponse>(
      `/applications/${app.application_id}/issue`,
      {},
    );
    this.logger.log(`Issued Root policy: ${policy.policy_id}`);

    const entity = this.repo.create({
      agencyId,
      rootPolicyId: policy.policy_id,
      rootPolicyholderId: policy.policyholder_id,
      rootApplicationId: app.application_id,
      rootQuoteId: dto.quotePackageId,
      tenancyId: dto.tenancyId,
      propertyId: dto.propertyId,
      productType: dto.quotePackageId ? 'rgi' : 'unknown',
      packageName: policy.package_name,
      policyNumber: policy.policy_number,
      status: policy.status,
      monthlyPremium: policy.monthly_premium,
      basePremium: policy.base_premium,
      sumAssured: policy.sum_assured,
      billingAmount: policy.billing_amount,
      currency: policy.currency,
      billingDay: policy.billing_day,
      billingFrequency: policy.billing_frequency,
      startDate: policy.start_date ? new Date(policy.start_date) : null,
      endDate: policy.end_date ? new Date(policy.end_date) : null,
      nextBillingDate: policy.next_billing_date ? new Date(policy.next_billing_date) : null,
      scheduleUri: policy.policy_schedule_uri,
      termsUri: policy.terms_uri,
      welcomeLetterUri: policy.policy_welcome_letter_uri,
      moduleData: policy.module,
      appData: policy.app_data,
      charges: policy.charges,
      synced: true,
      lastSyncedAt: new Date(),
    });

    return this.repo.save(entity);
  }

  async findAll(agencyId: string, status?: string, productType?: string): Promise<RootPolicy[]> {
    const where: any = { agencyId };
    if (status) where.status = status;
    if (productType) where.productType = productType;
    return this.repo.find({ where, order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<RootPolicy> {
    const policy = await this.repo.findOneBy({ id });
    if (!policy) throw new NotFoundException('Policy not found');
    return policy;
  }

  async cancel(id: string, dto: CancelPolicyDto): Promise<RootPolicy> {
    const policy = await this.findOne(id);

    const cancelPayload: any = {};
    if (dto.reason) cancelPayload.reason = dto.reason;
    if (dto.requestor) cancelPayload.requestor = dto.requestor;

    await this.client.post(`/policies/${policy.rootPolicyId}/cancel`, cancelPayload);

    policy.status = 'cancelled';
    return this.repo.save(policy);
  }

  async syncFromRoot(rootPolicyId: string): Promise<RootPolicyResponse> {
    return this.client.get<RootPolicyResponse>(`/policies/${rootPolicyId}`);
  }

  async getDashboard(agencyId: string): Promise<any> {
    const policies = await this.repo.find({ where: { agencyId } });
    const total = policies.length;
    const active = policies.filter(p => p.status === 'active').length;
    const cancelled = policies.filter(p => p.status === 'cancelled').length;
    const expired = policies.filter(p => p.status === 'expired').length;
    const pending = policies.filter(p => p.status === 'pending_initial_payment').length;
    const totalPremium = policies
      .filter(p => p.status === 'active')
      .reduce((sum, p) => sum + (p.monthlyPremium || 0), 0);

    const byProduct = {
      rgi: policies.filter(p => p.productType === 'rgi').length,
      tli: policies.filter(p => p.productType === 'tli').length,
      dri: policies.filter(p => p.productType === 'dri').length,
    };

    return {
      total,
      active,
      cancelled,
      expired,
      pending,
      totalPremium,
      byProduct,
    };
  }
}
