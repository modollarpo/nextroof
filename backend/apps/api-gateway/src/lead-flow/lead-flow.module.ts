import { Module, forwardRef } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { AiModule } from '../common/ai/ai.module';

import { CrmModule } from '../crm/crm.module';

import { NotificationsModule } from '../notifications/notifications.module';

import { Lead } from '../common/entities/entities';

import {  LeadFlowRule, LeadFlowExecution, LeadFlowAssignment,  LeadFlowAutoResponse, LeadFlowSlaConfig,} from './lead-flow.entity';

import { LeadFlowService } from './lead-flow.service';

import { LeadFlowController } from './lead-flow.controller';

import { LeadFlowAliasController } from './lead-flow-alias.controller';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),    TypeOrmModule.forFeature([      LeadFlowRule, LeadFlowExecution, LeadFlowAssignment,      LeadFlowAutoResponse, LeadFlowSlaConfig, Lead,]),    ScheduleModule,    KafkaModule,    AiModule,    forwardRef(() => CrmModule),    forwardRef(() => NotificationsModule),  ],  controllers: [LeadFlowController, LeadFlowAliasController],  providers: [LeadFlowService],  exports: [LeadFlowService],})
export class LeadFlowModule {}