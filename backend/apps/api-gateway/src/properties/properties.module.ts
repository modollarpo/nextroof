import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { PropertiesService } from './properties.service';
import { PropertiesController } from './properties.controller';
import { PropertyCompareController } from './properties-compare.controller';
import { NeighborhoodService } from './neighborhood.service';
import { KafkaModule } from '../kafka/kafka.module';
import { Property, Media, SavedProperty, SavedSearch, PropertyView } from '../common/entities/entities';
import { ComplianceModule } from '../compliance/compliance.module';
import { PropertyMarketingModule } from '../property-marketing/property-marketing.module';
import { StorageModule } from '../common/storage/storage.module';
import { BillingModule } from '../billing/billing.module';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';
import { PostcodeModule } from '../postcode/postcode.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RegionModule } from '../region/region.module';
import { SavedSearchNotifierService } from './saved-search-notifier.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Property, Media, SavedProperty, SavedSearch, PropertyView, TokenUsage]),
    AiModule,
    KafkaModule,
    StorageModule,
    HttpModule.register({ timeout: 20000 }),
    PostcodeModule,
    forwardRef(() => ComplianceModule),
    forwardRef(() => PropertyMarketingModule),
    forwardRef(() => BillingModule),
    NotificationsModule,
    RegionModule,
  ],
  controllers: [PropertiesController, PropertyCompareController],
  providers: [PropertiesService, AzureOpenAIClient, NeighborhoodService, SavedSearchNotifierService],
  exports: [PropertiesService, NeighborhoodService],
})
export class PropertiesModule {}