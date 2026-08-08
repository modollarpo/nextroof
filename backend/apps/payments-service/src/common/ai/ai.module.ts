import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AzureOpenAIClient } from './azure-openai.client';
import { TokenUsage } from '../entities/entities';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([TokenUsage])],
  providers: [AzureOpenAIClient],
  exports: [AzureOpenAIClient],
})
export class AiModule {}
