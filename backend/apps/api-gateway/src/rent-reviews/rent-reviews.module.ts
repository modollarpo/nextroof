import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { RentReviewsService } from './rent-reviews.service';

import { RentReviewsController } from './rent-reviews.controller';

import { KafkaModule } from '../kafka/kafka.module';

import { RentReview, RentReviewComparable, RentReviewHistory, RentReviewNotice } from './rent-review.entity';

import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage, Tenancy } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([RentReview, RentReviewComparable, RentReviewHistory, RentReviewNotice, Tenancy,]),    KafkaModule,  ],  controllers: [RentReviewsController],  providers: [RentReviewsService, AzureOpenAIClient],  exports: [RentReviewsService],})
export class RentReviewsModule {}