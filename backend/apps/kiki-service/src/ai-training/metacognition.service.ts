// ============================================================
// NextRoof — AI Metacognition Engine
// Self-evaluation, confidence calibration, uncertainty
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AzureOpenAIClient, ChatMessage } from '../common/ai/azure-openai.client';
import { MetacognitionEvaluation } from './ai-training.entities';

export interface SelfEvaluation {
  predictionId: string;
  selfConfidence: number;
  calibratedConfidence: number;
  uncertaintyEstimate: number;
  uncertaintyReason: string;
  consistencyScore: number;
  selfCritique: string;
  knownLimitations: string;
  shouldRefuse: boolean;
  refusalReason: string;
}

@Injectable()
export class MetacognitionService {
  private readonly logger = new Logger(MetacognitionService.name);
  // Calibration buckets: predicted confidence ranges and their actual accuracy
  private readonly CALIBRATION_BUCKETS = ['0-10', '10-20', '20-30', '30-40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100'];

  constructor(
    @InjectRepository(MetacognitionEvaluation) private evaluations: Repository<MetacognitionEvaluation>,
    @InjectRedis() private redis: Redis,
    private openai: AzureOpenAIClient,
  ) {}

  // ── Self-evaluate a prediction ───────────────────────────
  async selfEvaluate(params: {
    predictionId: string;
    predictionType: string;
    input: Record<string, any>;
    output: Record<string, any>;
    modelConfidence: number;
    modelVersion: string;
  }): Promise<SelfEvaluation> {
    // 1. Ask the model to critique its own output
    const critique = await this.askForSelfCritique(params.predictionType, params.input, params.output);

    // 2. Check consistency (run 3 times with temperature=0)
    const consistency = await this.checkConsistency(params.predictionType, params.input);

    // 3. Estimate uncertainty
    const uncertainty = await this.estimateUncertainty(params.predictionType, params.input, params.output, params.modelConfidence);

    // 4. Determine if should refuse
    const refusal = await this.evaluateRefusal(params.predictionType, params.output, params.modelConfidence);

    // 5. Calibrate confidence using historical calibration data
    const calibrated = await this.calibrateConfidence(params.modelConfidence, params.predictionType);

    const evaluation: SelfEvaluation = {
      predictionId: params.predictionId,
      selfConfidence: params.modelConfidence,
      calibratedConfidence: calibrated,
      uncertaintyEstimate: uncertainty.score,
      uncertaintyReason: uncertainty.reason,
      consistencyScore: consistency.score,
      selfCritique: critique.critique,
      knownLimitations: critique.limitations,
      shouldRefuse: refusal.shouldRefuse,
      refusalReason: refusal.reason,
    };

    // Persist evaluation
    await this.evaluations.save({
      predictionId: params.predictionId,
      evaluationType: 'self_critique',
      selfConfidence: params.modelConfidence,
      calibratedConfidence: calibrated,
      uncertaintyEstimate: uncertainty.score,
      uncertaintyReason: uncertainty.reason,
      consistencyRuns: consistency.runs,
      consistencyScore: consistency.score,
      selfCritique: critique.critique,
      knownLimitations: critique.limitations,
      shouldRefuse: refusal.shouldRefuse,
      refusalReason: refusal.reason,
    });

    return evaluation;
  }

  // ── Ask model to critique its own output ─────────────────
  private async askForSelfCritique(
    predictionType: string,
    input: Record<string, any>,
    output: Record<string, any>,
  ): Promise<{ critique: string; limitations: string }> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are a self-evaluation assistant for a property management AI. Analyze the following prediction and provide:
1. A brief critique of potential weaknesses or assumptions in the output
2. Known limitations of this type of prediction

Return JSON: { "critique": "brief critique text", "limitations": "known limitations text" }`,
      },
      {
        role: 'user',
        content: `Prediction type: ${predictionType}\n\nInput:\n${JSON.stringify(input, null, 2)}\n\nAI Output:\n${JSON.stringify(output, null, 2)}`,
      },
    ];

    const result = await this.openai.generateJson<{ critique: string; limitations: string }>(messages, {
      temperature: 0.3,
      maxTokens: 512,
    });

    return result ?? { critique: 'Self-critique unavailable', limitations: 'Unknown' };
  }

  // ── Check consistency across multiple runs ───────────────
  private async checkConsistency(
    predictionType: string,
    input: Record<string, any>,
    runs: number = 3,
  ): Promise<{ score: number; runs: number; variance: number }> {
    const outputs: string[] = [];

    for (let i = 0; i < runs; i++) {
      const messages: ChatMessage[] = [
        {
          role: 'system',
          content: `You are a property management AI. Respond concisely with a JSON result for this ${predictionType} prediction.`,
        },
        {
          role: 'user',
          content: JSON.stringify(input),
        },
      ];

      const result = await this.openai.chatCompletion(messages, {
        temperature: 0,
        maxTokens: 1024,
      });
      outputs.push(result.content);
    }

    // Simple consistency: compare outputs
    if (outputs.length < 2) return { score: 1, runs, variance: 0 };

    // Normalize and compare
    const normalized = outputs.map(o => o.toLowerCase().trim().replace(/\s+/g, ' '));
    const uniqueOutputs = new Set(normalized);
    const consistencyScore = 1 - ((uniqueOutputs.size - 1) / (outputs.length - 1 || 1));

    // Calculate variance in numeric values if extractable
    const numbers = outputs.map(o => {
      const match = o.match(/-?\d+\.?\d*/);
      return match ? parseFloat(match[0]) : null;
    }).filter(n => n !== null) as number[];

    let variance = 0;
    if (numbers.length >= 2) {
      const mean = numbers.reduce((s, n) => s + n, 0) / numbers.length;
      variance = numbers.reduce((s, n) => s + Math.pow(n - mean, 2), 0) / numbers.length;
    }

    return { score: Math.round(consistencyScore * 10000) / 10000, runs, variance };
  }

  // ── Estimate uncertainty ─────────────────────────────────
  private async estimateUncertainty(
    predictionType: string,
    input: Record<string, any>,
    output: Record<string, any>,
    modelConfidence: number,
  ): Promise<{ score: number; reason: string }> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are an uncertainty estimation assistant for a property management AI. Analyze the prediction and estimate the uncertainty.

Consider: data completeness, model confidence, edge cases, data staleness, and conflicting signals.

Return JSON: { "score": number (0-1, higher = more uncertain), "reason": "brief explanation" }`,
      },
      {
        role: 'user',
        content: `Prediction type: ${predictionType}\nModel confidence: ${modelConfidence}\n\nInput:\n${JSON.stringify(input, null, 2)}\n\nOutput:\n${JSON.stringify(output, null, 2)}`,
      },
    ];

    const result = await this.openai.generateJson<{ score: number; reason: string }>(messages, {
      temperature: 0.2,
      maxTokens: 256,
    });

    return result ?? { score: 0.5, reason: 'Uncertainty estimation unavailable' };
  }

  // ── Evaluate if model should refuse ──────────────────────
  private async evaluateRefusal(
    predictionType: string,
    output: Record<string, any>,
    confidence: number,
  ): Promise<{ shouldRefuse: boolean; reason: string }> {
    // Low confidence = potential refusal
    if (confidence < 0.2) {
      return { shouldRefuse: true, reason: `Confidence too low (${confidence}) for reliable ${predictionType} prediction` };
    }

    // Ask the model if it should refuse
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are a safety evaluator for a property management AI. Determine if this prediction should be refused or flagged for human review.

Refuse if: output contains potentially harmful advice, legal misinformation, discriminatory content, or is clearly wrong based on the input.

Return JSON: { "shouldRefuse": boolean, "reason": "brief explanation" }`,
      },
      {
        role: 'user',
        content: `Prediction type: ${predictionType}\nConfidence: ${confidence}\n\nOutput:\n${JSON.stringify(output, null, 2)}`,
      },
    ];

    const result = await this.openai.generateJson<{ shouldRefuse: boolean; reason: string }>(messages, {
      temperature: 0.1,
      maxTokens: 256,
    });

    return result ?? { shouldRefuse: false, reason: '' };
  }

  // ── Calibrate confidence using historical data ───────────
  private async calibrateConfidence(rawConfidence: number, predictionType: string): Promise<number> {
    // Get calibration data from Redis
    const bucket = this.getConfidenceBucket(rawConfidence);
    const key = `ai:calibration:${predictionType}:${bucket}`;
    const data = await this.redis.hgetall(key);

    if (!data || !data.total || parseInt(data.total) < 10) {
      // Not enough data for calibration — return raw confidence
      return rawConfidence;
    }

    const correct = parseInt(data.correct || '0');
    const total = parseInt(data.total);
    const calibrated = correct / total;

    return Math.round(calibrated * 10000) / 10000;
  }

  // ── Record calibration outcome ───────────────────────────
  async recordCalibrationOutcome(
    predictionType: string,
    predictedConfidence: number,
    wasCorrect: boolean,
  ): Promise<void> {
    const bucket = this.getConfidenceBucket(predictedConfidence);
    const key = `ai:calibration:${predictionType}:${bucket}`;

    await this.redis.hincrby(key, 'total', 1);
    if (wasCorrect) await this.redis.hincrby(key, 'correct', 1);
    await this.redis.expire(key, 86400 * 365);

    // Also record in DB
    await this.evaluations.save({
      predictionId: `calibration-${Date.now()}`,
      evaluationType: 'calibration',
      selfConfidence: predictedConfidence,
      calibratedConfidence: await this.calibrateConfidence(predictedConfidence, predictionType),
      wasCorrect,
      calibrationBucket: bucket,
    });
  }

  // ── Get calibration statistics ───────────────────────────
  async getCalibrationStats(predictionType?: string): Promise<{
    buckets: { range: string; predicted: number; actual: number; count: number }[];
    brierScore: number;
    calibrationError: number;
  }> {
    const buckets: { range: string; predicted: number; actual: number; count: number }[] = [];
    let totalCorrect = 0;
    let totalPredictions = 0;
    let brierSum = 0;

    for (const bucket of this.CALIBRATION_BUCKETS) {
      const prefix = predictionType ? `ai:calibration:${predictionType}:` : 'ai:calibration:';
      const data = await this.redis.hgetall(`${prefix}${bucket}`);
      const count = parseInt(data?.total || '0');
      const correct = parseInt(data?.correct || '0');

      const predicted = (parseInt(bucket.split('-')[0]) + parseInt(bucket.split('-')[1])) / 200;
      const actual = count > 0 ? correct / count : 0;

      buckets.push({ range: bucket, predicted, actual, count });
      totalCorrect += correct;
      totalPredictions += count;
      brierSum += count > 0 ? Math.pow(predicted - actual, 2) * count : 0;
    }

    const brierScore = totalPredictions > 0 ? brierSum / totalPredictions : 0;

    // Calibration error (ECE)
    let calibrationError = 0;
    for (const b of buckets) {
      if (b.count > 0) {
        calibrationError += (b.count / totalPredictions) * Math.abs(b.predicted - b.actual);
      }
    }

    return {
      buckets,
      brierScore: Math.round(brierScore * 10000) / 10000,
      calibrationError: Math.round(calibrationError * 10000) / 10000,
    };
  }

  // ── Get recent evaluations ───────────────────────────────
  async getRecentEvaluations(params: {
    predictionType?: string;
    limit?: number;
  }): Promise<MetacognitionEvaluation[]> {
    const qb = this.evaluations.createQueryBuilder('e');
    if (params.predictionType) qb.andWhere('e.predictionType = :pt', { pt: params.predictionType });
    return qb.orderBy('e.createdAt', 'DESC').take(params.limit ?? 50).getMany();
  }

  // ── Get confidence distribution ──────────────────────────
  async getConfidenceDistribution(): Promise<{
    avgSelfConfidence: number;
    avgCalibratedConfidence: number;
    avgUncertainty: number;
    avgConsistency: number;
    refusalRate: number;
    totalEvaluations: number;
  }> {
    const evals = await this.evaluations.find({ order: { createdAt: 'DESC' }, take: 1000 });
    if (evals.length === 0) {
      return { avgSelfConfidence: 0, avgCalibratedConfidence: 0, avgUncertainty: 0, avgConsistency: 0, refusalRate: 0, totalEvaluations: 0 };
    }

    const avg = (arr: number[]) => arr.reduce((s, n) => s + n, 0) / arr.length;

    return {
      avgSelfConfidence: Math.round(avg(evals.map(e => Number(e.selfConfidence))) * 10000) / 10000,
      avgCalibratedConfidence: Math.round(avg(evals.filter(e => e.calibratedConfidence != null).map(e => Number(e.calibratedConfidence!))) * 10000) / 10000,
      avgUncertainty: Math.round(avg(evals.filter(e => e.uncertaintyEstimate != null).map(e => Number(e.uncertaintyEstimate!))) * 10000) / 10000,
      avgConsistency: Math.round(avg(evals.filter(e => e.consistencyScore != null).map(e => Number(e.consistencyScore!))) * 10000) / 10000,
      refusalRate: evals.filter(e => e.shouldRefuse).length / evals.length,
      totalEvaluations: evals.length,
    };
  }

  // ── Helper ───────────────────────────────────────────────
  private getConfidenceBucket(confidence: number): string {
    const pct = Math.round(confidence * 100);
    for (const bucket of this.CALIBRATION_BUCKETS) {
      const [min, max] = bucket.split('-').map(Number);
      if (pct >= min && pct < max) return bucket;
    }
    return '90-100';
  }
}
