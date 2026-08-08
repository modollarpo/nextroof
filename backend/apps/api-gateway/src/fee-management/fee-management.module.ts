import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { FeeManagementController } from './fee-management.controller';

import { FeeAliasController } from './fee-alias.controller';

import { FeeManagementService } from './fee-management.service';

import { KafkaModule } from '../kafka/kafka.module';

import { FeeStructure, FeeAgreement, FeeInvoice, FeeDiscount } from './fee-management.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([FeeStructure, FeeAgreement, FeeInvoice, FeeDiscount,]),    KafkaModule,    ScheduleModule,  ],  controllers: [FeeManagementController, FeeAliasController],  providers: [FeeManagementService],  exports: [FeeManagementService],})
export class FeeManagementModule {}