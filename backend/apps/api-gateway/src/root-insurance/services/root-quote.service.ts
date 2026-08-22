import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootQuote } from '../root-insurance.entity';
import { RootPlatformClient } from '../client/root-platform.client';
import { RootInsuranceConfig } from '../config/root-insurance.config';
import { CreateQuoteDto } from '../dto/root-insurance.dto';

interface RootQuotePackage {
  quote_package_id: string;
  package_name: string;
  sum_assured: number;
  base_premium: number;
  suggested_premium: number;
  module: any;
  restricted_data?: any;
  input_data?: any;
  created_at: string;
  currency: string;
  billing_frequency: string;
  product_module_definition_id: string;
}

@Injectable()
export class RootQuoteService {
  private readonly logger = new Logger(RootQuoteService.name);

  constructor(
    @InjectRepository(RootQuote)
    private repo: Repository<RootQuote>,
    private client: RootPlatformClient,
    private config: RootInsuranceConfig,
  ) {}

  async create(agencyId: string, dto: CreateQuoteDto): Promise<RootQuote[]> {
    const moduleType = this.config.getProductModuleType(dto.productType);

    const payload: any = {
      type: moduleType,
      ...dto.propertyDetails,
      ...dto.tenantDetails,
      ...dto.customFields,
    };

    const rootQuotes = await this.client.post<RootQuotePackage[]>('/quotes', payload);

    const entities: RootQuote[] = [];
    for (const q of rootQuotes) {
      const entity = this.repo.create({
        agencyId,
        rootQuotePackageId: q.quote_package_id,
        productType: dto.productType,
        rootProductModuleDefinitionId: q.product_module_definition_id,
        packageName: q.package_name,
        sumAssured: q.sum_assured,
        basePremium: q.base_premium,
        suggestedPremium: q.suggested_premium,
        currency: q.currency,
        billingFrequency: q.billing_frequency,
        moduleData: q.module,
        inputData: q.input_data || dto,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'active',
      });
      entities.push(await this.repo.save(entity));
    }

    return entities;
  }

  async findAll(agencyId: string, productType?: string): Promise<RootQuote[]> {
    const where: any = { agencyId };
    if (productType) where.productType = productType;
    return this.repo.find({ where, order: { createdAt: 'DESC' }, take: 100 });
  }

  async findOne(id: string): Promise<RootQuote> {
    return this.repo.findOneByOrFail({ id });
  }

  async findActiveByAgency(agencyId: string, productType?: string): Promise<RootQuote[]> {
    const where: any = { agencyId, status: 'active' };
    if (productType) where.productType = productType;
    return this.repo.find({ where, order: { createdAt: 'DESC' } });
  }

  async expireOldQuotes(): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ status: 'expired' })
      .where('status = :status', { status: 'active' })
      .andWhere('expiresAt < NOW()')
      .execute();
  }
}
