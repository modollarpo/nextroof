import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { RraComplianceService } from './rra-compliance.service';

import { RraComplianceController } from './rra-compliance.controller';

import {  RraPropertyCheck,  RraEvictionNotice,  RraTenantRight,  RraComplianceAudit,} from './rra-compliance.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([      RraPropertyCheck,      RraEvictionNotice,      RraTenantRight,      RraComplianceAudit,]),    KafkaModule,    ScheduleModule,  ],  controllers: [RraComplianceController],  providers: [RraComplianceService],  exports: [RraComplianceService],})
export class RraComplianceModule {}