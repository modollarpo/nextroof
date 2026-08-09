import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { AiComplianceController } from './ai-compliance.controller';

import { AiComplianceService } from './ai-compliance.service';

import { KafkaModule } from '../kafka/kafka.module';

import { AiComplianceCheck, AiComplianceCertificate, AiRenewalSchedule } from './ai-compliance.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage, Property } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([AiComplianceCheck, AiComplianceCertificate, AiRenewalSchedule, Property]),    KafkaModule,    ScheduleModule,  ],  controllers: [AiComplianceController],  providers: [AiComplianceService],  exports: [AiComplianceService],})
export class AiComplianceModule {}