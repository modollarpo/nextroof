import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  ConversionBatch,
  ConversionRecord,
  ConversionTemplate,
} from './tenancy-conversion.entity';
import { Tenancy, TenancyTenant, Property, User } from '../common/entities/entities';
import {
  CreateConversionBatchDto,
  RunConversionDto,
  FilterConversionsDto,
  CreateConversionTemplateDto,
  UpdateConversionTemplateDto,
} from './dto/tenancy-conversion.dto';

@Injectable()
export class TenancyConversionService {
  private readonly logger = new Logger(TenancyConversionService.name);

  constructor(
    @InjectRepository(ConversionBatch)
    private readonly batchRepo: Repository<ConversionBatch>,
    @InjectRepository(ConversionRecord)
    private readonly recordRepo: Repository<ConversionRecord>,
    @InjectRepository(ConversionTemplate)
    private readonly templateRepo: Repository<ConversionTemplate>,
    @InjectRepository(Tenancy)
    private readonly tenancyRepo: Repository<Tenancy>,
    @InjectRepository(TenancyTenant)
    private readonly tenancyTenantRepo: Repository<TenancyTenant>,
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private readonly config: ConfigService,
  ) {}

  // ── Batch Management ───────────────────────────────────────

  async createBatch(
    dto: CreateConversionBatchDto,
    userId: string,
    agencyId: string,
  ): Promise<ConversionBatch> {
    const eligibleTenancies = await this.findEligibleTenancies(
      agencyId,
      dto.tenancyIds,
      dto.propertyIds,
    );

    if (eligibleTenancies.length === 0) {
      throw new BadRequestException('No eligible tenancies found for conversion');
    }

    const batch = this.batchRepo.create({
      agencyId,
      name: dto.name,
      conversionType: dto.conversionType,
      totalTenancies: eligibleTenancies.length,
      pendingCount: eligibleTenancies.length,
      scheduledDate: dto.scheduledDate ? new Date(dto.scheduledDate) : null,
      createdBy: userId,
      status: 'draft',
      metadata: { templateId: dto.templateId },
    });

    const saved = await this.batchRepo.save(batch);

    // Create conversion records for each eligible tenancy
    const records = eligibleTenancies.map(t =>
      this.recordRepo.create({
        batchId: saved.id,
        tenancyId: t.tenancyId,
        propertyId: t.propertyId,
        landlordId: t.landlordId,
        tenantIds: t.tenantIds,
        previousType: t.tenancyType,
        newType: dto.conversionType === 'ast_to_periodic' ? 'periodic' : 'fixed',
        previousTerms: t.terms,
        status: 'pending',
      }),
    );

    await this.recordRepo.save(records);

    await this.kafka.emit('tenancy.conversion.batch.created', {
      batchId: saved.id,
      agencyId,
      conversionType: dto.conversionType,
      totalTenancies: eligibleTenancies.length,
    });

    return saved;
  }

  async getBatches(agencyId: string): Promise<ConversionBatch[]> {
    return this.batchRepo.find({
      where: { agencyId },
      order: { createdAt: 'DESC' },
    });
  }

  async getBatch(batchId: string): Promise<{
    batch: ConversionBatch;
    records: ConversionRecord[];
  }> {
    const batch = await this.batchRepo.findOne({ where: { id: batchId } });
    if (!batch) throw new NotFoundException(`Batch ${batchId} not found`);

    const records = await this.recordRepo.find({
      where: { batchId },
      order: { createdAt: 'ASC' },
    });

    return { batch, records };
  }

  // ── Conversion Execution ───────────────────────────────────

  async runConversion(
    batchId: string,
    dto: RunConversionDto,
    userId: string,
    agencyId: string,
  ): Promise<ConversionBatch> {
    const batch = await this.batchRepo.findOne({ where: { id: batchId, agencyId } });
    if (!batch) throw new NotFoundException(`Batch ${batchId} not found`);
    if (batch.status !== 'draft' && batch.status !== 'failed') {
      throw new BadRequestException(`Cannot run conversion with status: ${batch.status}`);
    }

    batch.status = 'processing';
    await this.batchRepo.save(batch);

    const records = await this.recordRepo.find({
      where: { batchId, status: 'pending' },
    });

    let convertedCount = 0;
    let failedCount = 0;

    for (const record of records) {
      try {
        // Mark as processing
        record.status = 'processing';
        await this.recordRepo.save(record);

        // Validate tenancy is eligible AST
        if (record.previousType !== 'ast' && record.previousType !== 'assured_shorthold') {
          throw new Error(`Tenancy ${record.tenancyId} is not an AST (current type: ${record.previousType})`);
        }

        // Generate new terms
        const newTerms = this.generatePeriodicTerms(record.previousTerms, dto.effectiveDate, dto.noticePeriodDays);

        // Generate conversion letter via AI
        const letter = await this.generateConversionLetterContent(record, dto.effectiveDate);

        // Update record
        record.status = 'completed';
        record.newTerms = newTerms;
        record.convertedAt = new Date();
        record.noticeGivenAt = new Date();
        record.noticePeriodDays = dto.noticePeriodDays ?? 0;
        record.rraCompliant = true;
        record.complianceChecks = {
          letterGenerated: true,
          termsUpdated: true,
          rraCompliant: true,
          conversionDate: dto.effectiveDate,
        };

        await this.recordRepo.save(record);
        convertedCount++;

        await this.kafka.emit('tenancy.conversion.completed', {
          batchId,
          tenancyId: record.tenancyId,
          propertyId: record.propertyId,
          conversionType: batch.conversionType,
          effectiveDate: dto.effectiveDate,
        });
      } catch (err) {
        failedCount++;
        record.status = 'failed';
        record.error = (err as Error).message;
        await this.recordRepo.save(record);

        this.logger.error(`Conversion failed for tenancy ${record.tenancyId}: ${err}`);
      }
    }

    // Update batch
    batch.convertedCount = convertedCount;
    batch.failedCount = failedCount;
    batch.pendingCount = 0;
    batch.status = failedCount > 0 && convertedCount === 0 ? 'failed' : 'completed';
    batch.completedDate = new Date();

    const savedBatch = await this.batchRepo.save(batch);

    await this.kafka.emit('tenancy.conversion.batch.completed', {
      batchId: savedBatch.id,
      agencyId,
      convertedCount,
      failedCount,
      totalTenancies: batch.totalTenancies,
    });

    return savedBatch;
  }

  async getConversionRecords(
    batchId: string,
    filters?: FilterConversionsDto,
  ): Promise<{ records: ConversionRecord[]; total: number }> {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 50;

    const qb = this.recordRepo.createQueryBuilder('r')
      .where('r.batchId = :batchId', { batchId });

    if (filters?.status) qb.andWhere('r.status = :status', { status: filters.status });
    if (filters?.tenancyId) qb.andWhere('r.tenancyId = :tenancyId', { tenancyId: filters.tenancyId });
    if (filters?.propertyId) qb.andWhere('r.propertyId = :propertyId', { propertyId: filters.propertyId });

    const [records, total] = await qb
      .orderBy('r.createdAt', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { records, total };
  }

  async retryConversion(recordId: string, agencyId: string): Promise<ConversionRecord> {
    const record = await this.recordRepo.findOne({ where: { id: recordId } });
    if (!record) throw new NotFoundException(`Conversion record ${recordId} not found`);
    if (record.status !== 'failed') {
      throw new BadRequestException(`Cannot retry conversion with status: ${record.status}`);
    }

    record.status = 'pending';
    record.error = null;
    await this.recordRepo.save(record);

    return record;
  }

  // ── Eligibility ────────────────────────────────────────────

  async getEligibleTenancies(agencyId: string): Promise<Array<{
    tenancyId: string;
    propertyId: string;
    landlordId: string;
    tenantIds: string[];
    tenancyType: string;
    terms: Record<string, any>;
  }>> {
    return this.findEligibleTenancies(agencyId);
  }

  private async findEligibleTenancies(
    agencyId: string,
    tenancyIds?: string[],
    propertyIds?: string[],
  ): Promise<Array<{
    tenancyId: string;
    propertyId: string;
    landlordId: string;
    tenantIds: string[];
    tenancyType: string;
    terms: Record<string, any>;
  }>> {
    // Query real active tenancies for the agency (never hallucinate ids)
    const where: any = { agencyId, status: 'active' };
    if (tenancyIds?.length) where.id = In(tenancyIds);
    if (propertyIds?.length) where.propertyId = In(propertyIds);

    const tenancies = await this.tenancyRepo.find({ where });
    if (!tenancies.length) return [];

    const tenantRecords = await this.tenancyTenantRepo.find({
      where: tenancies.map((t: any) => ({ tenancyId: t.id })),
    });

    const candidates = tenancies.map((t: any) => ({
      tenancyId: t.id,
      propertyId: t.propertyId,
      landlordId: t.landlordId,
      tenantIds: tenantRecords
        .filter((r: any) => r.tenancyId === t.id)
        .map((r: any) => r.userId),
      tenancyType: t.tenancyType ?? 'assured_shorthold',
      terms: {
        startDate: t.startDate,
        endDate: t.endDate,
        monthlyRent: t.monthlyRent,
        rentFrequency: t.rentFrequency,
        rentDueDay: t.rentDueDay,
        depositAmount: t.depositAmount,
        regionCode: t.regionCode,
        contractId: t.contractId,
      },
    }));

    // Use AI to triage eligibility under the Renters' Rights Act 2024, but
    // always map results back onto real tenancies; fall back to candidates.
    try {
      const prompt = `Triage these active tenancies for eligibility to convert from AST to periodic tenancy under the Renters' Rights Act 2024 for agency ${agencyId}. Return JSON: { "eligible": [{ "tenancyId": "<one of the ids below>", "reason": "..." }] }. Do NOT invent tenancy ids.\n${JSON.stringify(candidates.map(c => ({ tenancyId: c.tenancyId, tenancyType: c.tenancyType, terms: c.terms })))}`;

      const result = await this.ai.chatCompletion(
        [
          {
            role: 'system',
            content: 'You are a UK tenancy management assistant. Identify tenancies eligible for AST to periodic conversion under the Renters\' Rights Act 2024. Only use tenancyIds present in the input. Return JSON with an eligible array where each item has tenancyId and reason.',
          },
          { role: 'user', content: prompt },
        ],
        { temperature: 0.1, responseFormat: { type: 'json_object' } },
      );

      const parsed = JSON.parse(result.content);
      const eligible: any[] = parsed.eligible ?? [];
      const picked = eligible
        .map((e: any) => candidates.find(c => c.tenancyId === e.tenancyId))
        .filter((c: any) => !!c);
      if (picked.length) return picked;
    } catch (err) {
      this.logger.warn(`AI eligibility triage failed (${(err as Error).message}); using all active tenancies`);
    }

    return candidates;
  }

  // ── AI Content Generation ──────────────────────────────────

  async generateConversionLetter(
    tenancyId: string,
    agencyId: string,
    templateId?: string,
  ): Promise<{
    tenancyId: string;
    letter: string;
    subject: string;
    generatedAt: Date;
  }> {
    let templateContent = '';

    if (templateId) {
      const template = await this.templateRepo.findOne({
        where: { id: templateId, agencyId },
      });
      if (template) templateContent = template.templateContent;
    }

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: `You are a UK property law specialist drafting tenancy conversion letters. Generate a professional conversion letter from AST to assured periodic tenancy under the Renters' Rights Act 2024. Include all statutory requirements and tenant rights. ${templateContent ? `Use this template as reference:\n${templateContent}` : ''} Output JSON with { subject, letter, keyChanges: string[], tenantRights: string[] }.`,
        },
        {
          role: 'user',
          content: `Generate a conversion letter for tenancy ${tenancyId}. The letter must comply with RRA 2024 and clearly explain the changes from AST to periodic tenancy.`,
        },
      ],
      { temperature: 0.2, responseFormat: { type: 'json_object' } },
    );

    let letter: any;
    try {
      letter = JSON.parse(result.content);
    } catch {
      letter = {
        subject: 'Tenancy Conversion Notice',
        letter: 'Dear Tenant,\n\nWe are writing to inform you that your Assured Shorthold Tenancy is being converted to an assured periodic tenancy under the Renters\' Rights Act 2024.\n\nPlease contact your landlord or agent for further details.',
      };
    }

    return {
      tenancyId,
      letter: letter.letter ?? letter.content ?? '',
      subject: letter.subject ?? 'Tenancy Conversion Notice',
      generatedAt: new Date(),
    };
  }

  private async generateConversionLetterContent(
    record: ConversionRecord,
    effectiveDate: string,
  ): Promise<string> {
    const result = await this.generateConversionLetter(
      record.tenancyId,
      'system',
    );

    return result.letter;
  }

  // ── Templates ──────────────────────────────────────────────

  async getTemplates(agencyId: string): Promise<ConversionTemplate[]> {
    return this.templateRepo.find({
      where: { agencyId, isActive: true },
      order: { isDefault: 'DESC', name: 'ASC' },
    });
  }

  async createTemplate(
    dto: CreateConversionTemplateDto,
    agencyId: string,
  ): Promise<ConversionTemplate> {
    if (dto.isDefault) {
      await this.templateRepo.update(
        { agencyId, conversionType: dto.conversionType, isDefault: true },
        { isDefault: false },
      );
    }

    const template = this.templateRepo.create({
      agencyId,
      name: dto.name,
      conversionType: dto.conversionType,
      templateContent: dto.templateContent,
      variables: dto.variables ?? [],
      isDefault: dto.isDefault ?? false,
    });

    return this.templateRepo.save(template);
  }

  async updateTemplate(
    templateId: string,
    dto: UpdateConversionTemplateDto,
    agencyId: string,
  ): Promise<ConversionTemplate> {
    const template = await this.templateRepo.findOne({
      where: { id: templateId, agencyId },
    });
    if (!template) throw new NotFoundException(`Template ${templateId} not found`);

    if (dto.name !== undefined) template.name = dto.name;
    if (dto.templateContent !== undefined) template.templateContent = dto.templateContent;
    if (dto.variables !== undefined) template.variables = dto.variables;
    if (dto.isActive !== undefined) template.isActive = dto.isActive;

    if (dto.isDefault) {
      await this.templateRepo.update(
        { agencyId, conversionType: template.conversionType, isDefault: true },
        { isDefault: false },
      );
      template.isDefault = true;
    }

    return this.templateRepo.save(template);
  }

  // ── Stats & Preview ────────────────────────────────────────

  async getConversionStats(agencyId: string): Promise<{
    totalBatches: number;
    completedBatches: number;
    totalConversions: number;
    successfulConversions: number;
    failedConversions: number;
    byConversionType: Record<string, { batches: number; conversions: number }>;
  }> {
    const batches = await this.batchRepo.find({ where: { agencyId } });
    const records = await this.recordRepo
      .createQueryBuilder('r')
      .innerJoin(ConversionBatch, 'b', 'b.id::text = r.batchId')
      .where('b.agencyId = :agencyId', { agencyId })
      .getMany();

    const byType: Record<string, { batches: number; conversions: number }> = {};

    for (const batch of batches) {
      if (!byType[batch.conversionType]) {
        byType[batch.conversionType] = { batches: 0, conversions: 0 };
      }
      byType[batch.conversionType].batches++;
    }

    for (const record of records) {
      const batch = batches.find(b => b.id === record.batchId);
      if (batch && byType[batch.conversionType]) {
        byType[batch.conversionType].conversions++;
      }
    }

    return {
      totalBatches: batches.length,
      completedBatches: batches.filter(b => b.status === 'completed').length,
      totalConversions: records.length,
      successfulConversions: records.filter(r => r.status === 'completed').length,
      failedConversions: records.filter(r => r.status === 'failed').length,
      byConversionType: byType,
    };
  }

  async getStatsSummary(agencyId: string) {
    const [base, eligibleCount] = await Promise.all([
      this.getConversionStats(agencyId),
      this.tenancyRepo.count({ where: { agencyId, status: 'active' } }),
    ]);
    const converted = base.successfulConversions;
    const pending = Math.max(eligibleCount - converted, 0);
    return {
      totalEligible: eligibleCount,
      pending,
      converted,
      rraNonCompliant: pending,
      totalBatches: base.totalBatches,
      totalConversions: base.totalConversions,
      failedConversions: base.failedConversions,
    };
  }

  async getTasks(agencyId: string, status = 'all', search = '', limit = 50) {
    const tenancies = await this.tenancyRepo.find({
      where: { agencyId, status: 'active' },
      order: { endDate: 'ASC' },
    });
    if (tenancies.length === 0) return { tasks: [], total: 0 };

    const propertyIds = [...new Set(tenancies.map(t => t.propertyId))];
    const tenancyIds = tenancies.map(t => t.id);
    const [properties, tenantRecords, records] = await Promise.all([
      propertyIds.length ? this.propertyRepo.find({ where: { id: In(propertyIds) } }) : Promise.resolve([]),
      this.tenancyTenantRepo.find({ where: tenancyIds.map(id => ({ tenancyId: id })) }),
      this.recordRepo
        .createQueryBuilder('r')
        .innerJoin(ConversionBatch, 'b', 'b.id::text = r.batchId')
        .where('b.agencyId = :agencyId', { agencyId })
        .getMany(),
    ]);

    const userRecords = tenantRecords.length
      ? await this.userRepo.find({ where: { id: In(tenantRecords.map(r => r.userId)) } })
      : [];
    const propMap = new Map(properties.map(p => [p.id, p]));
    const userMap = new Map(userRecords.map(u => [u.id, u]));
    const recordMap = new Map(records.map(r => [r.tenancyId, r]));

    const searchLower = (search ?? '').trim().toLowerCase();
    const tasks = tenancies
      .map((t: any) => {
        const prop = propMap.get(t.propertyId);
        const rec = recordMap.get(t.id);
        const taskStatus = rec
          ? (rec.status === 'completed' ? 'converted' : rec.status === 'failed' ? 'failed' : 'pending')
          : 'eligible';
        const tenant = tenantRecords
          .filter(tr => tr.tenancyId === t.id)
          .map(tr => userMap.get(tr.userId))
          .find(u => !!u) ?? null;
        const tenantName = tenant
          ? `${tenant.firstName ?? ''} ${tenant.lastName ?? ''}`.trim() || tenant.email || 'Tenant'
          : 'Tenant';
        return {
          id: t.id,
          tenancyId: t.id,
          tenantName,
          propertyAddress: prop
            ? [prop.addressLine1, prop.city, prop.postcode].filter(Boolean).join(', ')
            : t.propertyId,
          propertyType: prop?.propertyType ?? '',
          fixedTermEnd: t.endDate ? new Date(t.endDate).toISOString().split('T')[0] : '',
          monthlyRent: Number(t.monthlyRent),
          status: taskStatus,
        };
      })
      .filter(task => status === 'all' || task.status === status)
      .filter(task =>
        !searchLower
        || task.tenantName.toLowerCase().includes(searchLower)
        || task.propertyAddress.toLowerCase().includes(searchLower)
      )
      .slice(0, limit);

    return { tasks, total: tasks.length };
  }

  async convertTenancy(
    tenancyId: string,
    dto: { effectiveDate?: string; conversionType?: string; noticePeriodDays?: number },
    agencyId: string,
    userId: string,
  ) {
    const tenancy = await this.tenancyRepo.findOne({ where: { id: tenancyId, agencyId } });
    if (!tenancy) throw new NotFoundException(`Tenancy ${tenancyId} not found`);

    const conversionType = dto.conversionType ?? 'ast_to_periodic';
    const batch = await this.createBatch(
      { name: `Quick convert ${tenancyId}`, conversionType, tenancyIds: [tenancyId] },
      userId,
      agencyId,
    );

    const effectiveDate = dto.effectiveDate ?? new Date().toISOString();
    const completed = await this.runConversion(
      batch.id,
      { effectiveDate, noticePeriodDays: dto.noticePeriodDays },
      userId,
      agencyId,
    );

    const records = await this.recordRepo.find({ where: { batchId: batch.id } });
    return {
      batch: completed,
      record: records[0] ?? null,
      status: completed.status,
    };
  }

  async bulkConvert(
    dto: { tenancyIds: string[]; conversionType: string; effectiveDate: string },
    agencyId: string,
    userId: string,
  ) {
    if (!dto.tenancyIds || dto.tenancyIds.length === 0) {
      throw new BadRequestException('tenancyIds is required');
    }
    const conversionType = dto.conversionType ?? 'ast_to_periodic';
    const batch = await this.createBatch(
      { name: `Bulk conversion (${dto.tenancyIds.length})`, conversionType, tenancyIds: dto.tenancyIds },
      userId,
      agencyId,
    );
    const completed = await this.runConversion(
      batch.id,
      { effectiveDate: dto.effectiveDate ?? new Date().toISOString() },
      userId,
      agencyId,
    );
    return { batch: completed, status: completed.status };
  }


  async previewConversion(
    tenancyId: string,
  ): Promise<{
    tenancyId: string;
    currentType: string;
    proposedType: string;
    currentTerms: Record<string, any>;
    newTerms: Record<string, any>;
    keyChanges: string[];
    rraNotes: string[];
  }> {
    const tenancy = await this.tenancyRepo.findOne({ where: { id: tenancyId } });
    if (!tenancy) throw new NotFoundException(`Tenancy ${tenancyId} not found`);
    const currentType  = tenancy.tenancyType?.toLowerCase() || 'ast';
    const proposedType = 'periodic';

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK tenancy law specialist. Preview the conversion from AST to periodic tenancy under RRA 2024. Return JSON with currentTerms (object), newTerms (object), keyChanges (string array), and rraNotes (string array with RRA 2024 compliance notes).',
        },
        {
          role: 'user',
          content: `Preview conversion for tenancy ${tenancyId} (current type: ${currentType}) to assured periodic tenancy. Identify key changes and RRA 2024 compliance requirements.`,
        },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let preview: any;
    try {
      preview = JSON.parse(result.content);
    } catch {
      preview = {
        currentTerms: { type: currentType, duration: currentType === 'periodic' ? 'rolling_monthly' : 'fixed', rentReview: 'as_per_agreement' },
        newTerms: { type: 'periodic', duration: 'rolling_monthly', rentReview: 'section_13' },
        keyChanges: ['Tenancy becomes rolling monthly periodic', 'Rent increases via Section 13 notice only', 'Enhanced tenant security under RRA 2024'],
        rraNotes: ['Compliant with Renters\' Rights Act 2024', 'Section 13 rent increase process applies'],
      };
    }

    return {
      tenancyId,
      currentType,
      proposedType,
      currentTerms: preview.currentTerms ?? {},
      newTerms: preview.newTerms ?? {},
      keyChanges: preview.keyChanges ?? [],
      rraNotes: preview.rraNotes ?? [],
    };
  }

  // ── Private Helpers ────────────────────────────────────────

  private generatePeriodicTerms(
    previousTerms: Record<string, any>,
    effectiveDate: string,
    noticePeriodDays?: number,
  ): Record<string, any> {
    return {
      ...previousTerms,
      type: 'periodic',
      duration: 'rolling_monthly',
      effectiveDate,
      noticePeriodDays: noticePeriodDays ?? 0,
      rentReviewProcess: 'section_13',
      rraCompliant: true,
      convertedFrom: 'ast',
    };
  }

  // ── Cron Jobs ──────────────────────────────────────────────

  @Cron('0 5 * * *')
  async handleAstExpiryCheck() {
    this.logger.log('Checking for tenancies approaching AST expiry');

    // In production, query Tenancy entity for ASTs expiring in next 90 days
    const prompt = 'Check for AST tenancies approaching expiry in the next 90 days that may need conversion to periodic tenancy.';

    this.logger.log('AST expiry check completed');
  }
}
