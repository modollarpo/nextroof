import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { CommissionStructure, CommissionRecord, CommissionPayout, CommissionSplit } from './commission-tracking.entity';

@Injectable()
export class CommissionTrackingService {
  private readonly logger = new Logger(CommissionTrackingService.name);

  constructor(
    @InjectRepository(CommissionStructure) private structures: Repository<CommissionStructure>,
    @InjectRepository(CommissionRecord) private records: Repository<CommissionRecord>,
    @InjectRepository(CommissionPayout) private payouts: Repository<CommissionPayout>,
    @InjectRepository(CommissionSplit) private splits: Repository<CommissionSplit>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  async getStructures(agencyId: string): Promise<CommissionStructure[]> {
    return this.structures.find({ where: { agencyId, isActive: true }, order: { createdAt: 'DESC' } });
  }

  async createStructure(dto: any): Promise<CommissionStructure> {
    const structure = await this.structures.save({ ...dto, isActive: true });
    await this.kafka.emit('commission.structure.created', { structureId: structure.id, agencyId: dto.agencyId });
    return structure;
  }

  async calculateCommission(dto: any): Promise<CommissionRecord> {
    const structure = await this.structures.findOne({ where: { id: dto.structureId } });
    if (!structure) throw new NotFoundException('Commission structure not found');

    let commissionRate = 0;
    if (structure.type === 'flat' && structure.flatRate) {
      commissionRate = Number(structure.flatRate);
    } else if (structure.type === 'tiered' && structure.tiers) {
      for (const tier of structure.tiers) {
        if (dto.baseAmount >= tier.min && (!tier.max || dto.baseAmount <= tier.max)) {
          commissionRate = tier.rate;
          break;
        }
      }
    } else if (structure.type === 'percentage' && structure.flatRate) {
      commissionRate = Number(structure.flatRate);
    }

    const commissionAmount = dto.baseAmount * (commissionRate / 100);

    const record = await this.records.save({
      ...dto, commissionRate, commissionAmount, currency: structure.currency, status: 'pending',
    });

    await this.kafka.emit('commission.calculated', { recordId: record.id, agentId: dto.agentId, amount: commissionAmount });
    return record;
  }

  async approveCommission(recordId: string, dto: { approvedBy: string; notes?: string }): Promise<CommissionRecord> {
    const record = await this.records.findOne({ where: { id: recordId } });
    if (!record) throw new NotFoundException('Commission record not found');
    if (record.status !== 'pending') throw new BadRequestException('Record is not pending');

    record.status = 'approved';
    record.approvedBy = dto.approvedBy;
    record.approvedAt = new Date();
    record.notes = dto.notes;
    await this.records.save(record);

    await this.kafka.emit('commission.approved', { recordId: record.id, agentId: record.agentId, amount: record.commissionAmount });
    return record;
  }

  async payoutRecord(recordId: string): Promise<CommissionRecord> {
    const record = await this.records.findOne({ where: { id: recordId } });
    if (!record) throw new NotFoundException('Commission record not found');
    if (record.status !== 'approved') throw new BadRequestException('Only approved records can be paid out');

    record.status = 'paid';
    record.paidAt = new Date();
    await this.records.save(record);

    await this.kafka.emit('commission.paid', { recordId: record.id, agentId: record.agentId, amount: record.commissionAmount });
    return record;
  }

  async getCommissions(agencyId: string, filters?: { agentId?: string; status?: string; from?: Date; to?: Date }): Promise<{ data: CommissionRecord[]; total: number }> {
    const where: any = { agencyId };
    if (filters?.agentId) where.agentId = filters.agentId;
    if (filters?.status) where.status = filters.status;
    if (filters?.from && filters?.to) where.createdAt = Between(filters.from, filters.to);

    const [data, total] = await this.records.findAndCount({ where, order: { createdAt: 'DESC' }, take: 100 });
    return { data, total };
  }

  async createPayout(dto: any): Promise<CommissionPayout> {
    const pendingRecords = await this.records.find({
      where: { agencyId: dto.agencyId, agentId: dto.agentId, status: 'approved', createdAt: Between(new Date(dto.periodStart), new Date(dto.periodEnd)) },
    });

    if (pendingRecords.length === 0) throw new BadRequestException('No approved records to payout');

    const totalAmount = pendingRecords.reduce((s, r) => s + Number(r.commissionAmount), 0);
    const payout = await this.payouts.save({
      ...dto, totalAmount, currency: pendingRecords[0].currency, recordCount: pendingRecords.length, status: 'pending',
    });

    for (const record of pendingRecords) {
      record.payoutId = payout.id;
      record.status = 'paid';
      record.paidAt = new Date();
      await this.records.save(record);
    }

    await this.kafka.emit('commission.payout.created', { payoutId: payout.id, agentId: dto.agentId, totalAmount });
    return payout;
  }

  async getPayouts(agencyId: string, agentId?: string): Promise<CommissionPayout[]> {
    const where: any = { agencyId };
    if (agentId) where.agentId = agentId;
    return this.payouts.find({ where, order: { createdAt: 'DESC' } });
  }

  async getCommissionSummary(agencyId: string): Promise<any> {
    const stats = await this.records.createQueryBuilder('r')
      .select('SUM(r.commissionAmount)', 'totalCommission')
      .addSelect('COUNT(*)', 'totalRecords')
      .addSelect('SUM(CASE WHEN r.status = \'paid\' THEN r.commissionAmount ELSE 0 END)', 'totalPaid')
      .addSelect('SUM(CASE WHEN r.status = \'approved\' THEN r.commissionAmount ELSE 0 END)', 'totalApproved')
      .addSelect('SUM(CASE WHEN r.status = \'pending\' THEN r.commissionAmount ELSE 0 END)', 'totalPending')
      .where('r.agencyId = :agencyId', { agencyId })
      .getRawOne();
    return stats;
  }

  async getAgentLeaderboard(agencyId: string): Promise<any[]> {
    return this.records.createQueryBuilder('r')
      .select('r.agentId', 'agentId')
      .addSelect('SUM(r.commissionAmount)', 'totalCommission')
      .addSelect('COUNT(*)', 'dealCount')
      .where('r.agencyId = :agencyId', { agencyId })
      .andWhere('r.status = \'paid\'')
      .groupBy('r.agentId')
      .orderBy('SUM(r.commissionAmount)', 'DESC')
      .limit(20)
      .getRawMany();
  }

  async getSplits(agencyId: string): Promise<CommissionSplit[]> {
    return this.splits.find({ where: { agencyId, isActive: true } });
  }

  async createSplit(dto: any): Promise<CommissionSplit> {
    return this.splits.save({ ...dto, isActive: true });
  }
}
