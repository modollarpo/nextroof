// ============================================================
// NextRoof — AI Model Registry & Versioning Service
// Track model versions, A/B test, compare performance
// ============================================================
import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { ModelRegistry, ModelPerformanceSnapshot } from './ai-training.entities';
import { AiFeedbackService } from './ai-feedback.service';

@Injectable()
export class ModelRegistryService {
  private readonly logger = new Logger(ModelRegistryService.name);

  constructor(
    @InjectRepository(ModelRegistry) private models: Repository<ModelRegistry>,
    @InjectRepository(ModelPerformanceSnapshot) private snapshots: Repository<ModelPerformanceSnapshot>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private feedbackService: AiFeedbackService,
  ) {}

  // ── Register a new model version ─────────────────────────
  async registerModel(params: {
    modelName: string;
    version: string;
    config?: Record<string, any>;
    systemPrompt?: string;
    deployment?: string;
    createdBy?: string;
  }): Promise<{ id: string }> {
    // Check if version already exists
    const existing = await this.models.findOne({ where: { modelName: params.modelName, version: params.version } });
    if (existing) throw new BadRequestException(`Model ${params.modelName} v${params.version} already exists`);

    const model = await this.models.save({
      modelName: params.modelName,
      version: params.version,
      status: 'draft',
      config: params.config ?? {},
      systemPrompt: params.systemPrompt,
      deployment: params.deployment,
      createdBy: params.createdBy,
    });

    return { id: model.id };
  }

  // ── Promote a model version ──────────────────────────────
  async promoteModel(modelId: string, targetStatus: 'staging' | 'active' | 'deprecated'): Promise<void> {
    const model = await this.models.findOne({ where: { id: modelId } });
    if (!model) throw new NotFoundException('Model not found');

    if (targetStatus === 'active') {
      // Demote current active version
      const currentActive = await this.models.find({ where: { modelName: model.modelName, status: 'active' } });
      for (const active of currentActive) {
        await this.models.update({ id: active.id }, { status: 'deprecated', deprecatedAt: new Date(), deprecationReason: 'Superseded by new version' });
      }
    }

    const updates: Partial<ModelRegistry> = { status: targetStatus };
    if (targetStatus === 'active') updates.promotedAt = new Date();
    if (targetStatus === 'deprecated') {
      updates.deprecatedAt = new Date();
      updates.deprecationReason = 'Manually deprecated';
    }

    await this.models.update({ id: modelId }, updates);
    await this.kafka.emit('ai.model.promoted', { modelId, modelName: model.modelName, version: model.version, status: targetStatus });
  }

  // ── Get active model for a task ──────────────────────────
  async getActiveModel(modelName: string): Promise<ModelRegistry | null> {
    const cached = await this.redis.get(`ai:active_model:${modelName}`);
    if (cached) return JSON.parse(cached);

    const model = await this.models.findOne({ where: { modelName, status: 'active' } });
    if (model) {
      await this.redis.setex(`ai:active_model:${modelName}`, 300, JSON.stringify(model));
    }
    return model;
  }

  // ── A/B test: Get model variant for request ──────────────
  async getModelForRequest(modelName: string, requestHash?: string): Promise<ModelRegistry> {
    // Get all active models for this name (supports A/B testing)
    const variants = await this.models.find({ where: { modelName, status: 'active' } });
    if (variants.length === 0) throw new NotFoundException(`No active model found for ${modelName}`);

    // Single variant — just return it
    if (variants.length === 1) return variants[0];

    // A/B test: route based on traffic percentage
    const roll = Math.random() * 100;
    let cumulative = 0;
    for (const variant of variants) {
      cumulative += variant.trafficPercentage;
      if (roll <= cumulative) return variant;
    }

    return variants[0]; // fallback
  }

  // ── Start A/B test between model versions ────────────────
  async startAbTest(params: {
    modelName: string;
    controlId: string;
    variantId: string;
    trafficSplit: number;  // % for variant (rest goes to control)
    durationDays?: number;
  }): Promise<{ testId: string }> {
    const control = await this.models.findOne({ where: { id: params.controlId } });
    const variant = await this.models.findOne({ where: { id: params.variantId } });

    if (!control || !variant) throw new NotFoundException('Model variant not found');
    if (control.modelName !== params.modelName || variant.modelName !== params.modelName) {
      throw new BadRequestException('Both models must belong to the same model family');
    }

    const testId = `ab-${params.modelName}-${Date.now().toString(36)}`;

    // Set traffic split
    await this.models.update({ id: params.controlId }, {
      trafficPercentage: 100 - params.trafficSplit,
      abTestGroupId: testId,
      isControl: true,
    });
    await this.models.update({ id: params.variantId }, {
      trafficPercentage: params.trafficSplit,
      abTestGroupId: testId,
      isControl: false,
    });

    this.logger.log(`A/B test started: ${testId} — control=${control.version} (${100 - params.trafficSplit}%) vs variant=${variant.version} (${params.trafficSplit}%)`);

    return { testId };
  }

  // ── Evaluate A/B test results ────────────────────────────
  async evaluateAbTest(testId: string): Promise<{
    control: { version: string; avgRating: number; sampleSize: number; positiveRate: number };
    variant: { version: string; avgRating: number; sampleSize: number; positiveRate: number };
    winner: string | null;
    confidenceLevel: number;
    lift: number;
  }> {
    const models = await this.models.find({ where: { abTestGroupId: testId } });
    if (models.length < 2) throw new NotFoundException('A/B test not found or incomplete');

    const control = models.find(m => m.isControl);
    const variant = models.find(m => !m.isControl);
    if (!control || !variant) throw new NotFoundException('Control or variant not found');

    const controlPerf = await this.feedbackService.getModelPerformance(control.modelName);
    const variantPerf = await this.feedbackService.getModelPerformance(variant.modelName);

    // Simple statistical comparison
    const controlAvg = controlPerf.avgRating;
    const variantAvg = variantPerf.avgRating;
    const lift = controlAvg > 0 ? ((variantAvg - controlAvg) / controlAvg) * 100 : 0;

    // Confidence based on sample sizes
    const minSample = Math.min(controlPerf.totalFeedback, variantPerf.totalFeedback);
    const confidenceLevel = Math.min(0.99, minSample / (minSample + 50));

    // Declare winner if variant outperforms by >5% with sufficient confidence
    const winner = lift > 5 && confidenceLevel > 0.8 ? variant.version : lift < -5 && confidenceLevel > 0.8 ? control.version : null;

    return {
      control: { version: control.version, avgRating: controlAvg, sampleSize: controlPerf.totalFeedback, positiveRate: controlPerf.positiveRate },
      variant: { version: variant.version, avgRating: variantAvg, sampleSize: variantPerf.totalFeedback, positiveRate: variantPerf.positiveRate },
      winner,
      confidenceLevel: Math.round(confidenceLevel * 10000) / 10000,
      lift: Math.round(lift * 100) / 100,
    };
  }

  // ── End A/B test and apply winner ────────────────────────
  async endAbTest(testId: string, autoPromoteWinner: boolean = false): Promise<{ ended: boolean; winner?: string }> {
    const result = await this.evaluateAbTest(testId);

    // Reset traffic percentages
    const models = await this.models.find({ where: { abTestGroupId: testId } });
    for (const model of models) {
      await this.models.update({ id: model.id }, {
        trafficPercentage: 100,
        abTestGroupId: null,
        isControl: false,
      });
    }

    // Auto-promote winner if configured
    if (autoPromoteWinner && result.winner) {
      const winner = models.find(m => m.version === result.winner);
      if (winner) {
        await this.promoteModel(winner.id, 'active');
      }
    }

    await this.kafka.emit('ai.abtest.ended', { testId, winner: result.winner, lift: result.lift });
    return { ended: true, winner: result.winner ?? undefined };
  }

  // ── Daily performance snapshot ───────────────────────────
  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async dailyPerformanceSnapshot(): Promise<void> {
    this.logger.log('Generating daily model performance snapshots...');

    const activeModels = await this.models.find({ where: { status: 'active' } });
    const today = new Date().toISOString().slice(0, 10);

    for (const model of activeModels) {
      try {
        const perf = await this.feedbackService.getModelPerformance(model.modelName);

        // Get outcome accuracy
        const outcomes = await this.feedbackService.getUnresolvedPredictions(undefined, 7);

        await this.snapshots.save({
          modelName: model.modelName,
          modelVersion: model.version,
          snapshotDate: today,
          totalPredictions: model.totalCalls,
          totalFeedback: perf.totalFeedback,
          avgRating: perf.avgRating,
          avgConfidence: model.avgConfidence,
          accuracyRate: model.accuracyRate,
          totalCost: model.totalCost,
          avgCostPerCall: model.avgCostPerCall,
          abTestGroupId: model.abTestGroupId,
        });

        // Update model metrics
        await this.models.update({ id: model.id }, {
          avgRating: perf.avgRating,
          totalFeedbackCount: perf.totalFeedback,
          positiveFeedbackCount: Math.round(perf.positiveRate * perf.totalFeedback),
        });
      } catch (err) {
        this.logger.warn(`Snapshot failed for ${model.modelName} v${model.version}: ${err}`);
      }
    }
  }

  // ── Get model version history ────────────────────────────
  async getVersionHistory(modelName: string): Promise<ModelRegistry[]> {
    return this.models.find({
      where: { modelName },
      order: { createdAt: 'DESC' },
      take: 20,
    });
  }

  // ── Get model performance over time ──────────────────────
  async getPerformanceHistory(modelName: string, version?: string): Promise<ModelPerformanceSnapshot[]> {
    const where: any = { modelName };
    if (version) where.modelVersion = version;
    return this.snapshots.find({ where, order: { snapshotDate: 'DESC' }, take: 90 });
  }

  // ── List all registered models ───────────────────────────
  async listModels(status?: string): Promise<ModelRegistry[]> {
    const where = status ? { status } : {};
    return this.models.find({ where, order: { modelName: 'ASC', version: 'DESC' } });
  }
}
