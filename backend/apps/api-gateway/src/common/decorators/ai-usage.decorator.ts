import { SetMetadata } from '@nestjs/common';
import { AI_USAGE_KEY, AiUsageConfig } from '../guards/ai-usage.guard';

export const AiUsage = (config?: AiUsageConfig) => SetMetadata(AI_USAGE_KEY, config ?? {});
