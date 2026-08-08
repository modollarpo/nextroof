import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { CommissionTrackingController } from './commission-tracking.controller';

import { CommissionAliasController } from './commission-alias.controller';

import { CommissionTrackingService } from './commission-tracking.service';

import { KafkaModule } from '../kafka/kafka.module';

import { CommissionStructure, CommissionRecord, CommissionPayout, CommissionSplit } from './commission-tracking.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([CommissionStructure, CommissionRecord, CommissionPayout, CommissionSplit,]),    KafkaModule,    ScheduleModule,  ],  controllers: [CommissionTrackingController, CommissionAliasController],  providers: [CommissionTrackingService],  exports: [CommissionTrackingService],})
export class CommissionTrackingModule {}