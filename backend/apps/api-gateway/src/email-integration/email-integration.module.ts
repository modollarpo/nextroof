import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { EmailIntegrationService } from './email-integration.service';

import { EmailIntegrationController } from './email-integration.controller';

import { EmailConnection, EmailMessage, EmailTemplate, EmailThread } from './email-integration.entity';

import { KafkaModule } from '../kafka/kafka.module';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([EmailConnection, EmailMessage, EmailTemplate, EmailThread,]),    KafkaModule,  ],  controllers: [EmailIntegrationController],  providers: [EmailIntegrationService],  exports: [EmailIntegrationService],})
export class EmailIntegrationModule {}