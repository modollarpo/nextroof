import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { KikiService } from './kiki.service';

import { KikiController } from './kiki.controller';

import { KafkaModule } from '../kafka/kafka.module';

import { AiTrainingModule } from '../ai-training/ai-training.module';

import { KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice, Property, Lead, Tenancy, Transaction } from '../common/entities/entities';

import { ValuationSharedModule } from '@nextroof/valuation-shared';

@Module({
  imports: [    TypeOrmModule.forFeature([      KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice,      Property, Lead, Tenancy, Transaction,]),    KafkaModule,    AiTrainingModule, ValuationSharedModule ],  controllers: [KikiController],  providers: [KikiService],  exports: [KikiService],})
export class KikiModule {}