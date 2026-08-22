import { Injectable, ExecutionContext, HttpException, HttpStatus, CanActivate, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

export const AI_USAGE_KEY = 'ai_usage_config';

export interface AiUsageConfig {
  /** Max requests per minute per user (default: 10) */
  rateLimitPerMinute?: number;
  /** Max daily spend in USD per user (default: 5.00) */
  dailySpendCap?: number;
  /** Max monthly spend in USD per user (default: 50.00) */
  monthlySpendCap?: number;
  /** Cost per 1K tokens for the deployment used (default: gpt-4o pricing) */
  costPer1kInput?: number;
  costPer1kOutput?: number;
}

const DEFAULT_CONFIG: Required<AiUsageConfig> = {
  rateLimitPerMinute: 10,
  dailySpendCap: 5.00,
  monthlySpendCap: 50.00,
  costPer1kInput: 0.0025,
  costPer1kOutput: 0.01,
};

@Injectable()
export class AiUsageGuard implements CanActivate {
  private readonly logger = new Logger(AiUsageGuard.name);

  constructor(
    private reflector: Reflector,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const config = this.reflector.getAllAndOverride<AiUsageConfig>(AI_USAGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Only activate when @AiUsage() decorator is present
    if (!config) return true;

    const merged = { ...DEFAULT_CONFIG, ...config };
    const request = context.switchToHttp().getRequest();
    const userId = request.user?.sub;
    if (!userId) return true;

    const now = Date.now();
    const minuteKey = `ai:rate:${userId}:${Math.floor(now / 60000)}`;
    const dayKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 10)}`;
    const monthKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 7)}`;

    const [rateCount, dailySpend, monthlySpend] = await Promise.all([
      this.redis.get(minuteKey),
      this.redis.get(dayKey),
      this.redis.get(monthKey),
    ]);

    // Rate limit check
    if (Number(rateCount) >= merged.rateLimitPerMinute) {
      this.logger.warn(`AI rate limit exceeded for user ${userId}: ${rateCount}/${merged.rateLimitPerMinute}/min`);
      throw new HttpException(
        { message: 'AI rate limit exceeded. Please wait before making more AI requests.', retryAfterSeconds: 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Daily spend cap
    if (Number(dailySpend) >= merged.dailySpendCap) {
      this.logger.warn(`AI daily spend cap reached for user ${userId}: $${dailySpend}/$${merged.dailySpendCap}`);
      throw new HttpException(
        { message: `Daily AI usage limit reached ($${merged.dailySpendCap}). Resets at midnight UTC.`, upgrade: true },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    // Monthly spend cap
    if (Number(monthlySpend) >= merged.monthlySpendCap) {
      this.logger.warn(`AI monthly spend cap reached for user ${userId}: $${monthlySpend}/$${merged.monthlySpendCap}`);
      throw new HttpException(
        { message: `Monthly AI usage limit reached ($${merged.monthlySpendCap}). Contact support for higher limits.`, upgrade: true },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    // Increment rate counter (TTL 120s for safety)
    await this.redis.multi().incr(minuteKey).expire(minuteKey, 120).exec();

    return true;
  }

  /**
   * Track AI cost after a completion call. Call this from the service layer.
   */
  async trackCost(userId: string, tokensUsed: number, deployment: string): Promise<void> {
    const isMini = deployment.includes('mini');
    const costPer1k = isMini ? 0.00015 : 0.0025;
    const costUsd = (tokensUsed / 1000) * costPer1k;

    const dayKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 10)}`;
    const monthKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 7)}`;

    const dayTtl = 86400 * 2;   // 2 days
    const monthTtl = 86400 * 62; // ~2 months

    await this.redis.multi()
      .incrbyfloat(dayKey, costUsd)
      .expire(dayKey, dayTtl)
      .incrbyfloat(monthKey, costUsd)
      .expire(monthKey, monthTtl)
      .exec();
  }

  /**
   * Get current usage stats for a user.
   */
  async getUsageStats(userId: string): Promise<{
    requestsThisMinute: number;
    dailySpend: number;
    monthlySpend: number;
    dailyCap: number;
    monthlyCap: number;
  }> {
    const now = Date.now();
    const minuteKey = `ai:rate:${userId}:${Math.floor(now / 60000)}`;
    const dayKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 10)}`;
    const monthKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 7)}`;

    const [rateCount, dailySpend, monthlySpend] = await Promise.all([
      this.redis.get(minuteKey),
      this.redis.get(dayKey),
      this.redis.get(monthKey),
    ]);

    return {
      requestsThisMinute: Number(rateCount) || 0,
      dailySpend: Number(dailySpend) || 0,
      monthlySpend: Number(monthlySpend) || 0,
      dailyCap: DEFAULT_CONFIG.dailySpendCap,
      monthlyCap: DEFAULT_CONFIG.monthlySpendCap,
    };
  }
}
