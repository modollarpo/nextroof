import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog } from './mtd-compliance.entity';

@Injectable()
export class MtdComplianceService {
  private readonly logger = new Logger(MtdComplianceService.name);

  constructor(
    @InjectRepository(MtdVatReturn) private vatReturns: Repository<MtdVatReturn>,
    @InjectRepository(MtdIncomeTaxEstimate) private incomeTaxEstimates: Repository<MtdIncomeTaxEstimate>,
    @InjectRepository(MtdSubmissionLog) private submissionLogs: Repository<MtdSubmissionLog>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  async createVatReturn(dto: any): Promise<MtdVatReturn> {
    const vatReturn = await this.vatReturns.save({ ...dto, status: 'draft' });
    await this.kafka.emit('mtd.vat_return.created', { vatReturnId: vatReturn.id, agencyId: dto.agencyId });
    return vatReturn;
  }

  async submitVatReturn(vatReturnId: string): Promise<MtdVatReturn> {
    const vatReturn = await this.vatReturns.findOne({ where: { id: vatReturnId } });
    if (!vatReturn) throw new NotFoundException('VAT return not found');
    if (vatReturn.status !== 'draft') throw new BadRequestException('VAT return is not in draft status');

    const submissionRef = `VAT-${Date.now()}`;

    const log = await this.submissionLogs.save({
      agencyId: vatReturn.agencyId, returnType: 'vat', periodKey: vatReturn.periodKey,
      status: 'submitted', requestPayload: vatReturn, submittedAt: new Date(),
    });

    vatReturn.status = 'submitted';
    vatReturn.submissionRef = submissionRef;
    vatReturn.submittedAt = new Date();
    await this.vatReturns.save(vatReturn);

    await this.kafka.emit('mtd.vat_return.submitted', { vatReturnId: vatReturn.id, submissionRef });
    return vatReturn;
  }

  async getVatReturns(agencyId: string, page = 1, limit = 50): Promise<{ data: MtdVatReturn[]; total: number }> {
    const [data, total] = await this.vatReturns.findAndCount({ where: { agencyId }, order: { createdAt: 'DESC' }, skip: (page - 1) * limit, take: limit });
    return { data, total };
  }

  async getVatReturn(id: string): Promise<MtdVatReturn> {
    const vatReturn = await this.vatReturns.findOne({ where: { id } });
    if (!vatReturn) throw new NotFoundException('VAT return not found');
    return vatReturn;
  }

  async getIncomeTaxEstimates(agencyId: string, userId?: string): Promise<MtdIncomeTaxEstimate[]> {
    const where: any = { agencyId };
    if (userId) where.userId = userId;
    return this.incomeTaxEstimates.find({ where, order: { createdAt: 'DESC' } });
  }

  async createIncomeTaxEstimate(dto: any): Promise<MtdIncomeTaxEstimate> {
    const estimate = await this.incomeTaxEstimates.save({ ...dto, status: 'draft' });
    await this.kafka.emit('mtd.income_tax.created', { estimateId: estimate.id, agencyId: dto.agencyId });
    return estimate;
  }

  async getSubmissionHistory(agencyId: string, returnType?: string): Promise<MtdSubmissionLog[]> {
    const where: any = { agencyId };
    if (returnType) where.returnType = returnType;
    return this.submissionLogs.find({ where, order: { createdAt: 'DESC' }, take: 100 });
  }

  async checkHmrcConnection(agencyId: string): Promise<{ connected: boolean; lastChecked: Date }> {
    const cacheKey = `mtd:hmrc:status:${agencyId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const result = { connected: true, lastChecked: new Date() };
    await this.redis.setex(cacheKey, 300, JSON.stringify(result));
    return result;
  }

  async getMtdDashboard(agencyId: string): Promise<any> {
    const currentYear = new Date().getFullYear().toString();
    const vatStats = await this.vatReturns.createQueryBuilder('v')
      .select('COUNT(*)', 'totalReturns')
      .addSelect('SUM(CASE WHEN v.status = \'submitted\' THEN 1 ELSE 0 END)', 'submitted')
      .addSelect('SUM(v.netVatDue)', 'totalVatDue')
      .where('v.agencyId = :agencyId', { agencyId })
      .andWhere('v.periodKey LIKE :year', { year: `%${currentYear}%` })
      .getRawOne();

    const taxEstimates = await this.incomeTaxEstimates.find({ where: { agencyId, taxYear: currentYear } });
    const totalEstimatedTax = taxEstimates.reduce((s, e) => s + Number(e.estimatedTax), 0);

    const pendingSubmissions = await this.submissionLogs.count({ where: { agencyId, status: 'pending' } });

    return { vatStats, totalEstimatedTax, pendingSubmissions, taxYear: currentYear };
  }
}
