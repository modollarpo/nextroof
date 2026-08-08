import { Module } from '@nestjs/common';
import { AIContentController } from './ai-content.controller';
import { AIContentService } from './ai-content.service';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  controllers: [AIContentController],
  providers: [AIContentService],
  exports: [AIContentService],
})
export class AIContentModule {}