import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { FeeStructure, FeeAgreement, FeeInvoice, FeeDiscount } from './fee-management.entity';

@Injectable()
export class FeeManagementService {
  private readonly logger = new Logger(FeeManagementService.name);

  constructor(
    @InjectRepository(FeeStructure) private feeStructures: Repository<FeeStructure>,
    @InjectRepository(FeeAgreement) private agreements: Repository<FeeAgreement>,
    @InjectRepository(FeeInvoice) private feeInvoices: Repository<FeeInvoice>,
    @InjectRepository(FeeDiscount) private discounts: Repository<FeeDiscount>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  async getStructures(agencyId: string): Promise<FeeStructure[]> {
    return this.feeStructures.find({ where: { agencyId, isActive: true }, order: { createdAt: 'DESC' } });
  }

  async createStructure(dto: any): Promise<FeeStructure> {
    const structure = await this.feeStructures.save({ ...dto, isActive: true });
    await this.kafka.emit('fee.structure.created', { structureId: structure.id, agencyId: dto.agencyId });
    return structure;
  }

  async calculateFee(dto: any): Promise<{ amount: number; vatAmount: number; total: number; rate: number }> {
    const structure = await this.feeStructures.findOne({ where: { id: dto.feeStructureId } });
    if (!structure) throw new NotFoundException('Fee structure not found');

    let amount = 0;
    if (structure.calculationType === 'percentage') {
      amount = dto.baseAmount * (Number(structure.baseRate) / 100);
    } else if (structure.calculationType === 'fixed') {
      amount = Number(structure.baseRate);
    } else if (structure.calculationType === 'tiered' && structure.tiers) {
      for (const tier of structure.tiers) {
        if (dto.baseAmount >= tier.min && (!tier.max || dto.baseAmount <= tier.max)) {
          amount = dto.baseAmount * (tier.rate / 100);
          break;
        }
      }
    }

    if (dto.discountCode) {
      const discount = await this.validateDiscount(dto.discountCode, structure.feeType, amount);
      if (discount) amount -= discount;
    }

    const vatAmount = structure.vatApplicable ? amount * (Number(structure.vatRate) / 100) : 0;
    const total = amount + vatAmount;

    return { amount, vatAmount, total, rate: Number(structure.baseRate) };
  }

  async createAgreement(dto: any): Promise<FeeAgreement> {
    const agreement = await this.agreements.save({ ...dto, status: 'active' });
    await this.kafka.emit('fee.agreement.created', { agreementId: agreement.id, agencyId: dto.agencyId });
    return agreement;
  }

  async getAgreements(agencyId: string, clientId?: string): Promise<FeeAgreement[]> {
    const where: any = { agencyId, status: 'active' };
    if (clientId) where.clientId = clientId;
    return this.agreements.find({ where, order: { createdAt: 'DESC' } });
  }

  async generateInvoice(dto: any): Promise<FeeInvoice> {
    const agreement = await this.agreements.findOne({ where: { id: dto.feeAgreementId } });
    if (!agreement) throw new NotFoundException('Fee agreement not found');

    const feeInv = await this.feeInvoices.save({
      agencyId: agreement.agencyId, clientId: agreement.clientId, feeAgreementId: agreement.id,
      propertyId: agreement.propertyId, periodStart: new Date(dto.periodStart), periodEnd: new Date(dto.periodEnd),
      description: dto.description, amount: agreement.agreedAmount, vatAmount: 0,
      total: agreement.agreedAmount, currency: agreement.currency, status: 'issued',
    });

    await this.kafka.emit('fee.invoice.generated', { feeInvoiceId: feeInv.id, agencyId: agreement.agencyId });
    return feeInv;
  }

  async getInvoices(agencyId: string, page = 1, limit = 50): Promise<{ data: FeeInvoice[]; total: number }> {
    const [data, total] = await this.feeInvoices.findAndCount({ where: { agencyId }, order: { createdAt: 'DESC' }, skip: (page - 1) * limit, take: limit });
    return { data, total };
  }

  async recordPayment(feeInvoiceId: string, dto: { paymentReference: string; amount: number }): Promise<FeeInvoice> {
    const invoice = await this.feeInvoices.findOne({ where: { id: feeInvoiceId } });
    if (!invoice) throw new NotFoundException('Fee invoice not found');
    invoice.status = 'paid';
    await this.feeInvoices.save(invoice);
    await this.kafka.emit('fee.invoice.paid', { feeInvoiceId: invoice.id, amount: dto.amount });
    return invoice;
  }

  async createDiscount(dto: any): Promise<FeeDiscount> {
    return this.discounts.save({ ...dto, usedCount: 0, isActive: true });
  }

  async getDiscounts(agencyId: string): Promise<FeeDiscount[]> {
    return this.discounts.find({ where: { agencyId, isActive: true } });
  }

  async validateDiscount(code: string, feeType: string, amount: number): Promise<number> {
    const discount = await this.discounts.findOne({ where: { code, isActive: true } });
    if (!discount) return 0;
    const now = new Date();
    if (now < discount.validFrom || now > discount.validUntil) return 0;
    if (discount.maxUses && discount.usedCount >= discount.maxUses) return 0;
    if (discount.applicableFeeTypes && !discount.applicableFeeTypes.includes(feeType)) return 0;

    if (discount.discountType === 'percentage') {
      return amount * (Number(discount.value) / 100);
    }
    return Number(discount.value);
  }

  async getFeeRevenue(agencyId: string): Promise<any> {
    return this.feeInvoices.createQueryBuilder('fi')
      .select('SUM(fi.total)', 'totalRevenue')
      .addSelect('SUM(CASE WHEN fi.status = \'paid\' THEN fi.total ELSE 0 END)', 'totalPaid')
      .addSelect('SUM(CASE WHEN fi.status IN (\'issued\',\'overdue\') THEN fi.total ELSE 0 END)', 'totalOutstanding')
      .addSelect('COUNT(*)', 'invoiceCount')
      .where('fi.agencyId = :agencyId', { agencyId })
      .getRawOne();
  }

  async getClientFeeSummary(agencyId: string, clientId: string): Promise<any> {
    return this.feeInvoices.createQueryBuilder('fi')
      .select('SUM(fi.total)', 'totalFees')
      .addSelect('SUM(CASE WHEN fi.status = \'paid\' THEN fi.total ELSE 0 END)', 'totalPaid')
      .addSelect('COUNT(*)', 'invoiceCount')
      .where('fi.agencyId = :agencyId', { agencyId })
      .andWhere('fi.clientId = :clientId', { clientId })
      .getRawOne();
  }
}
