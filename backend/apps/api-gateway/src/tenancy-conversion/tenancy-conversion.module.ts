import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { KafkaModule } from '../kafka/kafka.module';

import { TenancyConversionService } from './tenancy-conversion.service';

import { TenancyConversionController } from './tenancy-conversion.controller';

import {  ConversionBatch,  ConversionRecord,  ConversionTemplate,} from './tenancy-conversion.entity';

import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage, Tenancy, TenancyTenant, Property, User } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([      ConversionBatch,      ConversionRecord,      ConversionTemplate,      Tenancy,      TenancyTenant,      Property,      User,]),    KafkaModule,    ScheduleModule,  ],  controllers: [TenancyConversionController],  providers: [TenancyConversionService, AzureOpenAIClient],  exports: [TenancyConversionService],})
export class TenancyConversionModule {}