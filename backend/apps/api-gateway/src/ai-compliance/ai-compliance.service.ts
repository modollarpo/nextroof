import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThanOrEqual, In } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import PDFDocument from 'pdfkit';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { Property } from '../common/entities/entities';
import { StorageService } from '../common/storage/storage.interface';
import { AiComplianceCheck, AiComplianceCertificate, AiRenewalSchedule } from './ai-compliance.entity';

@Injectable()
export class AiComplianceService {
  private readonly logger = new Logger(AiComplianceService.name);

  constructor(
    @InjectRepository(AiComplianceCheck) private checks: Repository<AiComplianceCheck>,
    @InjectRepository(AiComplianceCertificate) private certificates: Repository<AiComplianceCertificate>,
    @InjectRepository(AiRenewalSchedule) private renewalSchedules: Repository<AiRenewalSchedule>,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
    private storage: StorageService,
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

  /** Generate + persist a downloadable PDF for a certificate */
  async generateCertificatePdf(certificateId: string, agencyId: string): Promise<{ url: string }> {
    const cert = await this.certificates.findOne({ where: { id: certificateId, agencyId } });
    if (!cert) throw new NotFoundException('Certificate not found');

    const property = await this.properties.findOne({ where: { id: cert.propertyId } });
    const address = property
      ? [property.addressLine1, property.addressLine2, property.city, property.postcode].filter(Boolean).join(', ')
      : cert.propertyId;

    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const buffers: Buffer[] = [];
    doc.on('data', (b: Buffer) => buffers.push(b));
    const done = new Promise<void>(resolve => doc.on('end', () => resolve()));

    // Header band
    doc.rect(0, 0, doc.page.width, 110).fill('#0f172a');
    doc.fillColor('#14b8a6').font('Helvetica-Bold').fontSize(22).text('NEXTROOF', 48, 34);
    doc.fillColor('#ffffff').font('Helvetica').fontSize(11).text('AI Compliance Certificate', 48, 66);

    // Body
    doc.y = 150;
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(19)
      .text('Certificate of Compliance', { align: 'center' });
    doc.moveDown(2);

    const label = (t: string, v: string) => {
      doc.font('Helvetica').fontSize(10).fillColor('#64748b').text(t, 48, doc.y);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(v || '—', 210, doc.y - 13);
      doc.moveDown(0.85);
    };

    label('Certificate Type', cert.certificateType);
    label('Property', address);
    label('Status', cert.status);
    label('Valid From', new Date(cert.validFrom).toLocaleDateString('en-GB'));
    label('Valid Until', new Date(cert.validUntil).toLocaleDateString('en-GB'));
    label('Overall Score', `${Number(cert.overallScore ?? 0)} / 100`);
    label('Checks Passed', `${cert.checksPassed ?? 0} of ${cert.checksTotal ?? 0}`);
    label('Issued At', cert.issuedAt ? new Date(cert.issuedAt).toLocaleDateString('en-GB') : '—');
    label('Certificate ID', cert.id);

    doc.moveDown(1.5);
    doc.font('Helvetica').fontSize(8.5).fillColor('#94a3b8').text(
      'Generated by NextRoof AI Compliance. This certificate is produced automatically from AutoCert compliance checks and does not replace professional certification.',
      { align: 'center' },
    );

    doc.end();
    await done;
    const pdf = Buffer.concat(buffers);

    const bucket = this.config.get('STORAGE_COMPLIANCE_BUCKET', 'compliance');
    const key = `certificates/${cert.propertyId}/${cert.id}.pdf`;
    const uploaded = await this.storage.upload(bucket, key, pdf, { contentType: 'application/pdf', public: true });
    const base = this.config.get('STORAGE_PUBLIC_BASE_URL', '');
    const url = uploaded.url || uploaded.signedUrl || `${base.replace(/\/+$/, '')}/${key}`;

    cert.documentUrl = url;
    await this.certificates.save(cert);
    return { url };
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

  // ── Stats (agency dashboard) ──────────────────────────────
  async getStats(agencyId: string): Promise<any> {
    const now = new Date();
    const upcoming = new Date(now.getTime() + 30 * 86400000);

    const [allChecks, allActiveRenewals, certificates] = await Promise.all([
      this.checks.find({ where: { agencyId }, order: { createdAt: 'DESC' } }),
      this.renewalSchedules.find({ where: { agencyId, status: 'active', nextRenewalDate: LessThanOrEqual(upcoming) } }),
      this.certificates.find({ where: { agencyId } }),
    ]);

    const completed = allChecks.filter(c => c.status === 'completed' && c.score != null);
    const compliant = completed.filter(c => Number(c.score) >= 80).length;
    const nonCompliant = completed.length - compliant;
    const overallScore = completed.length
      ? Math.round(completed.reduce((s, c) => s + Number(c.score), 0) / completed.length)
      : 0;

    return {
      totalChecks: allChecks.length,
      compliant,
      nonCompliant,
      renewalsDue: allActiveRenewals.length,
      activeCertificates: certificates.filter(c => c.status === 'active').length,
      overallScore,
    };
  }

  // ── Renewals list (agency dashboard) ──────────────────────
  async getRenewals(agencyId: string): Promise<any> {
    const now = new Date();
    const upcoming = new Date(now.getTime() + 30 * 86400000);

    const due = await this.renewalSchedules.find({
      where: { agencyId, status: 'active', nextRenewalDate: LessThanOrEqual(upcoming) },
      order: { nextRenewalDate: 'ASC' },
    });

    const propertyIds = [...new Set(due.map(r => r.propertyId))];
    const props = propertyIds.length
      ? await this.properties.find({ where: { id: In(propertyIds) } })
      : [];
    const addressByProp = new Map(props.map(p => [p.id, `${p.addressLine1}, ${p.city}`]));

    return {
      renewals: due.map(r => {
        const expiryDate = r.nextRenewalDate ?? r.currentExpiryDate;
        const daysLeft = Math.max(0, Math.ceil((new Date(expiryDate).getTime() - now.getTime()) / 86400000));
        return {
          id: r.id,
          propertyId: r.propertyId,
          propertyAddress: addressByProp.get(r.propertyId) ?? r.propertyId,
          certificateType: r.documentType,
          expiryDate: new Date(expiryDate).toISOString().slice(0, 10),
          daysLeft,
          urgent: daysLeft <= 14,
          autoRenew: r.autoRenew,
        };
      }),
    };
  }

  // ── Checks list (agency dashboard) ────────────────────────
  async getChecks(agencyId: string, limit = 50): Promise<any> {
    const rows = await this.checks.find({
      where: { agencyId },
      order: { createdAt: 'DESC' },
      take: limit,
    });

    const propertyIds = [...new Set(rows.map(r => r.propertyId))];
    const props = propertyIds.length
      ? await this.properties.find({ where: { id: In(propertyIds) } })
      : [];
    const addressByProp = new Map(props.map(p => [p.id, `${p.addressLine1}, ${p.city}`]));

    return {
      checks: rows.map(c => {
        const score = Number(c.score ?? 0);
        return {
          id: c.id,
          propertyId: c.propertyId,
          propertyAddress: addressByProp.get(c.propertyId) ?? c.propertyId,
          checkType: c.checkType,
          status: c.status === 'completed' ? (score >= 80 ? 'compliant' : 'non-compliant') : c.status,
          score,
          checksPassed: c.result?.checksPassed ?? (score >= 80 ? 1 : 0),
          totalChecks: c.result?.totalChecks ?? 1,
          lastCheckDate: c.checkedAt ? new Date(c.checkedAt).toISOString().slice(0, 10) : null,
          nextCheckDate: c.nextCheckAt ? new Date(c.nextCheckAt).toISOString().slice(0, 10) : null,
        };
      }),
    };
  }

  // ── Run a check by propertyId (POST /ai-compliance/checks) ──
  async runCheckByPropertyId(propertyId: string, agencyId: string, checkType = 'comprehensive'): Promise<any> {
    return this.runPropertyCheck(propertyId, { agencyId, checkType });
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
