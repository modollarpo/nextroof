// ============================================================
// NextRoof — AI Prompt Optimizer Service
// A/B test prompts, select best variants, optimize quality
// ============================================================
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient, ChatMessage } from '../common/ai/azure-openai.client';
import { PromptVariant } from './ai-training.entities';
import { AiFeedbackService } from './ai-feedback.service';

@Injectable()
export class PromptOptimizerService {
  private readonly logger = new Logger(PromptOptimizerService.name);

  constructor(
    @InjectRepository(PromptVariant) private variants: Repository<PromptVariant>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private openai: AzureOpenAIClient,
    private feedbackService: AiFeedbackService,
  ) {}

  // ── Create a new prompt variant ──────────────────────────
  async createVariant(params: {
    promptName: string;
    variantName: string;
    systemPrompt: string;
    userPromptTemplate: string;
    variables?: Record<string, any>;
    trafficPercentage?: number;
    isControl?: boolean;
  }): Promise<{ id: string }> {
    // Deactivate any existing variants with same name if creating control
    if (params.isControl) {
      await this.variants.update(
        { promptName: params.promptName, isControl: true },
        { status: 'archived', isControl: false },
      );
    }

    const variant = await this.variants.save({
      promptName: params.promptName,
      variantName: params.variantName,
      status: 'active',
      systemPrompt: params.systemPrompt,
      userPromptTemplate: params.userPromptTemplate,
      variables: params.variables ?? {},
      trafficPercentage: params.trafficPercentage ?? 50,
      isControl: params.isControl ?? false,
    });

    return { id: variant.id };
  }

  // ── Get prompt variant for request ───────────────────────
  async getVariantForRequest(promptName: string): Promise<PromptVariant> {
    const cached = await this.redis.get(`ai:prompt_variant:${promptName}`);
    if (cached) return JSON.parse(cached);

    const activeVariants = await this.variants.find({
      where: { promptName, status: 'active' },
    });

    if (activeVariants.length === 0) {
      throw new NotFoundException(`No active prompt variant for '${promptName}'`);
    }

    // Single variant — return it
    if (activeVariants.length === 1) {
      await this.redis.setex(`ai:prompt_variant:${promptName}`, 300, JSON.stringify(activeVariants[0]));
      return activeVariants[0];
    }

    // A/B test: route by traffic percentage
    const roll = Math.random() * 100;
    let cumulative = 0;
    for (const variant of activeVariants) {
      cumulative += variant.trafficPercentage;
      if (roll <= cumulative) {
        await this.redis.setex(`ai:prompt_variant:${promptName}`, 300, JSON.stringify(variant));
        return variant;
      }
    }

    return activeVariants[0];
  }

  // ── Use a prompt variant to generate content ─────────────
  async generateWithVariant(
    promptName: string,
    variables: Record<string, string>,
    options?: { temperature?: number; maxTokens?: number },
  ): Promise<{
    content: string;
    variantId: string;
    variantName: string;
    tokensUsed: number;
  }> {
    const variant = await this.getVariantForRequest(promptName);

    let userContent = variant.userPromptTemplate;
    for (const [key, value] of Object.entries(variables)) {
      userContent = userContent.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    }

    const result = await this.openai.chatCompletion([
      { role: 'system', content: variant.systemPrompt },
      { role: 'user', content: userContent },
    ], {
      temperature: options?.temperature ?? 0.7,
      maxTokens: options?.maxTokens ?? 2048,
    });

    // Update sample count
    await this.variants.increment({ id: variant.id }, 'sampleCount', 1);

    return {
      content: result.content,
      variantId: variant.id,
      variantName: variant.variantName,
      tokensUsed: result.tokensUsed,
    };
  }

  // ── Record feedback on a variant ─────────────────────────
  async recordVariantFeedback(
    variantId: string,
    rating: number,
    tokensUsed?: number,
    latencyMs?: number,
  ): Promise<void> {
    const variant = await this.variants.findOne({ where: { id: variantId } });
    if (!variant) return;

    // Update running average
    const newCount = variant.sampleCount + 1;
    const currentTotal = (variant.avgRating ?? 0) * variant.sampleCount;
    const newAvg = (currentTotal + rating) / newCount;

    const updates: any = { avgRating: Math.round(newAvg * 10000) / 10000 };

    if (tokensUsed !== undefined) {
      const currentTokensTotal = (variant.avgTokensUsed ?? 0) * variant.sampleCount;
      updates.avgTokensUsed = Math.round(((currentTokensTotal + tokensUsed) / newCount) * 100) / 100;
    }

    if (latencyMs !== undefined) {
      const currentLatencyTotal = (variant.avgLatencyMs ?? 0) * variant.sampleCount;
      updates.avgLatencyMs = Math.round(((currentLatencyTotal + latencyMs) / newCount) * 100) / 100;
    }

    await this.variants.update({ id: variantId }, updates);
  }

  // ── Evaluate prompt variants ─────────────────────────────
  async evaluateVariants(promptName: string): Promise<{
    variants: {
      id: string;
      variantName: string;
      avgRating: number;
      sampleCount: number;
      avgTokensUsed: number;
      avgLatencyMs: number;
      trafficPercentage: number;
      isControl: boolean;
    }[];
    bestPerformer: string | null;
    shouldPromote: boolean;
  }> {
    const variants = await this.variants.find({
      where: { promptName },
      order: { sampleCount: 'DESC' },
    });

    const variantStats = variants.map(v => ({
      id: v.id,
      variantName: v.variantName,
      avgRating: v.avgRating ?? 0,
      sampleCount: v.sampleCount,
      avgTokensUsed: v.avgTokensUsed ?? 0,
      avgLatencyMs: v.avgLatencyMs ?? 0,
      trafficPercentage: v.trafficPercentage,
      isControl: v.isControl,
    }));

    // Find best performer (min 10 samples)
    const qualified = variantStats.filter(v => v.sampleCount >= 10);
    const bestPerformer = qualified.length > 0
      ? qualified.sort((a, b) => b.avgRating - a.avgRating)[0].variantName
      : null;

    // Check if best performer significantly outperforms control
    const control = variantStats.find(v => v.isControl);
    const best = qualified.sort((a, b) => b.avgRating - a.avgRating)[0];
    const shouldPromote = best && control && best.avgRating > control.avgRating + 0.3 && best.sampleCount >= 20;

    return { variants: variantStats, bestPerformer, shouldPromote };
  }

  // ── Auto-optimize: use LLM to suggest prompt improvements ──
  async suggestImprovements(promptName: string): Promise<{
    currentControl: { systemPrompt: string; userPromptTemplate: string };
    suggestions: { systemPrompt: string; userPromptTemplate: string; rationale: string }[];
  }> {
    const variants = await this.variants.find({
      where: { promptName, isControl: true },
      take: 1,
    });

    if (variants.length === 0) throw new NotFoundException(`No control variant for '${promptName}'`);
    const control = variants[0];

    // Get recent feedback
    const analytics = await this.feedbackService.getFeedbackAnalytics({ contentType: promptName });

    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `You are a prompt engineering expert. Analyze the current prompt and its performance metrics, then suggest 3 improved variants.

Performance metrics:
- Total feedback: ${analytics.totalFeedback}
- Average rating: ${analytics.avgRating}/5
- Sentiment breakdown: ${JSON.stringify(analytics.sentimentBreakdown)}
- Top issues: ${JSON.stringify(analytics.topIssues.slice(0, 5))}

Return JSON: { "suggestions": [{ "systemPrompt": "...", "userPromptTemplate": "...", "rationale": "..." }] }`,
      },
      {
        role: 'user',
        content: `Current system prompt:\n${control.systemPrompt}\n\nCurrent user prompt template:\n${control.userPromptTemplate}`,
      },
    ];

    const result = await this.openai.generateJson<{
      suggestions: { systemPrompt: string; userPromptTemplate: string; rationale: string }[];
    }>(messages, { temperature: 0.8 });

    return {
      currentControl: { systemPrompt: control.systemPrompt, userPromptTemplate: control.userPromptTemplate },
      suggestions: result?.suggestions ?? [],
    };
  }

  // ── Archive a variant ────────────────────────────────────
  async archiveVariant(variantId: string): Promise<void> {
    await this.variants.update({ id: variantId }, { status: 'archived', trafficPercentage: 0 });
  }

  // ── Get all variants for a prompt ────────────────────────
  async listVariants(promptName?: string): Promise<PromptVariant[]> {
    const where = promptName ? { promptName } : {};
    return this.variants.find({ where, order: { promptName: 'ASC', variantName: 'ASC' } });
  }

  // ── Daily variant cleanup ────────────────────────────────
  @Cron(CronExpression.EVERY_DAY_AT_5AM)
  async dailyVariantCleanup(): Promise<void> {
    this.logger.log('Cleaning up low-performing prompt variants...');

    // Archive variants with 0 samples after 7 days
    const stale = await this.variants
      .createQueryBuilder('v')
      .where('v.status = :status', { status: 'active' })
      .andWhere('v.sample_count = 0')
      .andWhere('v.created_at < NOW() - INTERVAL \'7 days\'')
      .getMany();

    for (const variant of stale) {
      await this.archiveVariant(variant.id);
      this.logger.log(`Archived stale variant: ${variant.promptName}/${variant.variantName}`);
    }
  }
}
