import { Module, forwardRef } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { AiModule } from '../common/ai/ai.module';

import { CrmModule } from '../crm/crm.module';

import { Property } from '../common/entities/entities';

import {  ProspectingList, ProspectingTarget, ProspectingOutreach,} from './lead-prospecting.entity';

import { LeadProspectingService } from './lead-prospecting.service';

import { LeadProspectingController } from './lead-prospecting.controller';

import { LeadProspectingAliasController } from './lead-prospecting-alias.controller';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),    TypeOrmModule.forFeature([      ProspectingList, ProspectingTarget, ProspectingOutreach, Property,]),    ScheduleModule,    KafkaModule,    AiModule,    forwardRef(() => CrmModule),  ],  controllers: [LeadProspectingController, LeadProspectingAliasController],  providers: [LeadProspectingService],  exports: [LeadProspectingService],})
export class LeadProspectingModule {}