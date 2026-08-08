import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiComplianceCheck, AiComplianceCertificate, AiRenewalSchedule } from './ai-compliance.entity';

@Injectable()
export class AiComplianceService {
  private readonly logger = new Logger(AiComplianceService.name);

  constructor(
    @InjectRepository(AiComplianceCheck) private checks: Repository<AiComplianceCheck>,
    @InjectRepository(AiComplianceCertificate) private certificates: Repository<AiComplianceCertificate>,
    @InjectRepository(AiRenewalSchedule) private renewalSchedules: Repository<AiRenewalSchedule>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  async runPropertyCheck(propertyId: string, dto: any): Promise<AiComplianceCheck> {
    const check = await this.checks.save({
      agencyId: dto.agencyId, propertyId, checkType: dto.checkType,
      status: 'running', modelVersion: dto.modelVersion || 'gpt-4o',
    });

    try {
      const result = await this.ai.chatCompletion([
        { role: 'system', content: `You are a UK property compliance expert. Perform a ${dto.checkType} compliance check. Return JSON with: { passed: boolean, score: number, issues: [], recommendations: [], details: {} }` },
        { role: 'user', content: `Perform ${dto.checkType} compliance check for property ${propertyId}` },
      ], { responseFormat: { type: 'json_object' }, temperature: 0.1 });

      const parsed = JSON.parse(result.content || '{}');

      check.status = 'completed';
      check.result = parsed;
      check.score = parsed.score || 0;
      check.issues = parsed.issues || [];
      check.recommendations = parsed.recommendations || [];
      check.checkedAt = new Date();
      check.nextCheckAt = new Date(Date.now() + 90 * 86400000);
    } catch (err) {
      check.status = 'failed';
      check.result = { error: (err as Error).message };
    }

    await this.checks.save(check);
    await this.kafka.emit('ai_compliance.check.completed', { checkId: check.id, propertyId, status: check.status, score: check.score });
    return check;
  }

  async getComplianceHistory(propertyId: string): Promise<AiComplianceCheck[]> {
    return this.checks.find({ where: { propertyId }, order: { createdAt: 'DESC' } });
  }

  async generateCertificate(dto: any): Promise<AiComplianceCertificate> {
    const certificate = await this.certificates.save({
      ...dto, issuedAt: new Date(), status: 'active',
    });
    await this.kafka.emit('ai_compliance.certificate.issued', { certificateId: certificate.id, propertyId: dto.propertyId });
    return certificate;
  }

  async getCertificates(agencyId: string, propertyId?: string): Promise<AiComplianceCertificate[]> {
    const where: any = { agencyId };
    if (propertyId) where.propertyId = propertyId;
    return this.certificates.find({ where, order: { createdAt: 'DESC' } });
  }

  async createRenewalSchedule(dto: any): Promise<AiRenewalSchedule> {
    const nextRenewalDate = new Date(dto.currentExpiryDate);
    nextRenewalDate.setDate(nextRenewalDate.getDate() - dto.renewalLeadTimeDays);

    return this.renewalSchedules.save({ ...dto, nextRenewalDate, status: 'active' });
  }

  async getRenewalDashboard(agencyId: string): Promise<any> {
    const now = new Date();
    const upcoming = new Date(now.getTime() + 30 * 86400000);

    const expiringSoon = await this.renewalSchedules.find({
      where: { agencyId, status: 'active', nextRenewalDate: LessThanOrEqual(upcoming) },
      order: { nextRenewalDate: 'ASC' },
    });

    const allActive = await this.renewalSchedules.count({ where: { agencyId, status: 'active' } });

    return { totalActive: allActive, expiringSoon: expiringSoon.length, renewals: expiringSoon };
  }

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async processRenewalReminders(): Promise<void> {
    this.logger.log('Processing renewal reminders...');
    const now = new Date();
    const upcoming = new Date(now.getTime() + 30 * 86400000);

    const dueRenewals = await this.renewalSchedules.find({
      where: { status: 'active', nextRenewalDate: LessThanOrEqual(upcoming) },
    });

    for (const renewal of dueRenewals) {
      await this.kafka.emit('ai_compliance.renewal.reminder', {
        renewalId: renewal.id, propertyId: renewal.propertyId,
        documentType: renewal.documentType, expiryDate: renewal.currentExpiryDate,
      });
      renewal.lastReminderAt = now;
      await this.renewalSchedules.save(renewal);
    }

    this.logger.log(`Processed ${dueRenewals.length} renewal reminders`);
  }

  async bulkCheck(agencyId: string, propertyIds: string[], checkType: string): Promise<any[]> {
    const results = await Promise.allSettled(
      propertyIds.map(pid => this.runPropertyCheck(pid, { agencyId, checkType })),
    );
    return results.map((r, i) => ({ propertyId: propertyIds[i], status: r.status, result: r.status === 'fulfilled' ? r.value : r.reason }));
  }

  async generateComplianceReport(propertyId: string): Promise<any> {
    const checks = await this.checks.find({ where: { propertyId }, order: { createdAt: 'DESC' } });
    const certs = await this.certificates.find({ where: { propertyId }, order: { createdAt: 'DESC' } });

    const latestChecks = checks.slice(0, 10);
    const avgScore = latestChecks.length > 0 ? latestChecks.reduce((s, c) => s + Number(c.score || 0), 0) / latestChecks.length : 0;

    return {
      propertyId, generatedAt: new Date(),
      overallScore: avgScore,
      totalChecks: checks.length,
      activeCertificates: certs.filter(c => c.status === 'active').length,
      recentChecks: latestChecks.map(c => ({ checkType: c.checkType, score: c.score, status: c.status, checkedAt: c.checkedAt })),
      allIssues: checks.flatMap(c => c.issues || []),
      allRecommendations: checks.flatMap(c => c.recommendations || []),
    };
  }
}
