// ============================================================
// NextRoof — AI Feedback Service
// Collects user feedback, tracks outcomes, curates training data
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AiFeedback, PredictionOutcome } from './ai-training.entities';

export interface FeedbackRequest {
  predictionId: string;
  source: string;
  contentType: string;
  rating: number;
  comment?: string;
  sentiment?: string;
  userId?: string;
  agencyId?: string;
  propertyId?: string;
  promptId?: string;
  promptVersion?: number;
  modelName?: string;
  modelVersion?: string;
  confidence?: number;
  aiInput?: Record<string, any>;
  aiOutput?: Record<string, any>;
}

export interface OutcomeRequest {
  predictionId: string;
  predictionType: string;
  modelName: string;
  modelVersion: string;
  predictedScore?: number;
  predictedConfidence?: number;
  actualValue?: number;
  actualOutcome?: string;
  entityType?: string;
  entityId?: string;
  agencyId?: string;
  resolutionNotes?: string;
}

@Injectable()
export class AiFeedbackService {
  private readonly logger = new Logger(AiFeedbackService.name);

  constructor(
    @InjectRepository(AiFeedback) private feedback: Repository<AiFeedback>,
    @InjectRepository(PredictionOutcome) private outcomes: Repository<PredictionOutcome>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
  ) {}

  // ── Submit feedback on an AI output ──────────────────────
  async submitFeedback(req: FeedbackRequest): Promise<{ id: string; saved: boolean }> {
    // Validate rating
    const rating = Math.max(1, Math.min(5, Math.round(req.rating)));
    const sentiment = req.sentiment || this.inferSentiment(rating, req.comment);

    const record = await this.feedback.save({
      predictionId: req.predictionId,
      source: req.source,
      contentType: req.contentType,
      rating,
      comment: req.comment,
      sentiment,
      userId: req.userId,
      agencyId: req.agencyId,
      propertyId: req.propertyId,
      promptId: req.promptId,
      promptVersion: req.promptVersion,
      modelName: req.modelName,
      modelVersion: req.modelVersion,
      confidence: req.confidence,
      aiInput: req.aiInput,
      aiOutput: req.aiOutput,
    });

    // Update real-time stats in Redis
    await this.updateRealtimeStats(req.contentType, req.modelName, rating);

    // Emit event for downstream processing
    await this.kafka.emit('ai.feedback.submitted', {
      feedbackId: record.id,
      contentType: req.contentType,
      rating,
      sentiment,
      modelName: req.modelName,
    });

    return { id: record.id, saved: true };
  }

  // ── Record actual outcome for prediction ─────────────────
  async recordOutcome(req: OutcomeRequest): Promise<{ id: string; saved: boolean }> {
    const record = await this.outcomes.save({
      predictionId: req.predictionId,
      predictionType: req.predictionType,
      modelName: req.modelName,
      modelVersion: req.modelVersion,
      predictedScore: req.predictedScore,
      predictedConfidence: req.predictedConfidence,
      actualValue: req.actualValue,
      actualOutcome: req.actualOutcome,
      entityType: req.entityType,
      entityId: req.entityId,
      agencyId: req.agencyId,
      resolutionNotes: req.resolutionNotes,
      resolved: true,
      resolvedAt: new Date(),
    });

    // Calculate error metrics
    if (req.predictedScore !== undefined && req.actualValue !== undefined) {
      const errorAbs = Math.abs(req.predictedScore - req.actualValue);
      const errorRel = req.actualValue !== 0 ? errorAbs / Math.abs(req.actualValue) : 0;
      await this.outcomes.update({ id: record.id }, {
        errorAbsolute: errorAbs,
        errorRelative: errorRel,
      });
    }

    await this.kafka.emit('ai.outcome.recorded', {
      outcomeId: record.id,
      predictionType: req.predictionType,
      modelName: req.modelName,
    });

    return { id: record.id, saved: true };
  }

  // ── Bulk record outcomes (for batch resolution) ──────────
  async bulkRecordOutcomes(outcomes: OutcomeRequest[]): Promise<{ processed: number; saved: number }> {
    let saved = 0;
    for (const outcome of outcomes) {
      try {
        await this.recordOutcome(outcome);
        saved++;
      } catch (err) {
        this.logger.warn(`Failed to record outcome for ${outcome.predictionId}: ${err}`);
      }
    }
    return { processed: outcomes.length, saved };
  }

  // ── Get feedback analytics ───────────────────────────────
  async getFeedbackAnalytics(params: {
    contentType?: string;
    modelName?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<{
    totalFeedback: number;
    avgRating: number;
    ratingDistribution: Record<number, number>;
    sentimentBreakdown: Record<string, number>;
    topIssues: { comment: string; count: number }[];
    trendingDown: boolean;
  }> {
    const qb = this.feedback.createQueryBuilder('f');
    if (params.contentType) qb.andWhere('f.contentType = :ct', { ct: params.contentType });
    if (params.modelName) qb.andWhere('f.modelName = :mn', { mn: params.modelName });
    if (params.dateFrom) qb.andWhere('f.createdAt >= :from', { from: params.dateFrom });
    if (params.dateTo) qb.andWhere('f.createdAt <= :to', { to: params.dateTo });

    const feedback = await qb.getMany();

    const totalFeedback = feedback.length;
    if (totalFeedback === 0) {
      return { totalFeedback: 0, avgRating: 0, ratingDistribution: {}, sentimentBreakdown: {}, topIssues: [], trendingDown: false };
    }

    const avgRating = feedback.reduce((sum, f) => sum + f.rating, 0) / totalFeedback;

    const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const sentimentBreakdown: Record<string, number> = {};
    const commentCounts: Record<string, number> = {};

    for (const f of feedback) {
      ratingDistribution[f.rating] = (ratingDistribution[f.rating] || 0) + 1;
      sentimentBreakdown[f.sentiment] = (sentimentBreakdown[f.sentiment] || 0) + 1;
      if (f.comment && f.comment.length > 5) {
        const key = f.comment.toLowerCase().trim().slice(0, 100);
        commentCounts[key] = (commentCounts[key] || 0) + 1;
      }
    }

    const topIssues = Object.entries(commentCounts)
      .map(([comment, count]) => ({ comment, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Check if ratings are trending down (last 7 days vs prior 7 days)
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 86400000);
    const recent = feedback.filter(f => f.createdAt >= sevenDaysAgo);
    const prior = feedback.filter(f => f.createdAt >= fourteenDaysAgo && f.createdAt < sevenDaysAgo);
    const recentAvg = recent.length > 0 ? recent.reduce((s, f) => s + f.rating, 0) / recent.length : avgRating;
    const priorAvg = prior.length > 0 ? prior.reduce((s, f) => s + f.rating, 0) / prior.length : avgRating;
    const trendingDown = recentAvg < priorAvg - 0.2 && recent.length >= 3;

    return { totalFeedback, avgRating: Math.round(avgRating * 100) / 100, ratingDistribution, sentimentBreakdown, topIssues, trendingDown };
  }

  // ── Get model performance from feedback ──────────────────
  async getModelPerformance(modelName: string): Promise<{
    totalFeedback: number;
    avgRating: number;
    positiveRate: number;
    negativeRate: number;
    sentimentBreakdown: Record<string, number>;
    byContentType: Record<string, { count: number; avgRating: number }>;
  }> {
    const feedback = await this.feedback.find({ where: { modelName } });
    const totalFeedback = feedback.length;
    if (totalFeedback === 0) {
      return { totalFeedback: 0, avgRating: 0, positiveRate: 0, negativeRate: 0, sentimentBreakdown: {}, byContentType: {} };
    }

    const avgRating = feedback.reduce((s, f) => s + f.rating, 0) / totalFeedback;
    const positiveRate = feedback.filter(f => f.rating >= 4).length / totalFeedback;
    const negativeRate = feedback.filter(f => f.rating <= 2).length / totalFeedback;

    const sentimentBreakdown: Record<string, number> = {};
    const byContentType: Record<string, { count: number; totalRating: number }> = {};

    for (const f of feedback) {
      sentimentBreakdown[f.sentiment] = (sentimentBreakdown[f.sentiment] || 0) + 1;
      if (!byContentType[f.contentType]) byContentType[f.contentType] = { count: 0, totalRating: 0 };
      byContentType[f.contentType].count++;
      byContentType[f.contentType].totalRating += f.rating;
    }

    const byContentTypeAvg: Record<string, { count: number; avgRating: number }> = {};
    for (const [k, v] of Object.entries(byContentType)) {
      byContentTypeAvg[k] = { count: v.count, avgRating: Math.round((v.totalRating / v.count) * 100) / 100 };
    }

    return { totalFeedback, avgRating: Math.round(avgRating * 100) / 100, positiveRate, negativeRate, sentimentBreakdown, byContentType: byContentTypeAvg };
  }

  // ── Get unresolved predictions for outcome tracking ──────
  async getUnresolvedPredictions(predictionType?: string, olderThanDays: number = 7): Promise<any[]> {
    const cutoff = new Date(Date.now() - olderThanDays * 86400000);
    const qb = this.outcomes.createQueryBuilder('o')
      .where('o.resolved = :resolved', { resolved: false })
      .andWhere('o.createdAt <= :cutoff', { cutoff });
    if (predictionType) qb.andWhere('o.predictionType = :pt', { pt: predictionType });
    return qb.limit(100).getMany();
  }

  // ── Auto-resolve predictions using feedback signals ──────
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async autoResolveOutcomes(): Promise<void> {
    this.logger.log('Auto-resolving prediction outcomes...');

    // Find predictions that have feedback but no outcome recorded
    const pending = await this.outcomes.find({
      where: { resolved: false },
      take: 200,
    });

    let resolved = 0;
    for (const outcome of pending) {
      // Check if there's feedback for this prediction
      const fb = await this.feedback.findOne({
        where: { predictionId: outcome.predictionId },
        order: { createdAt: 'DESC' },
      });

      if (fb) {
        // Use feedback as outcome signal
        const actualOutcome = fb.rating >= 4 ? 'correct' : fb.rating <= 2 ? 'wrong_direction' : 'partial';
        await this.outcomes.update({ id: outcome.id }, {
          resolved: true,
          resolvedAt: new Date(),
          actualOutcome,
          resolutionNotes: `Auto-resolved from user feedback (rating: ${fb.rating})`,
        });
        resolved++;
      }
    }

    this.logger.log(`Auto-resolved ${resolved} prediction outcomes`);
  }

  // ── Helpers ──────────────────────────────────────────────
  private inferSentiment(rating: number, comment?: string): string {
    if (rating >= 4) return 'useful';
    if (rating <= 2) {
      if (comment?.toLowerCase().includes('wrong') || comment?.toLowerCase().includes('incorrect')) return 'incorrect';
      if (comment?.toLowerCase().includes('harmful') || comment?.toLowerCase().includes('offensive')) return 'harmful';
      return 'not_useful';
    }
    return 'useful';
  }

  private async updateRealtimeStats(contentType: string, modelName: string | undefined, rating: number): Promise<void> {
    try {
      const day = new Date().toISOString().slice(0, 10);
      const key = `ai:feedback:${day}:${contentType}`;
      await this.redis.hincrby(key, 'total', 1);
      await this.redis.hincrby(key, `rating_${rating}`, 1);
      await this.redis.expire(key, 86400 * 30);

      if (modelName) {
        const modelKey = `ai:model_feedback:${day}:${modelName}`;
        await this.redis.hincrby(modelKey, 'total', 1);
        await this.redis.hincrby(modelKey, 'rating_sum', rating);
        if (rating >= 4) await this.redis.hincrby(modelKey, 'positive', 1);
        if (rating <= 2) await this.redis.hincrby(modelKey, 'negative', 1);
        await this.redis.expire(modelKey, 86400 * 30);
      }
    } catch { /* non-critical */ }
  }
}
