import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog } from './mtd-compliance.entity';
import { HmrcVatService } from './hmrc/hmrc-vat.service';
import { HmrcAgentService } from './hmrc/hmrc-agent.service';
import { HmrcIncomeTaxService } from './hmrc/hmrc-income-tax.service';
import { HmrcPropertyService } from './hmrc/hmrc-property.service';
import { HmrcObligationsService } from './hmrc/hmrc-obligations.service';
import { HmrcClientService } from './hmrc/hmrc-client.service';
import { HmrcLossesService } from './hmrc/hmrc-losses.service';
import { HmrcVatLookupService } from './hmrc/hmrc-vat-lookup.service';
import { HmrcFraudValidationService } from './hmrc/hmrc-fraud-validation.service';
import { Request } from 'express';

@Injectable()
export class MtdComplianceService {
  constructor(
    @InjectRepository(MtdVatReturn) private vatReturns: Repository<MtdVatReturn>,
    @InjectRepository(MtdIncomeTaxEstimate) private incomeTaxEstimates: Repository<MtdIncomeTaxEstimate>,
    @InjectRepository(MtdSubmissionLog) private submissionLogs: Repository<MtdSubmissionLog>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
    private hmrcVat: HmrcVatService,
    private hmrcAgent: HmrcAgentService,
    private hmrcIncomeTax: HmrcIncomeTaxService,
    private hmrcProperty: HmrcPropertyService,
    private hmrcObligations: HmrcObligationsService,
    private hmrcClient: HmrcClientService,
    private hmrcLosses: HmrcLossesService,
    private hmrcVatLookup: HmrcVatLookupService,
    private hmrcFraudValidation: HmrcFraudValidationService,
  ) {}

  async createVatReturn(dto: any): Promise<MtdVatReturn> {
    const vatReturn = await this.vatReturns.save({ ...dto, status: 'draft' });
    await this.kafka.emit('mtd.vat_return.created', { vatReturnId: vatReturn.id, agencyId: dto.agencyId });
    return vatReturn;
  }

  async submitVatReturn(vatReturnId: string, agencyId: string, userId: string, req: Request): Promise<MtdVatReturn> {
    const vatReturn = await this.vatReturns.findOne({ where: { id: vatReturnId } });
    if (!vatReturn) throw new NotFoundException('VAT return not found');
    if (vatReturn.status !== 'draft') throw new BadRequestException('VAT return is not in draft status');
    if (!vatReturn.vrn) throw new BadRequestException('VRN is required for HMRC submission');

    const correlationId = `nr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const hmrcBody = {
      periodKey: vatReturn.periodKey,
      vatDuePublicFundedOrg: 0,
      vatDueOtherOrg: 0,
      totalValueSalesExVAT: Number(vatReturn.totalSales),
      totalValuePurchasesExVAT: 0,
      totalValueGoodsSuppliedExVAT: 0,
      totalAcquisitionsExVAT: 0,
      vatDue: Number(vatReturn.totalVatDue),
      vatReclaimed: Number(vatReturn.totalVatReclaimed),
      totalVatDue: Number(vatReturn.totalVatDue),
      netVatDue: Number(vatReturn.netVatDue),
      totalSalesValueExVATAndReverseCharge: 0,
      totalPurchasesValueExVATAndReverseCharge: 0,
      totalValueGoodsSuppliedExVATAndReverseCharge: 0,
      totalAcquisitionsExVATAndReverseCharge: 0,
    };

    try {
      const hmrcResult = await this.hmrcVat.submitVatReturn(
        vatReturn.vrn, agencyId, userId, req, hmrcBody,
      ) as any;

      const log = await this.submissionLogs.save({
        agencyId, returnType: 'vat', periodKey: vatReturn.periodKey,
        status: hmrcResult.status === 202 ? 'accepted' : 'rejected',
        requestPayload: hmrcBody, responsePayload: hmrcResult.data,
        submittedAt: new Date(),
      });

      vatReturn.status = hmrcResult.status === 202 ? 'submitted' : 'rejected';
      vatReturn.submissionRef = log.id;
      vatReturn.hmrcSubmissionId = hmrcResult.data?.transactionId;
      vatReturn.hmrcStatus = hmrcResult.status === 202 ? 'accepted' : 'rejected';
      vatReturn.hmrcProcessedAt = new Date();
      vatReturn.correlationId = correlationId;
      vatReturn.hmrcResponse = hmrcResult.data;
      vatReturn.submittedAt = new Date();
      await this.vatReturns.save(vatReturn);

      await this.kafka.emit('mtd.vat_return.submitted', { vatReturnId: vatReturn.id, hmrcStatus: vatReturn.hmrcStatus });
      return vatReturn;
    } catch (error) {
      const log = await this.submissionLogs.save({
        agencyId, returnType: 'vat', periodKey: vatReturn.periodKey,
        status: 'error', requestPayload: hmrcBody, errorMessage: error.message,
        submittedAt: new Date(),
      });

      vatReturn.status = 'error';
      vatReturn.submissionRef = log.id;
      vatReturn.correlationId = correlationId;
      vatReturn.hmrcResponse = { error: error.message };
      await this.vatReturns.save(vatReturn);

      throw error;
    }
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

  async checkHmrcConnection(agencyId: string, userId: string, req: Request): Promise<{ connected: boolean; environment: string; lastChecked: Date }> {
    return this.hmrcClient.checkConnection(agencyId, userId);
  }

  async getMtdDashboard(agencyId: string): Promise<any> {
    const currentYear = new Date().getFullYear().toString();
    const vatStats = await this.vatReturns.createQueryBuilder('v')
      .select('COUNT(*)', 'totalReturns')
      .addSelect('SUM(CASE WHEN v.status = \'submitted\' THEN 1 ELSE 0 END)', 'submitted')
      .addSelect('SUM(CASE WHEN v.status = \'rejected\' THEN 1 ELSE 0 END)', 'rejected')
      .addSelect('SUM(v.netVatDue)', 'totalVatDue')
      .where('v.agencyId = :agencyId', { agencyId })
      .andWhere('v.periodKey LIKE :year', { year: `%${currentYear}%` })
      .getRawOne();

    const taxEstimates = await this.incomeTaxEstimates.find({ where: { agencyId, taxYear: currentYear } });
    const totalEstimatedTax = taxEstimates.reduce((s, e) => s + Number(e.estimatedTax), 0);

    const pendingSubmissions = await this.submissionLogs.count({ where: { agencyId, status: 'pending' } });

    return { vatStats, totalEstimatedTax, pendingSubmissions, taxYear: currentYear };
  }

  async retrieveVatObligations(vrn: string, agencyId: string, userId: string, req: Request, status?: string, from?: string, to?: string) {
    return this.hmrcVat.retrieveVatObligations(vrn, agencyId, userId, req, status, from, to);
  }

  async viewVatReturn(vrn: string, periodKey: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcVat.viewVatReturn(vrn, periodKey, agencyId, userId, req);
  }

  async retrieveVatLiabilities(vrn: string, agencyId: string, userId: string, req: Request, from: string, to: string) {
    return this.hmrcVat.retrieveVatLiabilities(vrn, agencyId, userId, req, from, to);
  }

  async retrieveVatPayments(vrn: string, agencyId: string, userId: string, req: Request, from: string, to: string) {
    return this.hmrcVat.retrieveVatPayments(vrn, agencyId, userId, req, from, to);
  }

  async retrieveVatPenalties(vrn: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcVat.retrieveVatPenalties(vrn, agencyId, userId, req);
  }

  async retrieveVatCustomerInformation(vrn: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcVat.retrieveVatCustomerInformation(vrn, agencyId, userId, req);
  }

  async listBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.listBusinesses(nino, agencyId, userId, req);
  }

  async listUkPropertyBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcProperty.listUkPropertyBusinesses(nino, agencyId, userId, req);
  }

  async retrieveObligations(nino: string, agencyId: string, userId: string, req: Request, businessId?: string, from?: string, to?: string) {
    return this.hmrcObligations.retrieveBusinessIncomeSourceObligations(nino, businessId, agencyId, userId, req, from, to);
  }

  async triggerCalculation(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.triggerSelfAssessmentCalculation(nino, taxYear, agencyId, userId, req);
  }

  async listCalculations(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.listSelfAssessmentCalculations(nino, taxYear, agencyId, userId, req);
  }

  async getCalculation(nino: string, taxYear: string, calculationId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.retrieveSelfAssessmentCalculation(nino, taxYear, calculationId, agencyId, userId, req);
  }

  async createAgentAuthRequest(agencyId: string, userId: string, req: Request, body: { service: 'mtd-vat' | 'mtd-it'; clientIdentifier?: string }) {
    return this.hmrcAgent.createAuthorisationRequest(agencyId, userId, req, body);
  }

  async checkAgentAuthStatus(agencyId: string, userId: string, req: Request, authorisationId: string) {
    return this.hmrcAgent.checkAuthorisationStatus(agencyId, userId, req, authorisationId);
  }

  async cancelAgentAuthRequest(agencyId: string, userId: string, req: Request, authorisationId: string) {
    return this.hmrcAgent.cancelAuthorisationRequest(agencyId, userId, req, authorisationId);
  }

  async getSelfAssessmentAccounts(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcObligations.retrieveSelfAssessmentAccounts(nino, agencyId, userId, req);
  }

  // ── Self-Employment Business ──────────────────────────────

  async getBusinessDetails(nino: string, businessId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.getBusinessDetails(nino, businessId, agencyId, userId, req);
  }

  async submitSelfEmploymentPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcIncomeTax.submitSelfEmploymentPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body);
  }

  async getSelfEmploymentPeriodicSummaries(nino: string, businessId: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    return this.hmrcIncomeTax.getSelfEmploymentPeriodicSummaries(nino, businessId, agencyId, userId, req, from, to);
  }

  async getSelfEmploymentAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.getSelfEmploymentAnnualSummary(nino, businessId, taxYear, agencyId, userId, req);
  }

  async submitSelfEmploymentAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcIncomeTax.submitSelfEmploymentAnnualSummary(nino, businessId, taxYear, agencyId, userId, req, body);
  }

  // ── Individual Details & Income ───────────────────────────

  async getIndividualDetails(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcIncomeTax.getIndividualDetails(nino, agencyId, userId, req);
  }

  async getEmploymentIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    return this.hmrcIncomeTax.getEmploymentIncome(nino, agencyId, userId, req, taxYear);
  }

  async getSelfEmploymentIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    return this.hmrcIncomeTax.getSelfEmploymentIncome(nino, agencyId, userId, req, taxYear);
  }

  async getPropertyIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    return this.hmrcIncomeTax.getPropertyIncome(nino, agencyId, userId, req, taxYear);
  }

  // ── Property Business (extra endpoints) ───────────────────

  async getUkPropertyPeriodicSummaries(nino: string, businessId: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    return this.hmrcProperty.retrieveUkPropertyPeriodicSummaries(nino, businessId, from ?? '', to ?? '', agencyId, userId, req);
  }

  async submitUkPropertyPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcProperty.submitUkPropertyPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body as any);
  }

  async getUkPropertyAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcProperty.retrieveUkPropertyAnnualSummary(nino, businessId, taxYear, agencyId, userId, req);
  }

  async submitUkPropertyAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcProperty.submitUkPropertyAnnualSummary(nino, businessId, taxYear, agencyId, userId, req, body);
  }

  async listForeignPropertyBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcProperty.listForeignPropertyBusinesses(nino, agencyId, userId, req);
  }

  async submitForeignPropertyPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcProperty.submitForeignPropertyPeriodicSummary(nino, businessId, periodStart, periodEnd, agencyId, userId, req, body);
  }

  // ── Obligations (extra endpoints) ─────────────────────────

  async getEndOfPeriodStatementObligations(nino: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    return this.hmrcObligations.retrieveEndOfPeriodStatementObligations(nino, agencyId, userId, req, from, to);
  }

  async submitEndOfPeriodStatement(nino: string, businessId: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcObligations.submitEndOfPeriodStatement(nino, businessId, agencyId, userId, req, body);
  }

  async getFinalDeclarationObligations(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcObligations.retrieveFinalDeclarationObligations(nino, taxYear, agencyId, userId, req);
  }

  async submitFinalDeclaration(nino: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcObligations.submitSelfAssessmentFinalDeclaration(nino, taxYear, agencyId, userId, req, body);
  }

  // ── Losses ────────────────────────────────────────────────

  async listLosses(nino: string, agencyId: string, userId: string, req: Request, lossType?: string) {
    return this.hmrcLosses.listLosses(nino, agencyId, userId, req, lossType);
  }

  async getLossDetails(nino: string, lossId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcLosses.getLossDetails(nino, lossId, agencyId, userId, req);
  }

  async carryForwardLoss(nino: string, lossType: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcLosses.carryForwardLoss(nino, lossType, taxYear, agencyId, userId, req, body);
  }

  async updateLossAmount(nino: string, lossId: string, agencyId: string, userId: string, req: Request, body: { amount: number }) {
    return this.hmrcLosses.updateLossAmount(nino, lossId, agencyId, userId, req, body);
  }

  async deleteLoss(nino: string, lossId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcLosses.deleteLoss(nino, lossId, agencyId, userId, req);
  }

  async getBroughtForwardLosses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcLosses.getBroughtForwardLosses(nino, agencyId, userId, req);
  }

  async useBroughtForwardLoss(nino: string, lossId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcLosses.useBroughtForwardLoss(nino, lossId, taxYear, agencyId, userId, req, body);
  }

  async createLoss(nino: string, lossType: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcLosses.createLoss(nino, lossType, agencyId, userId, req, body);
  }

  // ── VAT Lookup (application-restricted) ───────────────────

  async checkVatNumber(vrn: string) {
    return this.hmrcVatLookup.checkVatNumber(vrn);
  }

  async checkVatNumberWithDate(vrn: string, checkDate: string) {
    return this.hmrcVatLookup.checkVatNumberWithDate(vrn, checkDate);
  }

  // ── Fraud Prevention Headers ──────────────────────────────

  async validateFraudHeaders(req: Request, userId: string) {
    return this.hmrcFraudValidation.validateHeaders(req, userId);
  }

  async getSampleFraudHeaders(req: Request, userId: string) {
    return this.hmrcFraudValidation.buildSampleHeaders(req, userId);
  }
}
