import { Module, forwardRef } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { PropertiesService } from './properties.service';

import { PropertiesController } from './properties.controller';

import { PropertyCompareController } from './properties-compare.controller';

import { NeighborhoodService } from './neighborhood.service';

import { KafkaModule } from '../kafka/kafka.module';

import { Property, Media, SavedProperty, SavedSearch, PropertyView } from '../common/entities/entities';

import { ComplianceModule } from '../compliance/compliance.module';

import { PropertyMarketingModule } from '../property-marketing/property-marketing.module';

import { StorageModule } from '../common/storage/storage.module';

import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Property, Media, SavedProperty, SavedSearch, PropertyView, TokenUsage]),
    AiModule,
    KafkaModule,
    StorageModule,
    forwardRef(() => ComplianceModule),
    forwardRef(() => PropertyMarketingModule),
  ],
  controllers: [PropertiesController, PropertyCompareController],
  providers: [PropertiesService, AzureOpenAIClient, NeighborhoodService],
  exports: [PropertiesService, NeighborhoodService],
})
export class PropertiesModule {}