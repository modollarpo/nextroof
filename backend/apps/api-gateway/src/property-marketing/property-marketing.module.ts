import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { IntegrationsModule } from '../integrations/integrations.module';

import { PropertyMarketingService } from './property-marketing.service';

import { PropertyMarketingController } from './property-marketing.controller';

import {  MarketingCampaign,  MarketingChannel,  PropertyListing,  SocialPost,  EmailCampaign,} from './property-marketing.entity';

import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([      MarketingCampaign,      MarketingChannel,      PropertyListing,      SocialPost,      EmailCampaign,]),    KafkaModule,    IntegrationsModule,    ScheduleModule,  ],  controllers: [PropertyMarketingController],  providers: [PropertyMarketingService, AzureOpenAIClient],  exports: [PropertyMarketingService],})
export class PropertyMarketingModule {}