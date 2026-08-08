import {
  Injectable, Logger, BadRequestException, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  InfoSheetType,
  InfoSheetRecord,
  InfoSheetTemplate,
  InfoSheetAudit,
} from './info-sheet.entity';
import {
  SendInfoSheetDto,
  BulkSendInfoSheetsDto,
  AcknowledgeInfoSheetDto,
  CreateInfoSheetTemplateDto,
  UpdateInfoSheetTemplateDto,
  GetAuditHistoryDto,
} from './dto/info-sheet-tracking.dto';

@Injectable()
export class InfoSheetTrackingService {
  private readonly logger = new Logger(InfoSheetTrackingService.name);

  constructor(
    @InjectRepository(InfoSheetType)
    private readonly typeRepo: Repository<InfoSheetType>,
    @InjectRepository(InfoSheetRecord)
    private readonly recordRepo: Repository<InfoSheetRecord>,
    @InjectRepository(InfoSheetTemplate)
    private readonly templateRepo: Repository<InfoSheetTemplate>,
    @InjectRepository(InfoSheetAudit)
    private readonly auditRepo: Repository<InfoSheetAudit>,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  // ── Info Sheet Types ───────────────────────────────────────

  async getInfoSheetTypes(regionCode?: string): Promise<InfoSheetType[]> {
    const where: Record<string, any> = { isActive: true };
    if (regionCode) where.regionCode = regionCode;

    return this.typeRepo.find({
      where,
      order: { category: 'ASC', name: 'ASC' },
    });
  }

  async getInfoSheetRecords(agencyId: string, page = 1, limit = 50, status?: string): Promise<{ sheets: InfoSheetRecord[]; total: number }> {
    const where: Record<string, any> = { agencyId };
    if (status && status !== 'all') where.status = status;
    const [sheets, total] = await this.recordRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { sheets, total };
  }

  async getInfoSheetRecord(id: string, agencyId: string): Promise<InfoSheetRecord> {
    const record = await this.recordRepo.findOne({ where: { id, agencyId } });
    if (!record) throw new NotFoundException('Info sheet not found');
    return record;
  }

  // ── Send Info Sheet ────────────────────────────────────────

  async sendInfoSheet(
    dto: SendInfoSheetDto,
    userId: string,
    agencyId: string,
  ): Promise<InfoSheetRecord> {
    const infoSheetType = await this.typeRepo.findOne({
      where: { id: dto.infoSheetTypeId },
    });
    if (!infoSheetType) throw new NotFoundException(`Info sheet type ${dto.infoSheetTypeId} not found`);

    // Generate document from template
    const document = await this.generateInfoSheetDocument(
      dto.tenancyId,
      dto.infoSheetTypeId,
    );

    // Create record
    const record = this.recordRepo.create({
      tenancyId: dto.tenancyId,
      propertyId: '', // Would be resolved from tenancy
      agencyId,
      infoSheetTypeId: dto.infoSheetTypeId,
      tenantId: dto.tenantId,
      deliveryMethod: dto.deliveryMethod ?? infoSheetType.deliveryMethod,
      documentUrl: document.url,
      sentBy: userId,
      status: 'sent',
      deliveredAt: new Date(),
      notes: dto.customMessage,
      deliveryProof: {
        generatedAt: new Date().toISOString(),
        method: dto.deliveryMethod ?? infoSheetType.deliveryMethod,
      },
    });

    const saved = await this.recordRepo.save(record);

    await this.kafka.emit('info_sheet.sent', {
      recordId: saved.id,
      tenancyId: dto.tenancyId,
      infoSheetTypeId: dto.infoSheetTypeId,
      agencyId,
      deliveryMethod: saved.deliveryMethod,
    });

    return saved;
  }

  async bulkSendInfoSheets(
    dto: BulkSendInfoSheetsDto,
    userId: string,
    agencyId: string,
  ): Promise<{ results: Array<{ tenancyId: string; status: string; recordId?: string; error?: string }> }> {
    const results: Array<{ tenancyId: string; status: string; recordId?: string; error?: string }> = [];

    // Get all info sheet types if none specified
    let infoSheetTypes = await this.typeRepo.find({ where: { isActive: true, mandatory: true } });
    if (dto.infoSheetTypeId) {
      infoSheetTypes = infoSheetTypes.filter(t => t.id === dto.infoSheetTypeId);
    }

    for (const tenancyId of dto.tenancyIds) {
      for (const sheetType of infoSheetTypes) {
        try {
          const record = await this.sendInfoSheet(
            {
              tenancyId,
              infoSheetTypeId: sheetType.id,
              deliveryMethod: dto.deliveryMethod,
            },
            userId,
            agencyId,
          );

          results.push({
            tenancyId,
            status: 'sent',
            recordId: record.id,
          });
        } catch (err) {
          results.push({
            tenancyId,
            status: 'failed',
            error: (err as Error).message,
          });
        }
      }
    }

    return { results };
  }

  // ── Acknowledgement ────────────────────────────────────────

  async acknowledgeInfoSheet(
    dto: AcknowledgeInfoSheetDto,
    userId: string,
  ): Promise<InfoSheetRecord> {
    const record = await this.recordRepo.findOne({
      where: { id: dto.recordId },
    });
    if (!record) throw new NotFoundException(`Info sheet record ${dto.recordId} not found`);
    if (record.status === 'acknowledged') {
      throw new BadRequestException('Info sheet already acknowledged');
    }

    record.status = 'acknowledged';
    record.acknowledgedAt = new Date();
    record.acknowledgedBy = dto.tenantId;
    if (dto.notes) record.notes = dto.notes;

    const saved = await this.recordRepo.save(record);

    await this.kafka.emit('info_sheet.acknowledged', {
      recordId: saved.id,
      tenancyId: saved.tenancyId,
      tenantId: dto.tenantId,
      infoSheetTypeId: saved.infoSheetTypeId,
    });

    return saved;
  }

  // ── Status Checks ──────────────────────────────────────────

  async getTenancyInfoSheetStatus(tenancyId: string): Promise<{
    tenancyId: string;
    totalRequired: number;
    totalDelivered: number;
    totalPending: number;
    totalOverdue: number;
    complianceScore: number;
    sheets: Array<{
      infoSheetTypeId: string;
      name: string;
      category: string;
      mandatory: boolean;
      status: string;
      deliveredAt?: Date;
      acknowledgedAt?: Date;
    }>;
  }> {
    const allTypes = await this.typeRepo.find({ where: { isActive: true } });
    const records = await this.recordRepo.find({
      where: { tenancyId },
      order: { createdAt: 'DESC' },
    });

    // Deduplicate records by type (keep latest)
    const latestRecords = new Map<string, InfoSheetRecord>();
    for (const record of records) {
      if (!latestRecords.has(record.infoSheetTypeId)) {
        latestRecords.set(record.infoSheetTypeId, record);
      }
    }

    const sheets = allTypes.map(type => {
      const record = latestRecords.get(type.id);
      return {
        infoSheetTypeId: type.id,
        name: type.name,
        category: type.category,
        mandatory: type.mandatory,
        status: record?.status ?? 'pending',
        deliveredAt: record?.deliveredAt,
        acknowledgedAt: record?.acknowledgedAt,
      };
    });

    const totalRequired = allTypes.filter(t => t.mandatory).length;
    const delivered = sheets.filter(s => s.status === 'sent' || s.status === 'acknowledged').length;
    const pending = sheets.filter(s => s.status === 'pending').length;
    const overdue = sheets.filter(s => s.status === 'overdue').length;

    return {
      tenancyId,
      totalRequired,
      totalDelivered: delivered,
      totalPending: pending,
      totalOverdue: overdue,
      complianceScore: totalRequired > 0 ? (delivered / totalRequired) * 100 : 100,
      sheets,
    };
  }

  async getPropertyInfoSheetStatus(propertyId: string): Promise<{
    propertyId: string;
    tenancies: Array<{
      tenancyId: string;
      complianceScore: number;
      totalRequired: number;
      totalDelivered: number;
    }>;
  }> {
    // In production, query all tenancies for the property
    const records = await this.recordRepo.find({ where: { propertyId } });

    const tenancyMap = new Map<string, InfoSheetRecord[]>();
    for (const record of records) {
      if (!tenancyMap.has(record.tenancyId)) {
        tenancyMap.set(record.tenancyId, []);
      }
      tenancyMap.get(record.tenancyId)!.push(record);
    }

    const tenancies = Array.from(tenancyMap.entries()).map(([tenancyId, recs]) => {
      const delivered = recs.filter(r => r.status === 'sent' || r.status === 'acknowledged').length;
      return {
        tenancyId,
        totalRequired: recs.length,
        totalDelivered: delivered,
        complianceScore: recs.length > 0 ? (delivered / recs.length) * 100 : 0,
      };
    });

    return { propertyId, tenancies };
  }

  async getAgencyComplianceDashboard(agencyId: string): Promise<{
    agencyId: string;
    totalTenancies: number;
    overallComplianceScore: number;
    totalRequired: number;
    totalDelivered: number;
    totalPending: number;
    totalOverdue: number;
    byCategory: Record<string, { required: number; delivered: number; overdue: number }>;
    recentActivity: InfoSheetRecord[];
  }> {
    const records = await this.recordRepo.find({
      where: { agencyId },
      order: { createdAt: 'DESC' },
      take: 100,
    });

    const allTypes = await this.typeRepo.find({ where: { isActive: true } });

    const totalRequired = allTypes.filter(t => t.mandatory).length;
    const delivered = records.filter(r => r.status === 'sent' || r.status === 'acknowledged').length;
    const pending = records.filter(r => r.status === 'pending').length;
    const overdue = records.filter(r => r.status === 'overdue').length;

    // Group by category
    const byCategory: Record<string, { required: number; delivered: number; overdue: number }> = {};
    for (const type of allTypes) {
      if (!byCategory[type.category]) {
        byCategory[type.category] = { required: 0, delivered: 0, overdue: 0 };
      }
      if (type.mandatory) byCategory[type.category].required++;
    }

    for (const record of records) {
      const type = allTypes.find(t => t.id === record.infoSheetTypeId);
      if (type && byCategory[type.category]) {
        if (record.status === 'sent' || record.status === 'acknowledged') {
          byCategory[type.category].delivered++;
        } else if (record.status === 'overdue') {
          byCategory[type.category].overdue++;
        }
      }
    }

    // Count unique tenancies
    const uniqueTenancies = new Set(records.map(r => r.tenancyId));

    return {
      agencyId,
      totalTenancies: uniqueTenancies.size,
      overallComplianceScore: totalRequired > 0 ? (delivered / totalRequired) * 100 : 100,
      totalRequired,
      totalDelivered: delivered,
      totalPending: pending,
      totalOverdue: overdue,
      byCategory,
      recentActivity: records.slice(0, 20),
    };
  }

  async getInfoSheetStats(agencyId: string): Promise<{
    total: number;
    compliant: number;
    pending: number;
    nonCompliant: number;
  }> {
    const records = await this.recordRepo.find({ where: { agencyId } });
    const compliant = records.filter(r => r.status === 'sent' || r.status === 'acknowledged').length;
    const pending = records.filter(r => r.status === 'pending').length;
    const nonCompliant = records.filter(r => r.status === 'overdue').length;
    return { total: records.length, compliant, pending, nonCompliant };
  }

  async getOverdueInfoSheets(agencyId: string): Promise<{
    totalOverdue: number;
    tenancies: Array<{
      tenancyId: string;
      propertyId: string;
      overdueSheets: Array<{
        infoSheetTypeId: string;
        name: string;
        category: string;
        overdueSince: Date;
      }>;
    }>;
  }> {
    const allTypes = await this.typeRepo.find({
      where: { isActive: true, mandatory: true },
    });

    // In production, query tenancies with overdue records
    const overdueRecords = await this.recordRepo.find({
      where: { agencyId, status: 'overdue' },
    });

    const tenancyMap = new Map<string, InfoSheetRecord[]>();
    for (const record of overdueRecords) {
      if (!tenancyMap.has(record.tenancyId)) {
        tenancyMap.set(record.tenancyId, []);
      }
      tenancyMap.get(record.tenancyId)!.push(record);
    }

    const tenancies = Array.from(tenancyMap.entries()).map(([tenancyId, recs]) => ({
      tenancyId,
      propertyId: recs[0]?.propertyId ?? '',
      overdueSheets: recs.map(r => {
        const type = allTypes.find(t => t.id === r.infoSheetTypeId);
        return {
          infoSheetTypeId: r.infoSheetTypeId,
          name: type?.name ?? 'Unknown',
          category: type?.category ?? 'unknown',
          overdueSince: r.createdAt,
        };
      }),
    }));

    return {
      totalOverdue: overdueRecords.length,
      tenancies,
    };
  }

  // ── Document Generation ────────────────────────────────────

  async generateInfoSheet(
    tenancyId: string,
    typeId: string,
    templateId?: string,
  ): Promise<{
    tenancyId: string;
    typeId: string;
    documentHtml: string;
    documentText: string;
    generatedAt: Date;
  }> {
    let templateContent = '';

    if (templateId) {
      const template = await this.templateRepo.findOne({
        where: { id: templateId },
      });
      if (template) templateContent = template.contentHtml;
    }

    const type = await this.typeRepo.findOne({ where: { id: typeId } });
    const typeName = type?.name ?? 'Information Sheet';

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: `You are a UK property compliance specialist generating prescribed information sheets for tenants. Generate a professional, legally compliant ${typeName} document. Include all statutory references and required information. Output JSON with { title, contentHtml, contentText, sections: string[], statutoryReferences: string[] }.`,
        },
        {
          role: 'user',
          content: `Generate a ${typeName} for tenancy ${tenancyId}. ${templateContent ? `Use this template as reference:\n${templateContent}` : ''} The document must comply with UK housing law and the Renters' Rights Act 2024.`,
        },
      ],
      { temperature: 0.2, responseFormat: { type: 'json_object' } },
    );

    let document: any;
    try {
      document = JSON.parse(result.content);
    } catch {
      document = {
        title: typeName,
        contentHtml: `<h1>${typeName}</h1><p>This document provides required information for your tenancy.</p>`,
        contentText: `${typeName}\n\nThis document provides required information for your tenancy.`,
      };
    }

    return {
      tenancyId,
      typeId,
      documentHtml: document.contentHtml ?? document.content ?? '',
      documentText: document.contentText ?? document.content ?? '',
      generatedAt: new Date(),
    };
  }

  private async generateInfoSheetDocument(
    tenancyId: string,
    typeId: string,
  ): Promise<{ url: string; content: string }> {
    const document = await this.generateInfoSheet(tenancyId, typeId);

    // In production, upload to blob storage and return URL
    return {
      url: `https://storage.nextroof.co.uk/info-sheets/${tenancyId}/${typeId}.pdf`,
      content: document.documentText,
    };
  }

  // ── Templates ──────────────────────────────────────────────

  async getTemplates(agencyId: string, typeId?: string): Promise<InfoSheetTemplate[]> {
    const where: Record<string, any> = { agencyId, isActive: true };
    if (typeId) where.infoSheetTypeId = typeId;

    return this.templateRepo.find({
      where,
      order: { name: 'ASC' },
    });
  }

  async createTemplate(
    dto: CreateInfoSheetTemplateDto,
    agencyId: string,
  ): Promise<InfoSheetTemplate> {
    const template = this.templateRepo.create({
      agencyId,
      infoSheetTypeId: dto.infoSheetTypeId,
      name: dto.name,
      contentHtml: dto.contentHtml,
      contentText: dto.contentText,
      variables: dto.variables ?? [],
    });

    return this.templateRepo.save(template);
  }

  async updateTemplate(
    templateId: string,
    dto: UpdateInfoSheetTemplateDto,
    agencyId: string,
  ): Promise<InfoSheetTemplate> {
    const template = await this.templateRepo.findOne({
      where: { id: templateId, agencyId },
    });
    if (!template) throw new NotFoundException(`Template ${templateId} not found`);

    if (dto.name !== undefined) template.name = dto.name;
    if (dto.contentHtml !== undefined) template.contentHtml = dto.contentHtml;
    if (dto.contentText !== undefined) template.contentText = dto.contentText;
    if (dto.variables !== undefined) template.variables = dto.variables;
    if (dto.isActive !== undefined) template.isActive = dto.isActive;

    // Bump version
    template.version += 1;

    return this.templateRepo.save(template);
  }

  // ── Audit ──────────────────────────────────────────────────

  async runComplianceAudit(agencyId: string): Promise<{
    agencyId: string;
    auditDate: Date;
    totalTenancies: number;
    compliantTenancies: number;
    nonCompliantTenancies: number;
    overallScore: number;
    issues: string[];
  }> {
    // Get all tenancies for agency (in production, query Tenancy entity)
    const allRecords = await this.recordRepo.find({ where: { agencyId } });
    const tenancyIds = [...new Set(allRecords.map(r => r.tenancyId))];

    const allTypes = await this.typeRepo.find({
      where: { isActive: true, mandatory: true },
    });

    let compliantCount = 0;
    let nonCompliantCount = 0;
    const issues: string[] = [];

    for (const tenancyId of tenancyIds) {
      const tenancyRecords = allRecords.filter(r => r.tenancyId === tenancyId);
      const delivered = tenancyRecords.filter(
        r => r.status === 'sent' || r.status === 'acknowledged',
      ).length;

      // Check each mandatory type
      for (const type of allTypes) {
        const hasRecord = tenancyRecords.some(
          r => r.infoSheetTypeId === type.id && (r.status === 'sent' || r.status === 'acknowledged'),
        );

        if (!hasRecord) {
          issues.push(`Tenancy ${tenancyId}: Missing ${type.name}`);
        }
      }

      const score = allTypes.length > 0 ? (delivered / allTypes.length) * 100 : 100;
      if (score >= 100) {
        compliantCount++;
      } else {
        nonCompliantCount++;
      }
    }

    // Create audit record
    const audit = this.auditRepo.create({
      tenancyId: 'SYSTEM',
      propertyId: 'SYSTEM',
      agencyId,
      totalRequired: tenancyIds.length * allTypes.length,
      totalDelivered: allRecords.filter(r => r.status === 'sent' || r.status === 'acknowledged').length,
      totalPending: allRecords.filter(r => r.status === 'pending').length,
      totalOverdue: allRecords.filter(r => r.status === 'overdue').length,
      lastAuditAt: new Date(),
      nextAuditAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      complianceScore: tenancyIds.length > 0 ? (compliantCount / tenancyIds.length) * 100 : 100,
      issues,
    });

    await this.auditRepo.save(audit);

    await this.kafka.emit('info_sheet.audit.completed', {
      agencyId,
      totalTenancies: tenancyIds.length,
      compliantTenancies: compliantCount,
      nonCompliantTenancies: nonCompliantCount,
      overallScore: audit.complianceScore,
    });

    return {
      agencyId,
      auditDate: new Date(),
      totalTenancies: tenancyIds.length,
      compliantTenancies: compliantCount,
      nonCompliantTenancies: nonCompliantCount,
      overallScore: audit.complianceScore,
      issues,
    };
  }

  async getAuditHistory(
    agencyId: string,
    dateRange?: GetAuditHistoryDto,
  ): Promise<InfoSheetAudit[]> {
    const qb = this.auditRepo.createQueryBuilder('a')
      .where('a.agencyId = :agencyId', { agencyId });

    if (dateRange?.dateFrom) {
      qb.andWhere('a.createdAt >= :dateFrom', { dateFrom: new Date(dateRange.dateFrom) });
    }
    if (dateRange?.dateTo) {
      qb.andWhere('a.createdAt <= :dateTo', { dateTo: new Date(dateRange.dateTo) });
    }

    return qb.orderBy('a.createdAt', 'DESC').getMany();
  }

  // ── Cron Jobs ──────────────────────────────────────────────

  @Cron('0 7 * * *')
  async handleOverdueInfoSheets() {
    this.logger.log('Checking for overdue info sheets');

    const overdueRecords = await this.recordRepo.find({
      where: { status: 'sent' },
    });

    // Check for records older than 7 days without acknowledgement
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    for (const record of overdueRecords) {
      if (record.deliveredAt && record.deliveredAt < sevenDaysAgo) {
        record.status = 'overdue';
        await this.recordRepo.save(record);

        this.logger.warn(`Info sheet ${record.id} is overdue for tenancy ${record.tenancyId}`);
      }
    }

    // Send reminders for pending sheets
    const pendingRecords = await this.recordRepo.find({
      where: { status: 'pending' },
    });

    for (const record of pendingRecords) {
      await this.kafka.emit('info_sheet.reminder', {
        recordId: record.id,
        tenancyId: record.tenancyId,
        infoSheetTypeId: record.infoSheetTypeId,
      });
    }

    this.logger.log(`Processed ${overdueRecords.length} overdue, ${pendingRecords.length} pending info sheets`);
  }

  @Cron('0 2 1 * *')
  async handleMonthlyAudit() {
    this.logger.log('Running monthly info sheet compliance audit');

    // Get all agencies
    const agencies = await this.auditRepo
      .createQueryBuilder('a')
      .select('DISTINCT a.agencyId')
      .getRawMany();

    for (const { agencyId } of agencies) {
      try {
        await this.runComplianceAudit(agencyId);
      } catch (err) {
        this.logger.error(`Monthly audit failed for agency ${agencyId}: ${err}`);
      }
    }

    this.logger.log('Monthly info sheet compliance audit completed');
  }
}
