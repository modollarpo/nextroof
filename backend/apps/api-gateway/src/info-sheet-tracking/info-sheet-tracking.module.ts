import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { InfoSheetTrackingService } from './info-sheet-tracking.service';

import { InfoSheetTrackingController } from './info-sheet-tracking.controller';

import {  InfoSheetType,  InfoSheetRecord,  InfoSheetTemplate,  InfoSheetAudit,} from './info-sheet.entity';

import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([      InfoSheetType,      InfoSheetRecord,      InfoSheetTemplate,      InfoSheetAudit,]),    KafkaModule,    ScheduleModule,  ],  controllers: [InfoSheetTrackingController],  providers: [InfoSheetTrackingService, AzureOpenAIClient],  exports: [InfoSheetTrackingService],})
export class InfoSheetTrackingModule {}