// ============================================================// NextRoof — AI Training Module// NestJS module wiring all AI training services// ============================================================
import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { AiFeedback, PredictionOutcome, ModelRegistry, PromptVariant, TrainingDataset, TrainingExample, MetacognitionEvaluation, ModelPerformanceSnapshot } from './ai-training.entities';

import { AiFeedbackService } from './ai-feedback.service';

import { ModelRegistryService } from './model-registry.service';

import { PromptOptimizerService } from './prompt-optimizer.service';

import { TrainingPipelineService } from './training-pipeline.service';

import { MetacognitionService } from './metacognition.service';

import { AiTrainingController } from './ai-training.controller';

import { KafkaModule } from '../kafka/kafka.module';

import { AiModule } from '../common/ai/ai.module';

import { StorageModule } from '../common/storage/storage.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),    TypeOrmModule.forFeature([      AiFeedback, PredictionOutcome, ModelRegistry, PromptVariant,      TrainingDataset, TrainingExample, MetacognitionEvaluation,      ModelPerformanceSnapshot,]),    KafkaModule,    AiModule,    StorageModule,  ],  providers: [    AiFeedbackService,    ModelRegistryService,    PromptOptimizerService,    TrainingPipelineService,    MetacognitionService,  ],  controllers: [AiTrainingController],  exports: [    AiFeedbackService,    ModelRegistryService,    PromptOptimizerService,    TrainingPipelineService,    MetacognitionService,  ],})
export class AiTrainingModule {}