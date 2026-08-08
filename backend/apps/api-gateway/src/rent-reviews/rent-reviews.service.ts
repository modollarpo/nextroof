// ============================================================
// NextRoof — Rent Review Automation Service
// UK Renters' Rights Act 2024 compliant rent review lifecycle.
// Uses Azure OpenAI for market analysis and notice generation.
// ============================================================
import {
  Injectable, Logger, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, LessThan, Between, DataSource } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import { KafkaProducerService, EVENT_TOPICS } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient, ChatMessage } from '../common/ai/azure-openai.client';
import { Tenancy } from '../common/entities/entities';
import {
  RentReview, RentReviewComparable, RentReviewHistory, RentReviewNotice,
} from './rent-review.entity';
import { CreateRentReviewDto } from './dto/create-rent-review.dto';
import { ProposeIncreaseDto } from './dto/propose-increase.dto';
import { RespondToProposalDto } from './dto/respond-to-proposal.dto';
import { ServeSection13NoticeDto, ServeCounterNoticeDto } from './dto/serve-notice.dto';
import { CompleteReviewDto } from './dto/complete-review.dto';

const UK_MIN_RENT_INCREASE_MONTHS = 12;
const UK_SECTION_13_NOTICE_DAYS = 1;
const UK_SECTION_21_NOTICE_MONTHS = 2;
const UK_RESPONSE_DEADLINE_DAYS = 21;

@Injectable()
export class RentReviewsService {
  private readonly logger = new Logger(RentReviewsService.name);

  constructor(
    @InjectRepository(RentReview) private reviewRepo: Repository<RentReview>,
    @InjectRepository(RentReviewComparable) private comparableRepo: Repository<RentReviewComparable>,
    @InjectRepository(RentReviewHistory) private historyRepo: Repository<RentReviewHistory>,
    @InjectRepository(RentReviewNotice) private noticeRepo: Repository<RentReviewNotice>,
    @InjectRepository(Tenancy) private tenancyRepo: Repository<Tenancy>,
    private ds: DataSource,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  // ── Initiate Review ─────────────────────────────────────────
  async initiateReview(dto: CreateRentReviewDto): Promise<RentReview> {
    await this.checkEligibility(dto.tenancyId);

    let landlordId = dto.landlordId;
    let tenantId = dto.tenantId;
    let propertyId = dto.propertyId;
    let agencyId = dto.agencyId;
    let currentRent = dto.currentRent;

    if (!landlordId || !tenantId || !propertyId || !agencyId || currentRent == null) {
      const tenancy = await this.tenancyRepo.findOne({ where: { id: dto.tenancyId } });
      if (!tenancy) throw new NotFoundException('Tenancy not found');
      const primaryTenant = await this.ds.query(
        `SELECT "userId" FROM tenancy.tenants WHERE "tenancyId" = $1 AND "isPrimary" = TRUE LIMIT 1`,
        [dto.tenancyId],
      ).catch(() => []);
      landlordId = landlordId ?? tenancy.landlordId;
      tenantId = tenantId ?? primaryTenant[0]?.userId ?? null;
      propertyId = propertyId ?? tenancy.propertyId;
      agencyId = agencyId ?? tenancy.agencyId;
      currentRent = currentRent ?? Number(tenancy.monthlyRent ?? 0);
    }

    const effectiveDate = dto.effectiveDate ? new Date(dto.effectiveDate) : new Date();
    const responseDeadline = new Date(effectiveDate);
    responseDeadline.setDate(responseDeadline.getDate() - UK_RESPONSE_DEADLINE_DAYS);

    const landlordNoticeDate = new Date();
    const noticeMinDate = new Date();
    noticeMinDate.setDate(noticeMinDate.getDate() + UK_SECTION_13_NOTICE_DAYS);
    if (effectiveDate < noticeMinDate) {
      throw new BadRequestException(
        `Effective date must be at least ${UK_SECTION_13_NOTICE_DAYS} day(s) after notice is served under Section 13`,
      );
    }

    let proposedIncreasePct: number | null = null;
    let proposedIncreaseAmount: number | null = null;
    if (dto.proposedRent) {
      proposedIncreaseAmount = dto.proposedRent - currentRent;
      proposedIncreasePct = currentRent > 0 ? (proposedIncreaseAmount / currentRent) * 100 : 0;
    }

    const review = await this.reviewRepo.save(
      this.reviewRepo.create({
        tenancyId: dto.tenancyId,
        landlordId,
        tenantId,
        propertyId,
        agencyId,
        reviewType: dto.reviewType,
        status: dto.proposedRent ? 'proposed' : 'scheduled',
        currentRent,
        proposedRent: dto.proposedRent ?? null,
        proposedIncreasePct,
        proposedIncreaseAmount,
        currency: dto.currency ?? 'GBP',
        effectiveDate,
        responseDeadline,
        landlordNoticeDate,
        regionCode: dto.regionCode ?? 'GB',
        notes: dto.notes,
      }),
    );

    await this.recordHistory(review.id, 'review_initiated', null, JSON.stringify({
      reviewType: dto.reviewType,
      currentRent,
      proposedRent: dto.proposedRent,
    }), landlordId ?? 'system');

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_INITIATED, {
      reviewId: review.id,
      tenancyId: review.tenancyId,
      landlordId: review.landlordId,
      tenantId: review.tenantId,
      propertyId: review.propertyId,
      agencyId: review.agencyId,
      reviewType: review.reviewType,
      currentRent: review.currentRent,
      proposedRent: review.proposedRent,
      effectiveDate: review.effectiveDate,
    });

    return review;
  }

  // ── Market Rent Estimate ─────────────────────────────────────
  async getMarketRentEstimate(propertyId: string): Promise<{
    estimatedRent: number;
    comparables: RentReviewComparable[];
    analysis: string;
    confidence: number;
  }> {
    const comparables = await this.comparableRepo.find({
      where: { propertyId },
      order: { fetchedAt: 'DESC' },
      take: 20,
    });

    const comparableSummary = comparables.length > 0
      ? comparables.map(c => ({
          address: c.address,
          bedrooms: c.bedrooms,
          bathrooms: c.bathrooms,
          sqm: c.sqm,
          rentAmount: c.rentAmount,
          rentPerSqm: c.rentPerSqm,
          distanceMeters: c.distanceMeters,
          source: c.source,
        }))
      : [];

    const prompt: ChatMessage[] = [{
      role: 'user',
      content: `You are a UK rental market analyst. Analyse the following comparable rental properties and provide a market rent estimate for the subject property.

Comparable properties:
${JSON.stringify(comparableSummary, null, 2)}

Provide a JSON response with:
{
  "estimatedRent": <number>,
  "analysis": "<2-3 sentence market analysis>",
  "confidence": <0.0-1.0>,
  "comparableCount": <number>,
  "priceRange": { "low": <number>, "high": <number> }
}`,
    }];

    const result = await this.ai.generateJson<{
      estimatedRent: number;
      analysis: string;
      confidence: number;
      comparableCount: number;
      priceRange: { low: number; high: number };
    }>(prompt, { temperature: 0.2 });

    return {
      estimatedRent: result?.estimatedRent ?? 0,
      comparables,
      analysis: result?.analysis ?? 'Insufficient comparable data for analysis',
      confidence: result?.confidence ?? 0,
    };
  }

  // ── Propose Increase ─────────────────────────────────────────
  async proposeIncrease(
    reviewId: string,
    dto: ProposeIncreaseDto,
  ): Promise<RentReview> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    if (!['scheduled', 'in_progress'].includes(review.status)) {
      throw new BadRequestException(`Cannot propose increase in status: ${review.status}`);
    }

    const increasePct = dto.increasePct ?? ((dto.proposedRent - review.currentRent) / review.currentRent) * 100;
    const increaseAmount = dto.proposedRent - review.currentRent;

    const justification = dto.justification || await this.generateJustification(review, dto.proposedRent, increasePct);

    review.proposedRent = dto.proposedRent;
    review.proposedIncreasePct = increasePct;
    review.proposedIncreaseAmount = increaseAmount;
    review.status = 'proposed';
    review.notes = justification;
    await this.reviewRepo.save(review);

    await this.recordHistory(reviewId, 'increase_proposed',
      `${review.currentRent}`, `${dto.proposedRent}`, review.landlordId, justification);

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_PROPOSED, {
      reviewId,
      tenancyId: review.tenancyId,
      landlordId: review.landlordId,
      tenantId: review.tenantId,
      proposedRent: dto.proposedRent,
      increasePct,
      increaseAmount,
      effectiveDate: review.effectiveDate,
    });

    return review;
  }

  // ── Respond to Proposal ──────────────────────────────────────
  async respondToProposal(
    reviewId: string,
    dto: RespondToProposalDto,
  ): Promise<RentReview> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    if (review.status !== 'proposed') {
      throw new BadRequestException(`Cannot respond in status: ${review.status}`);
    }

    if (dto.response === 'accept') {
      review.status = 'agreed';
      await this.reviewRepo.save(review);

      await this.recordHistory(reviewId, 'proposal_accepted',
        'proposed', 'agreed', review.tenantId, dto.notes);

      await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_COMPLETED, {
        reviewId,
        tenancyId: review.tenancyId,
        finalRent: review.proposedRent,
        agreedBy: review.tenantId,
      });
    } else if (dto.response === 'counter') {
      if (!dto.counterRent) throw new BadRequestException('counterRent is required for counter response');

      review.proposedRent = dto.counterRent;
      review.proposedIncreaseAmount = dto.counterRent - review.currentRent;
      review.proposedIncreasePct = ((dto.counterRent - review.currentRent) / review.currentRent) * 100;
      review.status = 'proposed';
      review.notes = dto.notes ?? review.notes;
      await this.reviewRepo.save(review);

      await this.recordHistory(reviewId, 'proposal_countered',
        `${review.currentRent}`, `${dto.counterRent}`, review.tenantId, dto.notes);

      await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_COUNTER_SERVED, {
        reviewId,
        tenancyId: review.tenancyId,
        counterRent: dto.counterRent,
      });
    } else if (dto.response === 'dispute') {
      review.status = 'disputed';
      await this.reviewRepo.save(review);

      await this.recordHistory(reviewId, 'proposal_disputed',
        'proposed', 'disputed', review.tenantId, dto.notes);

      await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_REFERRED_TTAR, {
        reviewId,
        tenancyId: review.tenancyId,
        reason: dto.notes ?? 'Tenant disputed proposed increase',
      });
    }

    return review;
  }

  // ── Serve Section 13 Notice ──────────────────────────────────
  async serveSection13Notice(
    reviewId: string,
    dto: ServeSection13NoticeDto,
  ): Promise<RentReviewNotice> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    const validUntil = new Date();
    validUntil.setMonth(validUntil.getMonth() + UK_SECTION_21_NOTICE_MONTHS);

    const noticeContent = await this.generateSection13Content(review);

    const notice = await this.noticeRepo.save(
      this.noticeRepo.create({
        reviewId,
        noticeType: 'section_13',
        servedBy: review.landlordId,
        servedAt: new Date(),
        validUntil,
        tenantId: review.tenantId,
        landlordId: review.landlordId,
        propertyId: review.propertyId,
        status: 'served',
        noticeContent,
        deliveryMethod: dto.deliveryMethod ?? 'email',
      }),
    );

    review.landlordNoticeDate = new Date();
    review.status = 'in_progress';
    await this.reviewRepo.save(review);

    await this.recordHistory(reviewId, 'section_13_served', null, notice.id, review.landlordId, dto.notes);

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_NOTICE_SERVED, {
      reviewId,
      noticeId: notice.id,
      noticeType: 'section_13',
      servedBy: review.landlordId,
      tenantId: review.tenantId,
      validUntil,
      proposedRent: review.proposedRent,
      effectiveDate: review.effectiveDate,
    });

    return notice;
  }

  // ── Counter Notice (Tenant) ──────────────────────────────────
  async serveSection13CounterNotice(
    reviewId: string,
    dto: ServeCounterNoticeDto,
  ): Promise<RentReviewNotice> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    const existingNotice = await this.noticeRepo.findOne({
      where: { reviewId, noticeType: 'section_13', status: 'served' },
    });
    if (!existingNotice) throw new BadRequestException('No served Section 13 notice to counter');

    const noticeContent = await this.generateCounterNoticeContent(review, dto.counterRent);

    const notice = await this.noticeRepo.save(
      this.noticeRepo.create({
        reviewId,
        noticeType: 'section_13_counter',
        servedBy: review.tenantId,
        servedAt: new Date(),
        validUntil: existingNotice.validUntil,
        tenantId: review.tenantId,
        landlordId: review.landlordId,
        propertyId: review.propertyId,
        status: 'served',
        noticeContent,
        deliveryMethod: 'email',
      }),
    );

    existingNotice.status = 'countered';
    await this.noticeRepo.save(existingNotice);

    review.proposedRent = dto.counterRent;
    review.proposedIncreaseAmount = dto.counterRent - review.currentRent;
    review.proposedIncreasePct = ((dto.counterRent - review.currentRent) / review.currentRent) * 100;
    review.status = 'proposed';
    await this.reviewRepo.save(review);

    await this.recordHistory(reviewId, 'section_13_counter_served',
      existingNotice.id, notice.id, review.tenantId, dto.notes);

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_COUNTER_SERVED, {
      reviewId,
      noticeId: notice.id,
      counterRent: dto.counterRent,
      tenantId: review.tenantId,
    });

    return notice;
  }

  // ── Refer to TTAR ────────────────────────────────────────────
  async referToTtar(reviewId: string, reason?: string): Promise<RentReview> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    review.status = 'disputed';
    review.metadata = {
      ...review.metadata,
      ttarReferredAt: new Date().toISOString(),
      ttarReason: reason ?? 'Referred to First-tier Tribunal (Property Chamber)',
    };
    await this.reviewRepo.save(review);

    await this.recordHistory(reviewId, 'referred_to_ttar', review.status, 'disputed', review.tenantId, reason);

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_REFERRED_TTAR, {
      reviewId,
      tenancyId: review.tenancyId,
      landlordId: review.landlordId,
      tenantId: review.tenantId,
      propertyId: review.propertyId,
      reason: reason ?? 'Dispute referred to First-tier Tribunal (Property Chamber)',
    });

    return review;
  }

  // ── Complete Review ──────────────────────────────────────────
  async completeReview(reviewId: string, dto: CompleteReviewDto): Promise<RentReview> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    if (!['agreed', 'proposed'].includes(review.status)) {
      throw new BadRequestException(`Cannot complete review in status: ${review.status}`);
    }

    review.proposedRent = dto.finalRent;
    review.proposedIncreaseAmount = dto.finalRent - review.currentRent;
    review.proposedIncreasePct = ((dto.finalRent - review.currentRent) / review.currentRent) * 100;
    review.status = 'completed';
    review.notes = dto.notes ?? review.notes;
    await this.reviewRepo.save(review);

    await this.recordHistory(reviewId, 'review_completed',
      `${review.currentRent}`, `${dto.finalRent}`, review.landlordId, dto.notes);

    await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_COMPLETED, {
      reviewId,
      tenancyId: review.tenancyId,
      landlordId: review.landlordId,
      tenantId: review.tenantId,
      propertyId: review.propertyId,
      finalRent: dto.finalRent,
      increasePct: review.proposedIncreasePct,
    });

    return review;
  }

  // ── Queries ──────────────────────────────────────────────────
  async getReviewHistory(tenancyId: string): Promise<RentReview[]> {
    return this.reviewRepo.find({
      where: { tenancyId },
      order: { createdAt: 'DESC' },
    });
  }

  async getUpcomingReviews(agencyId: string): Promise<RentReview[]> {
    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 30);

    return this.reviewRepo.find({
      where: {
        agencyId,
        status: 'scheduled',
        effectiveDate: MoreThan(new Date()),
      },
      order: { effectiveDate: 'ASC' },
    });
  }

  async getReviewsByProperty(propertyId: string): Promise<RentReview[]> {
    return this.reviewRepo.find({
      where: { propertyId },
      order: { createdAt: 'DESC' },
    });
  }

  async getReviewsByTenancy(tenancyId: string): Promise<RentReview[]> {
    return this.reviewRepo.find({
      where: { tenancyId },
      order: { createdAt: 'DESC' },
    });
  }

  async getReviews(agencyId: string, page = 1, limit = 50, status?: string): Promise<{ reviews: RentReview[]; total: number }> {
    const where: Record<string, any> = { agencyId };
    if (status && status !== 'all') where.status = status;
    const [reviews, total] = await this.reviewRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { reviews, total };
  }

  async getReviewById(id: string): Promise<RentReview> {
    const review = await this.reviewRepo.findOne({ where: { id } });
    if (!review) throw new NotFoundException('Rent review not found');
    return review;
  }

  async getStats(agencyId: string): Promise<any> {
    const reviews = await this.reviewRepo.find({ where: { agencyId } });
    const proposed = reviews.filter(r => r.proposedIncreasePct != null);
    const averageIncrease = proposed.length > 0
      ? Number((proposed.reduce((s, r) => s + Number(r.proposedIncreasePct), 0) / proposed.length).toFixed(2))
      : 0;
    return {
      total: reviews.length,
      scheduled: reviews.filter(r => r.status === 'scheduled').length,
      inProgress: reviews.filter(r => r.status === 'in_progress' || r.status === 'proposed').length,
      completed: reviews.filter(r => r.status === 'completed' || r.status === 'agreed').length,
      upcoming: reviews.filter(r => r.status === 'scheduled' && r.effectiveDate && new Date(r.effectiveDate) > new Date()).length,
      averageIncrease,
    };
  }

  async getAuditTrail(reviewId: string): Promise<RentReviewHistory[]> {
    return this.historyRepo.find({
      where: { reviewId },
      order: { performedAt: 'ASC' },
    });
  }

  async checkReviewEligibility(tenancyId: string): Promise<{
    eligible: boolean;
    reason: string;
    lastReviewDate: Date | null;
    nextEligibleDate: Date | null;
  }> {
    const lastReview = await this.reviewRepo.findOne({
      where: {
        tenancyId,
        status: 'completed',
      },
      order: { createdAt: 'DESC' },
    });

    if (!lastReview) {
      return {
        eligible: true,
        reason: 'No previous rent reviews on record',
        lastReviewDate: null,
        nextEligibleDate: null,
      };
    }

    const nextEligible = new Date(lastReview.createdAt);
    nextEligible.setMonth(nextEligible.getMonth() + UK_MIN_RENT_INCREASE_MONTHS);

    if (new Date() < nextEligible) {
      return {
        eligible: false,
        reason: `Minimum ${UK_MIN_RENT_INCREASE_MONTHS} months between rent increases not met`,
        lastReviewDate: lastReview.createdAt,
        nextEligibleDate: nextEligible,
      };
    }

    return {
      eligible: true,
      reason: 'Review is legally permitted',
      lastReviewDate: lastReview.createdAt,
      nextEligibleDate: null,
    };
  }

  // ── AI Market Analysis Report ────────────────────────────────
  async generateRentReviewReport(reviewId: string): Promise<{
    report: string;
    marketAnalysis: string;
    recommendation: string;
  }> {
    const review = await this.reviewRepo.findOne({ where: { id: reviewId } });
    if (!review) throw new NotFoundException('Rent review not found');

    const comparables = await this.comparableRepo.find({
      where: { reviewId },
      order: { fetchedAt: 'DESC' },
    });

    const prompt: ChatMessage[] = [{
      role: 'user',
      content: `You are a UK rental market analyst generating a rent review report for a property under the Renters' Rights Act 2024.

Review Details:
- Current Rent: ${review.currency} ${review.currentRent}
- Proposed Rent: ${review.currency} ${review.proposedRent ?? 'Not yet proposed'}
- Review Type: ${review.reviewType}
- Status: ${review.status}
- Effective Date: ${review.effectiveDate?.toISOString() ?? 'TBC'}

Comparable Properties:
${comparables.length > 0 ? comparables.map(c =>
  `- ${c.address}: ${review.currency} ${c.rentAmount}/mo (${c.bedrooms} bed, ${c.sqm ?? 'N/A'} sqm, ${c.distanceMeters ?? 'N/A'}m away)`
).join('\n') : 'No comparable data available'}

Generate a comprehensive rent review report with:
1. Executive Summary
2. Market Analysis based on comparables
3. Legal Considerations (Section 13 notice requirements)
4. Recommendation
5. Risk Assessment

Format as structured text with clear headings.`,
    }];

    const result = await this.ai.chatCompletion(prompt, { temperature: 0.3, maxTokens: 2000 });

    return {
      report: result.content,
      marketAnalysis: `Based on ${comparables.length} comparable properties, market analysis suggests appropriate rental range.`,
      recommendation: review.proposedRent
        ? `Proposed rent of ${review.currency} ${review.proposedRent} is under review`
        : 'Market analysis pending - propose increase after analysis',
    };
  }

  // ── Cron Jobs ────────────────────────────────────────────────
  @Cron('0 9 1 * *')
  async checkUpcomingReviewDeadlines(): Promise<void> {
    this.logger.log('Running monthly review deadline check...');
    const upcoming = await this.reviewRepo.find({
      where: {
        status: 'scheduled',
        effectiveDate: Between(new Date(), new Date(Date.now() + 30 * 86400 * 1000)),
      },
    });

    for (const review of upcoming) {
      await this.kafka.emit(EVENT_TOPICS.NOTIFICATION_SEND, {
        userId: review.landlordId,
        type: 'rent_review_deadline',
        title: 'Rent Review Deadline Approaching',
        body: `A rent review for property ${review.propertyId} is due within 30 days. Current rent: ${review.currency} ${review.currentRent}.`,
        data: { reviewId: review.id },
      });
    }

    this.logger.log(`Notified ${upcoming.length} upcoming review deadlines`);
  }

  @Cron('0 8 * * 1')
  async checkExpiredNotices(): Promise<void> {
    this.logger.log('Running weekly expired notice check...');
    const expired = await this.noticeRepo.find({
      where: {
        status: 'served',
        validUntil: LessThan(new Date()),
      },
    });

    for (const notice of expired) {
      notice.status = 'expired';
      await this.noticeRepo.save(notice);

      await this.recordHistory(notice.reviewId, 'notice_expired',
        'served', 'expired', 'system', 'Notice expired automatically');

      await this.kafka.emit(EVENT_TOPICS.RENT_REVIEW_EXPIRED, {
        reviewId: notice.reviewId,
        noticeId: notice.id,
        noticeType: notice.noticeType,
        expiredAt: new Date(),
      });
    }

    this.logger.log(`Expired ${expired.length} notices`);
  }

  // ── Private Helpers ──────────────────────────────────────────
  private async checkEligibility(tenancyId: string): Promise<void> {
    const eligibility = await this.checkReviewEligibility(tenancyId);
    if (!eligibility.eligible) {
      throw new BadRequestException(eligibility.reason);
    }
  }

  private async recordHistory(
    reviewId: string,
    action: string,
    previousValue: string | null,
    newValue: string | null,
    performedBy: string,
    notes?: string,
  ): Promise<void> {
    await this.historyRepo.save(
      this.historyRepo.create({
        reviewId,
        action,
        previousValue,
        newValue,
        performedBy,
        notes,
      }),
    );
  }

  private async generateJustification(
    review: RentReview,
    proposedRent: number,
    increasePct: number,
  ): Promise<string> {
    const prompt: ChatMessage[] = [{
      role: 'user',
      content: `You are a UK property management professional. Generate a concise justification for a rent increase.

Current Rent: ${review.currency} ${review.currentRent}
Proposed Rent: ${review.currency} ${proposedRent}
Increase: ${increasePct.toFixed(1)}%
Review Type: ${review.reviewType}
Region: ${review.regionCode}

Provide a professional 2-3 sentence justification referencing market conditions and the Renters' Rights Act 2024.`,
    }];

    const result = await this.ai.chatCompletionWithMini(prompt, { temperature: 0.4, maxTokens: 300 });
    return result.content || `Proposed increase of ${increasePct.toFixed(1)}% to align with current market conditions.`;
  }

  private async generateSection13Content(review: RentReview): Promise<string> {
    const prompt: ChatMessage[] = [{
      role: 'user',
      content: `Generate a Section 13 notice under the UK Renters' Rights Act 2024 for a rent increase.

Landlord ID: ${review.landlordId}
Tenant ID: ${review.tenantId}
Property ID: ${review.propertyId}
Current Rent: ${review.currency} ${review.currentRent}/month
Proposed New Rent: ${review.currency} ${review.proposedRent}/month
Effective Date: ${review.effectiveDate?.toISOString() ?? 'TBC'}

The notice must comply with Section 13 requirements and include:
1. Clear statement of current rent and proposed new rent
2. Effective date of the increase
3. Tenant's right to refer to First-tier Tribunal (Property Chamber)
4. Minimum notice period requirements

Format as a formal legal notice.`,
    }];

    const result = await this.ai.chatCompletion(prompt, { temperature: 0.2, maxTokens: 1000 });
    return result.content || `Section 13 Notice: Proposed rent increase from ${review.currency} ${review.currentRent} to ${review.currency} ${review.proposedRent} effective ${review.effectiveDate?.toISOString()}`;
  }

  private async generateCounterNoticeContent(review: RentReview, counterRent: number): Promise<string> {
    const prompt: ChatMessage[] = [{
      role: 'user',
      content: `Generate a counter-notice to a Section 13 rent increase notice under the UK Renters' Rights Act 2024.

Original proposed rent: ${review.currency} ${review.proposedRent}/month
Counter-proposed rent: ${review.currency} ${counterRent}/month
Tenancy ID: ${review.tenancyId}

The counter-notice should:
1. Reference the original Section 13 notice
2. State the tenant's proposed alternative rent
3. Include grounds for the counter-proposal
4. Reference tenant's rights under the Renters' Rights Act 2024

Format as a formal legal notice.`,
    }];

    const result = await this.ai.chatCompletion(prompt, { temperature: 0.2, maxTokens: 1000 });
    return result.content || `Counter-Notice: Tenant proposes rent of ${review.currency} ${counterRent}/month in response to Section 13 notice proposing ${review.currency} ${review.proposedRent}/month.`;
  }
}
