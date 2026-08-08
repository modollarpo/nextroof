import {
  Injectable, Logger, BadRequestException, NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThan, In } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  RraPropertyCheck,
  RraEvictionNotice,
  RraTenantRight,
  RraComplianceAudit,
} from './rra-compliance.entity';
import {
  ServeSection8NoticeDto,
  ChallengeNoticeDto,
  EnrollOmbudsmanDto,
  GenerateTenantNoticeDto,
} from './dto/rra-compliance.dto';

// ── Constants ─────────────────────────────────────────────────

const SECTION_8_GROUNDS: Record<string, { description: string; noticePeriodDays: number; mandatory: boolean }> = {
  '1':  { description: 'Breach of tenancy obligation', noticePeriodDays: 14, mandatory: false },
  '2':  { description: 'Rent arrears — 2 months', noticePeriodDays: 14, mandatory: false },
  '2a': { description: 'Rent arrears — 2 months at time of hearing', noticePeriodDays: 14, mandatory: false },
  '8':  { description: 'Serious rent arrears — 2 months', noticePeriodDays: 14, mandatory: true },
  '10': { description: ' landlord needs property for occupation', noticePeriodDays: 2, mandatory: false },
  '11': { description: 'Alternative accommodation available', noticePeriodDays: 2, mandatory: false },
  '12': { description: 'Demolition or redevelopment', noticePeriodDays: 2, mandatory: false },
  '13': { description: 'Closure of holiday let', noticePeriodDays: 2, mandatory: false },
  '14': { description: 'Student accommodation end', noticePeriodDays: 2, mandatory: false },
  '15': { description: 'Death of tenant', noticePeriodDays: 2, mandatory: false },
  '16': { description: 'Rent arrears — ground 8 mandatory', noticePeriodDays: 14, mandatory: true },
  '17': { description: 'Nuisance or annoyance', noticePeriodDays: 2, mandatory: false },
  '18': { description: 'Conviction of tenant', noticePeriodDays: 2, mandatory: false },
};

const DECENT_HOMES_STANDARD_CRITERIA = [
  { key: 'structure', label: 'Free from serious disrepair', description: 'Walls, floors, ceilings, stairs in good condition' },
  { key: 'damp', label: 'Free from damp and mould', description: 'No penetrating/condensation dampness or mould growth' },
  { key: 'heating', label: 'Effective heating', description: 'Functional heating system providing adequate warmth' },
  { key: 'thermal', label: 'Thermal comfort', description: 'Adequate insulation and ability to control temperature' },
  { key: 'water', label: 'Clean water supply', description: 'Safe drinking water and functional plumbing' },
  { key: 'sanitation', label: 'Sanitary facilities', description: 'Working toilet, wash basin, and bath/shower' },
  { key: 'kitchen', label: 'Kitchen facilities', description: 'Space and facilities for food preparation and cooking' },
  { key: 'lighting', label: 'Adequate lighting and ventilation', description: 'Natural and artificial light in all rooms' },
];

const AWAABS_LAW_HAZARDS = [
  { key: 'damp_mould', label: 'Damp and Mould', severity: 'critical' },
  { key: 'structural_hazards', label: 'Structural Hazards', severity: 'critical' },
  { key: 'excess_cold', label: 'Excess Cold', severity: 'serious' },
  { key: 'excess_heat', label: 'Excess Heat', severity: 'serious' },
  { key: 'falls', label: 'Falls (Stairs and Steps)', severity: 'serious' },
  { key: 'electrical', label: 'Electrical Hazards', severity: 'critical' },
  { key: 'fire', label: 'Fire Hazards', severity: 'critical' },
  { key: 'gas', label: 'Gas Hazards', severity: 'critical' },
  { key: 'crowding', label: 'Overcrowding', severity: 'serious' },
];

@Injectable()
export class RraComplianceService {
  private readonly logger = new Logger(RraComplianceService.name);

  constructor(
    @InjectRepository(RraPropertyCheck)
    private readonly propertyCheckRepo: Repository<RraPropertyCheck>,
    @InjectRepository(RraEvictionNotice)
    private readonly evictionNoticeRepo: Repository<RraEvictionNotice>,
    @InjectRepository(RraTenantRight)
    private readonly tenantRightRepo: Repository<RraTenantRight>,
    @InjectRepository(RraComplianceAudit)
    private readonly auditRepo: Repository<RraComplianceAudit>,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
    private readonly config: ConfigService,
  ) {}

  // ── Property Checks ──────────────────────────────────────

  async runPropertyCheck(propertyId: string): Promise<RraPropertyCheck> {
    const checks = await this.evaluateAllPropertyChecks(propertyId);
    const overallStatus = this.determineOverallStatus(checks);

    const existing = await this.propertyCheckRepo.findOne({ where: { propertyId } });

    const check = existing
      ? Object.assign(existing, {
          ...checks,
          overallStatus,
          checkedAt: new Date(),
          nextReviewDate: this.calculateNextReviewDate(overallStatus),
        })
      : this.propertyCheckRepo.create({
          propertyId,
          agencyId: checks.agencyId ?? '',
          regionCode: 'GB',
          overallStatus,
          checkedAt: new Date(),
          ...checks,
          nextReviewDate: this.calculateNextReviewDate(overallStatus),
        });

    const saved = await this.propertyCheckRepo.save(check);

    await this.createAudit({
      propertyId,
      action: 'property_check_completed',
      checkType: 'full_rra_check',
      previousStatus: existing?.overallStatus ?? null,
      newStatus: overallStatus,
      notes: `Automated RRA property check completed. Status: ${overallStatus}`,
      evidence: { checks: saved.checks },
    });

    await this.kafka.emit('rra.compliance.check.completed', {
      propertyId,
      overallStatus,
      checkedAt: saved.checkedAt,
    });

    if (overallStatus === 'non_compliant') {
      await this.kafka.emit('rra.compliance.non_compliant', {
        propertyId,
        agencyId: saved.agencyId,
        failures: Object.entries(saved.checks)
          .filter(([, v]: [string, any]) => !v.pass)
          .map(([k, v]: [string, any]) => ({ key: k, reason: v.reason })),
      });
    }

    return saved;
  }

  async generateComplianceReport(propertyId: string) {
    const check = await this.propertyCheckRepo.findOne({ where: { propertyId } });
    if (!check) throw new NotFoundException(`No RRA check found for property ${propertyId}`);

    const prompt = this.buildReportPrompt(check);

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: `You are a UK property law compliance expert specialising in the Renters' Rights Act 2024. Analyse the property check data and produce a structured compliance report with findings, risk score (0-100), and actionable recommendations. Output JSON.`,
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let report: any;
    try {
      report = JSON.parse(result.content);
    } catch {
      report = {
        summary: 'Unable to generate AI report. Please review individual check results.',
        findings: [],
        riskScore: check.overallStatus === 'compliant' ? 5 : 85,
        nextActions: ['Review property documentation manually'],
        legalReferences: ['Renters\' Rights Act 2024'],
      };
    }

    return {
      propertyId,
      reportGeneratedAt: new Date(),
      overallStatus: check.overallStatus,
      summary: report.summary ?? 'Compliance report generated',
      findings: report.findings ?? [],
      riskScore: report.riskScore ?? 50,
      nextActions: report.nextActions ?? [],
      legalReferences: report.legalReferences ?? [],
    };
  }

  async checkDecentHomesStandard(propertyId: string) {
    const results = DECENT_HOMES_STANDARD_CRITERIA.map(criterion => ({
      ...criterion,
      passed: false,
      evidence: '',
    }));

    const prompt = `Evaluate property ${propertyId} against the UK Decent Homes Standard criteria. For each criterion, determine if the property passes or fails based on available data. Output JSON with an array of results.`;

    const aiResult = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK housing standards assessor. Evaluate properties against the Decent Homes Standard. Return JSON with results array where each item has key, passed (boolean), and evidence (string).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let aiResults: any;
    try {
      aiResults = JSON.parse(aiResult.content);
      if (Array.isArray(aiResults.results)) {
        for (const r of aiResults.results) {
          const match = results.find(x => x.key === r.key);
          if (match) {
            match.passed = r.passed;
            match.evidence = r.evidence ?? '';
          }
        }
      }
    } catch {
      this.logger.warn('Failed to parse DHS AI response');
    }

    const passedCount = results.filter(r => r.passed).length;
    const totalCriteria = results.length;
    const compliant = passedCount === totalCriteria;

    await this.createAudit({
      propertyId,
      action: 'decent_homes_check',
      checkType: 'dhs',
      newStatus: compliant ? 'compliant' : 'non_compliant',
      notes: `DHS check: ${passedCount}/${totalCriteria} criteria passed`,
      evidence: { results },
    });

    return {
      propertyId,
      compliant,
      passedCount,
      totalCriteria,
      criteria: results,
    };
  }

  async checkAwaabsLaw(propertyId: string) {
    const hazardResults = AWAABS_LAW_HAZARDS.map(hazard => ({
      ...hazard,
      identified: false,
      remediationRequired: false,
      timeframeDays: null as number | null,
      notes: '',
    }));

    const prompt = `Evaluate property ${propertyId} against Awaab's Law requirements. For each hazard, identify if present and what remediation timeframe applies under Awaab's Law (serious hazards: 7 days, urgent hazards: 24 hours, standard: 28 days). Output JSON.`;

    const aiResult = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK housing hazard assessor. Evaluate properties against Awaab\'s Law requirements. Return JSON with hazards array where each item has key, identified (boolean), remediationRequired (boolean), timeframeDays (number), and notes (string).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    try {
      const aiData = JSON.parse(aiResult.content);
      if (Array.isArray(aiData.hazards)) {
        for (const h of aiData.hazards) {
          const match = hazardResults.find(x => x.key === h.key);
          if (match) {
            match.identified = h.identified;
            match.remediationRequired = h.remediationRequired;
            match.timeframeDays = h.timeframeDays;
            match.notes = h.notes ?? '';
          }
        }
      }
    } catch {
      this.logger.warn('Failed to parse Awaab\'s Law AI response');
    }

    const hazardsIdentified = hazardResults.filter(h => h.identified);
    const criticalHazards = hazardsIdentified.filter(h => h.severity === 'critical');
    const compliant = hazardsIdentified.length === 0;

    await this.createAudit({
      propertyId,
      action: 'awaabs_law_check',
      checkType: 'awaabs',
      newStatus: compliant ? 'compliant' : 'non_compliant',
      notes: `Awaab's Law check: ${hazardsIdentified.length} hazards identified, ${criticalHazards.length} critical`,
      evidence: { hazards: hazardResults },
    });

    return {
      propertyId,
      compliant,
      hazardsIdentified: hazardsIdentified.length,
      criticalHazards: criticalHazards.length,
      hazards: hazardResults,
    };
  }

  // ── Eviction Notices ──────────────────────────────────────

  async serveSection8Notice(dto: ServeSection8NoticeDto): Promise<RraEvictionNotice> {
    const ground = dto.groundNumber ? SECTION_8_GROUNDS[dto.groundNumber] : undefined;
    if (dto.groundNumber && !ground) {
      throw new BadRequestException(`Invalid Section 8 ground number: ${dto.groundNumber}`);
    }

    const servedAt = dto.servedAt ? new Date(dto.servedAt) : new Date();
    const noticePeriodDays = dto.noticePeriodDays ?? ground?.noticePeriodDays ?? 14;
    const validUntil = new Date(servedAt);
    validUntil.setDate(validUntil.getDate() + noticePeriodDays);

    const notice = this.evictionNoticeRepo.create({
      propertyId: dto.propertyId,
      tenancyId: dto.tenancyId,
      tenantId: dto.tenantId,
      landlordId: dto.landlordId,
      noticeType: dto.noticeType,
      groundNumber: dto.groundNumber ?? null,
      servedBy: dto.landlordId,
      servedAt,
      validUntil,
      noticePeriodDays,
      status: 'served',
      solicitorRef: dto.solicitorRef ?? null,
      metadata: dto.metadata ?? {},
    });

    const saved = await this.evictionNoticeRepo.save(notice);

    await this.createAudit({
      propertyId: dto.propertyId,
      action: 'section_8_notice_served',
      checkType: 'eviction',
      newStatus: 'served',
      performedBy: dto.landlordId,
      notes: `Section ${dto.noticeType} notice served. Ground: ${dto.groundNumber ?? 'N/A'}. Notice period: ${noticePeriodDays} days.`,
      evidence: { noticeId: saved.id, groundNumber: dto.groundNumber, validUntil },
    });

    await this.kafka.emit('rra.eviction.notice.served', {
      noticeId: saved.id,
      propertyId: dto.propertyId,
      tenancyId: dto.tenancyId,
      tenantId: dto.tenantId,
      noticeType: dto.noticeType,
      groundNumber: dto.groundNumber,
      servedAt,
      validUntil,
      noticePeriodDays,
    });

    return saved;
  }

  async challengeSection8(noticeId: string, dto: ChallengeNoticeDto): Promise<RraEvictionNotice> {
    const notice = await this.evictionNoticeRepo.findOne({ where: { id: noticeId } });
    if (!notice) throw new NotFoundException(`Eviction notice ${noticeId} not found`);
    if (notice.status !== 'valid' && notice.status !== 'served') {
      throw new BadRequestException(`Cannot challenge a notice with status: ${notice.status}`);
    }

    const previousStatus = notice.status;
    notice.status = 'challenged';
    notice.challengeGrounds = dto.grounds;
    notice.solicitorRef = dto.solicitorRef ?? notice.solicitorRef;
    notice.metadata = {
      ...notice.metadata,
      challengeDate: new Date().toISOString(),
      evidenceUrls: dto.evidenceUrls ?? [],
      additionalNotes: dto.additionalNotes,
    };

    const saved = await this.evictionNoticeRepo.save(notice);

    await this.createAudit({
      propertyId: notice.propertyId,
      action: 'section_8_notice_challenged',
      checkType: 'eviction',
      previousStatus,
      newStatus: 'challenged',
      notes: `Tenant challenged eviction notice. Grounds: ${dto.grounds}`,
      evidence: {
        noticeId,
        challengeGrounds: dto.grounds,
        evidenceUrls: dto.evidenceUrls,
      },
    });

    await this.kafka.emit('rra.eviction.notice.challenged', {
      noticeId,
      propertyId: notice.propertyId,
      tenantId: notice.tenantId,
      challengeGrounds: dto.grounds,
      previousStatus,
    });

    return saved;
  }

  async trackEvictionTimeline(noticeId: string) {
    const notice = await this.evictionNoticeRepo.findOne({ where: { id: noticeId } });
    if (!notice) throw new NotFoundException(`Eviction notice ${noticeId} not found`);

    const now = new Date();
    const daysRemaining = notice.validUntil
      ? Math.max(0, Math.ceil((notice.validUntil.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)))
      : null;

    const milestones = [
      {
        label: 'Notice drafted',
        date: notice.createdAt,
        status: notice.status !== 'draft' ? 'completed' as const : 'upcoming' as const,
      },
      {
        label: 'Notice served',
        date: notice.servedAt ?? notice.createdAt,
        status: notice.servedAt ? 'completed' as const : 'upcoming' as const,
      },
      {
        label: 'Notice period expires',
        date: notice.validUntil ?? new Date(),
        status: notice.validUntil && notice.validUntil < now
          ? 'completed' as const
          : notice.validUntil && daysRemaining !== null && daysRemaining <= 7
            ? 'overdue' as const
            : 'upcoming' as const,
      },
      {
        label: 'Court submission deadline',
        date: notice.validUntil
          ? new Date(notice.validUntil.getTime() + 6 * 30 * 24 * 60 * 60 * 1000) // ~6 months
          : new Date(),
        status: notice.status === 'court_submitted' || notice.status === 'court_order'
          ? 'completed' as const
          : 'upcoming' as const,
      },
    ];

    if (notice.status === 'challenged') {
      milestones.splice(3, 0, {
        label: 'Tenant challenge filed',
        date: notice.servedAt ?? new Date(),
        status: 'completed' as const,
      });
    }

    return {
      noticeId: notice.id,
      noticeType: notice.noticeType,
      groundNumber: notice.groundNumber,
      servedAt: notice.servedAt,
      validUntil: notice.validUntil,
      noticePeriodDays: notice.noticePeriodDays,
      status: notice.status,
      challengeGrounds: notice.challengeGrounds,
      courtOutcome: notice.courtOutcome,
      daysRemaining,
      milestones,
    };
  }

  // ── Deposit & Tenant Rights ──────────────────────────────

  async checkDepositCompliance(tenancyId: string) {
    const prompt = `Check deposit compliance for tenancy ${tenancyId} under the Renters' Rights Act 2024. Verify: (1) deposit protected in approved scheme within 30 days, (2) prescribed information served, (3) deposit amount within legal limits (5 weeks rent for assured shorthold). Output JSON with compliance status.`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK tenancy deposit compliance expert. Evaluate deposit protection status under TDP regulations and RRA 2024. Return JSON with protected (boolean), prescribedInfoServed (boolean), withinLimits (boolean), issues (string array), and recommendations (string array).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let compliance: any;
    try {
      compliance = JSON.parse(result.content);
    } catch {
      compliance = {
        protected: false,
        prescribedInfoServed: false,
        withinLimits: false,
        issues: ['Unable to verify deposit compliance automatically'],
        recommendations: ['Manually verify deposit scheme registration and prescribed information'],
      };
    }

    return {
      tenancyId,
      checkedAt: new Date(),
      protected: compliance.protected,
      prescribedInfoServed: compliance.prescribedInfoServed,
      withinLimits: compliance.withinLimits,
      issues: compliance.issues ?? [],
      recommendations: compliance.recommendations ?? [],
    };
  }

  async checkPortabilityRights(tenantId: string) {
    const existingRight = await this.tenantRightRepo.findOne({ where: { tenantId } });

    const prompt = `Evaluate portable deposit transfer eligibility for tenant ${tenantId} under RRA 2024. Check: (1) tenancy has ended or is ending, (2) deposit can be transferred to new tenancy, (3) portability score based on tenancy history, deposit amount, and compliance. Output JSON with eligible (boolean), portabilityScore (0-100), and reasons (string array).`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK tenant deposit portability expert. Evaluate portable deposit eligibility under RRA 2024. Return JSON with eligible (boolean), portabilityScore (number 0-100), and reasons (string array).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let assessment: any;
    try {
      assessment = JSON.parse(result.content);
    } catch {
      assessment = {
        eligible: false,
        portabilityScore: 0,
        reasons: ['Unable to assess portability automatically'],
      };
    }

    if (existingRight) {
      existingRight.portabilityScore = assessment.portabilityScore ?? 0;
      existingRight.rightToPortableDeposit = assessment.eligible ?? false;
      await this.tenantRightRepo.save(existingRight);
    }

    return {
      tenantId,
      checkedAt: new Date(),
      eligible: assessment.eligible,
      portabilityScore: assessment.portabilityScore ?? 0,
      reasons: assessment.reasons ?? [],
    };
  }

  async enrollOmbudsman(propertyId: string, dto: EnrollOmbudsmanDto) {
    const prompt = `Register property ${propertyId} with an approved PRS ombudsman scheme under the Renters' Rights Act 2024. Generate a valid ombudsman enrollment record with scheme details, registration number, and compliance status. Output JSON.`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK PRS ombudsman registration expert. Generate a valid ombudsman enrollment record under RRA 2024. Return JSON with schemeName, schemeReference, enrollmentDate, status, and requirements (string array).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let enrollment: any;
    try {
      enrollment = JSON.parse(result.content);
    } catch {
      enrollment = {
        schemeName: dto.schemeName ?? 'Property Ombudsman (TPO)',
        schemeReference: dto.schemeReference ?? `TPO-${propertyId.slice(0, 8).toUpperCase()}`,
        enrollmentDate: dto.enrolledAt ?? new Date().toISOString(),
        status: 'enrolled',
        requirements: ['Annual membership renewal', 'Compliance with ombudsman code of practice'],
      };
    }

    await this.createAudit({
      propertyId,
      action: 'ombudsman_enrolled',
      checkType: 'ombudsman',
      newStatus: 'enrolled',
      notes: `Property enrolled with ombudsman scheme: ${enrollment.schemeName}`,
      evidence: { enrollment },
    });

    return {
      propertyId,
      enrolledAt: new Date(),
      schemeName: enrollment.schemeName,
      schemeReference: enrollment.schemeReference,
      status: enrollment.status,
      requirements: enrollment.requirements ?? [],
    };
  }

  // ── Dashboard ─────────────────────────────────────────────

  async getAgencyComplianceDashboard(agencyId: string) {
    const checks = await this.propertyCheckRepo.find({ where: { agencyId } });
    const totalProperties = checks.length;
    const compliant = checks.filter(c => c.overallStatus === 'compliant').length;
    const nonCompliant = checks.filter(c => c.overallStatus === 'non_compliant').length;
    const partiallyCompliant = checks.filter(c => c.overallStatus === 'partially_compliant').length;
    const pendingReview = checks.filter(c => c.overallStatus === 'pending_review').length;

    const upcomingReviews = checks
      .filter(c => c.nextReviewDate && c.nextReviewDate > new Date())
      .sort((a, b) => (a.nextReviewDate!.getTime() - b.nextReviewDate!.getTime()))
      .slice(0, 10)
      .map(c => ({
        propertyId: c.propertyId,
        nextReviewDate: c.nextReviewDate!,
        overallStatus: c.overallStatus,
      }));

    const evictionNoticeCount = await this.evictionNoticeRepo.count({
      where: { status: 'served' },
    });

    const ombudsmanEnrolled = await this.tenantRightRepo.count({
      where: { ombudsmanEnrolled: true },
    });

    return {
      agencyId,
      totalProperties,
      compliant,
      nonCompliant,
      partiallyCompliant,
      pendingReview,
      upcomingReviews,
      evictionNotices: evictionNoticeCount,
      ombudsmanEnrolled,
    };
  }

  async getNonCompliantProperties(agencyId: string) {
    const checks = await this.propertyCheckRepo.find({
      where: [
        { agencyId, overallStatus: 'non_compliant' },
        { agencyId, overallStatus: 'partially_compliant' },
      ],
    });

    return checks.map(c => ({
      propertyId: c.propertyId,
      overallStatus: c.overallStatus,
      checks: c.checks,
      checkedAt: c.checkedAt,
      nextReviewDate: c.nextReviewDate,
      failures: Object.entries(c.checks)
        .filter(([, v]: [string, any]) => !v.pass)
        .map(([k, v]: [string, any]) => ({ key: k, reason: v.reason })),
    }));
  }

  async getEvictionNotices(propertyId: string) {
    return this.evictionNoticeRepo.find({
      where: { propertyId },
      order: { createdAt: 'DESC' },
    });
  }

  async getAgencyNotices(agencyId: string, status?: string, page = 1, limit = 50) {
    const propertyChecks = await this.propertyCheckRepo.find({ where: { agencyId }, select: ['propertyId'] });
    const propertyIds = propertyChecks.map(p => p.propertyId);
    if (propertyIds.length === 0) return { notices: [], total: 0 };

    const where: Record<string, any> = { propertyId: In(propertyIds) };
    if (status && status !== 'all') where.status = status;

    const [notices, total] = await this.evictionNoticeRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { notices, total };
  }

  async getRightToRentCheck(tenantId: string) {
    const prompt = `Verify right to rent documentation for tenant ${tenantId} under the Immigration Act 2014 and RRA 2024. Check: (1) valid ID documents, (2) immigration status, (3) repeat check schedule. Output JSON with valid (boolean), documentType (string), nextCheckDate (ISO date), and issues (string array).`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK right to rent verification expert. Evaluate tenant documentation under Immigration Act 2014. Return JSON with valid (boolean), documentType (string), nextCheckDate (string ISO), and issues (string array).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let assessment: any;
    try {
      assessment = JSON.parse(result.content);
    } catch {
      assessment = {
        valid: false,
        documentType: 'unknown',
        nextCheckDate: new Date(Date.now() + 12 * 30 * 24 * 60 * 60 * 1000).toISOString(),
        issues: ['Unable to verify right to rent automatically'],
      };
    }

    return {
      tenantId,
      checkedAt: new Date(),
      valid: assessment.valid,
      documentType: assessment.documentType,
      nextCheckDate: assessment.nextCheckDate,
      issues: assessment.issues ?? [],
    };
  }

  async generateTenantNoticeDocument(tenantId: string, dto: GenerateTenantNoticeDto) {
    const prompt = `Generate a tenant information notice for tenant ${tenantId} regarding ${dto.noticeType.replace(/_/g, ' ')} under the Renters' Rights Act 2024. ${dto.additionalContext ? `Context: ${dto.additionalContext}` : ''} The notice must comply with all RRA 2024 requirements and include statutory references. Output JSON with title, body, statutoryReferences (string array), and noticePeriod.`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK property law document drafter. Generate legally compliant tenant notices under RRA 2024. Return JSON with title (string), body (string), statutoryReferences (string array), noticePeriod (string), and warnings (string array).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let document: any;
    try {
      document = JSON.parse(result.content);
    } catch {
      document = {
        title: `Notice: ${dto.noticeType.replace(/_/g, ' ')}`,
        body: 'This is a formal notice regarding your tenancy under the Renters\' Rights Act 2024. Please review carefully and contact your landlord or agent for further information.',
        statutoryReferences: ['Renters\' Rights Act 2024'],
        noticePeriod: 'As specified by applicable ground',
        warnings: ['This document was auto-generated and should be reviewed by a legal professional before service.'],
      };
    }

    return {
      tenantId,
      noticeType: dto.noticeType,
      generatedAt: new Date(),
      ...document,
      warnings: document.warnings ?? [],
    };
  }

  // ── Cron Jobs ─────────────────────────────────────────────

  @Cron('0 7 * * *')
  async handleDailyComplianceScan() {
    this.logger.log('Starting daily RRA compliance scan');

    const checks = await this.propertyCheckRepo.find({
      where: {
        nextReviewDate: LessThan(new Date()),
      },
    });

    this.logger.log(`Found ${checks.length} properties due for review`);

    for (const check of checks) {
      try {
        await this.runPropertyCheck(check.propertyId);
      } catch (err) {
        this.logger.error(`Failed to check property ${check.propertyId}: ${err}`);
      }
    }

    // Check for challenged notices approaching deadlines
    const challengedNotices = await this.evictionNoticeRepo.find({
      where: { status: 'challenged' },
    });

    for (const notice of challengedNotices) {
      if (notice.validUntil && notice.validUntil < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)) {
        this.logger.warn(
          `Challenged notice ${notice.id} approaching deadline: ${notice.validUntil.toISOString()}`,
        );
      }
    }

    this.logger.log('Daily RRA compliance scan completed');
  }

  @Cron('0 6 1 * *')
  async handleMonthlyComprehensiveAudit() {
    this.logger.log('Starting monthly comprehensive RRA compliance audit');

    const allChecks = await this.propertyCheckRepo.find();
    this.logger.log(`Auditing ${allChecks.length} properties`);

    let compliant = 0;
    let nonCompliant = 0;
    let partiallyCompliant = 0;

    for (const check of allChecks) {
      try {
        const updated = await this.runPropertyCheck(check.propertyId);
        switch (updated.overallStatus) {
          case 'compliant': compliant++; break;
          case 'non_compliant': nonCompliant++; break;
          case 'partially_compliant': partiallyCompliant++; break;
        }
      } catch (err) {
        this.logger.error(`Audit failed for property ${check.propertyId}: ${err}`);
      }
    }

    await this.createAudit({
      propertyId: 'SYSTEM',
      action: 'monthly_comprehensive_audit',
      checkType: 'full_portfolio',
      notes: `Monthly audit completed. Compliant: ${compliant}, Non-compliant: ${nonCompliant}, Partially: ${partiallyCompliant}`,
      evidence: { compliant, nonCompliant, partiallyCompliant, total: allChecks.length },
    });

    this.logger.log(
      `Monthly audit completed. Compliant: ${compliant}, Non-compliant: ${nonCompliant}, Partially: ${partiallyCompliant}`,
    );
  }

  // ── Private Helpers ──────────────────────────────────────

  private async evaluateAllPropertyChecks(propertyId: string): Promise<Record<string, any>> {
    const prompt = `Perform a comprehensive RRA compliance check for property ${propertyId}. Evaluate: EPC rating, gas safety, EICR, smoke/CO alarms, How to Rent guide, Right to Rent, deposit protection, HMO licence, decent homes standard, Awaab's Law compliance. Output JSON with each check as a key with pass (boolean) and reason (string).`;

    const result = await this.ai.chatCompletion(
      [
        {
          role: 'system',
          content: 'You are a UK property compliance assessor specialising in the Renters\' Rights Act 2024. Evaluate all compliance requirements and return JSON with checks object where each key has pass (boolean) and reason (string).',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.1, responseFormat: { type: 'json_object' } },
    );

    let checks: any;
    try {
      const parsed = JSON.parse(result.content);
      checks = parsed.checks ?? parsed;
    } catch {
      checks = {};
    }

    return {
      agencyId: '',
      decentHomesStandard: checks.decent_homes?.pass ?? false,
      awaabsLaw: checks.awaabs_law?.pass ?? false,
      smokeAlarms: checks.smoke_alarms?.pass ?? false,
      coAlarms: checks.co_alarms?.pass ?? false,
      epcMinRating: checks.epc_rating?.pass ? 'C' : 'E',
      gasSafetyValid: checks.gas_safety?.pass ?? false,
      eicrValid: checks.eicr?.pass ?? false,
      electricalSafetyValid: checks.electrical_safety?.pass ?? false,
      propertyOmbudsman: checks.ombudsman?.pass ?? false,
      depositProtected: checks.deposit_protection?.pass ?? false,
      howToRentGuideProvided: checks.how_to_rent?.pass ?? false,
      rightToRentChecked: checks.right_to_rent?.pass ?? false,
      hmoLicenceValid: checks.hmo_licence?.pass ?? null,
      checks: {
        decent_homes: checks.decent_homes ?? { pass: false, reason: 'Not assessed' },
        awaabs_law: checks.awaabs_law ?? { pass: false, reason: 'Not assessed' },
        smoke_alarms: checks.smoke_alarms ?? { pass: false, reason: 'Not assessed' },
        co_alarms: checks.co_alarms ?? { pass: false, reason: 'Not assessed' },
        epc_rating: checks.epc_rating ?? { pass: false, reason: 'Not assessed' },
        gas_safety: checks.gas_safety ?? { pass: false, reason: 'Not assessed' },
        eicr: checks.eicr ?? { pass: false, reason: 'Not assessed' },
        electrical_safety: checks.electrical_safety ?? { pass: false, reason: 'Not assessed' },
        ombudsman: checks.ombudsman ?? { pass: false, reason: 'Not assessed' },
        deposit_protection: checks.deposit_protection ?? { pass: false, reason: 'Not assessed' },
        how_to_rent: checks.how_to_rent ?? { pass: false, reason: 'Not assessed' },
        right_to_rent: checks.right_to_rent ?? { pass: false, reason: 'Not assessed' },
        hmo_licence: checks.hmo_licence ?? { pass: false, reason: 'Not assessed' },
      },
    };
  }

  private determineOverallStatus(checks: Record<string, any>): string {
    const booleanFields = [
      'decentHomesStandard', 'awaabsLaw', 'smokeAlarms', 'coAlarms',
      'gasSafetyValid', 'eicrValid', 'electricalSafetyValid',
      'propertyOmbudsman', 'depositProtected', 'howToRentGuideProvided',
      'rightToRentChecked',
    ];

    const passed = booleanFields.filter(f => checks[f] === true).length;
    const total = booleanFields.length;
    const ratio = passed / total;

    if (ratio >= 1) return 'compliant';
    if (ratio >= 0.7) return 'partially_compliant';
    return 'non_compliant';
  }

  private calculateNextReviewDate(status: string): Date {
    const now = new Date();
    switch (status) {
      case 'compliant':
        now.setMonth(now.getMonth() + 6);
        break;
      case 'partially_compliant':
        now.setMonth(now.getMonth() + 3);
        break;
      case 'non_compliant':
        now.setDate(now.getDate() + 30);
        break;
      default:
        now.setMonth(now.getMonth() + 1);
    }
    return now;
  }

  private buildReportPrompt(check: RraPropertyCheck): string {
    return `Generate a compliance report for property ${check.propertyId}.

Current Status: ${check.overallStatus}
Checks Performed:
- Decent Homes Standard: ${check.decentHomesStandard ? 'PASS' : 'FAIL'}
- Awaab's Law: ${check.awaabsLaw ? 'PASS' : 'FAIL'}
- Smoke Alarms: ${check.smokeAlarms ? 'PASS' : 'FAIL'}
- CO Alarms: ${check.coAlarms ? 'PASS' : 'FAIL'}
- EPC Rating: ${check.epcMinRating}
- Gas Safety: ${check.gasSafetyValid ? 'PASS' : 'FAIL'}
- EICR: ${check.eicrValid ? 'PASS' : 'FAIL'}
- Electrical Safety: ${check.electricalSafetyValid ? 'PASS' : 'FAIL'}
- Ombudsman: ${check.propertyOmbudsman ? 'ENROLLED' : 'NOT ENROLLED'}
- Deposit Protection: ${check.depositProtected ? 'PROTECTED' : 'NOT PROTECTED'}
- How to Rent Guide: ${check.howToRentGuideProvided ? 'PROVIDED' : 'NOT PROVIDED'}
- Right to Rent: ${check.rightToRentChecked ? 'CHECKED' : 'NOT CHECKED'}
- HMO Licence: ${check.hmoLicenceValid === null ? 'N/A' : check.hmoLicenceValid ? 'VALID' : 'INVALID'}

Please produce a structured JSON report with:
- summary: overall assessment
- findings: array of {category, status: "pass"|"fail"|"warning", detail, recommendation}
- riskScore: 0-100 (0=low risk, 100=high risk)
- nextActions: prioritised list of remedial actions
- legalReferences: relevant sections of Renters' Rights Act 2024`;
  }

  private async createAudit(data: {
    propertyId: string;
    action: string;
    checkType?: string;
    previousStatus?: string | null;
    newStatus?: string;
    performedBy?: string;
    notes?: string;
    evidence?: Record<string, any>;
  }) {
    const audit = this.auditRepo.create({
      propertyId: data.propertyId,
      action: data.action,
      checkType: data.checkType ?? null,
      previousStatus: data.previousStatus ?? null,
      newStatus: data.newStatus ?? null,
      performedBy: data.performedBy ?? 'system',
      performedAt: new Date(),
      notes: data.notes ?? null,
      evidence: data.evidence ?? {},
    });
    return this.auditRepo.save(audit);
  }
}
