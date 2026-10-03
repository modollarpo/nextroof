import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AiUsageGuard } from './common/guards/ai-usage.guard';
import { EntitlementModule } from './billing/entitlement.module';
import { RedisModule } from '@nestjs-modules/ioredis';
import { InspectionsModule } from './inspections/inspections.module';
import { AuthModule } from './auth/auth.module';
import { CrmModule } from './crm/crm.module';
import { PropertiesModule } from './properties/properties.module';
import { PaymentsModule } from './payments/payments.module';
import { ContractsModule } from './contracts/contracts.module';
import { TenanciesModule } from './tenancies/tenancies.module';
import { KikiModule } from './kiki/kiki.module';
import { RegionModule } from './region/region.module';
import { ContractorsModule } from './contractors/contractors.module';
import { NotificationsModule } from './notifications/notifications.module';
import { MarketplaceModule } from './marketplace/marketplace.module';
import { AdminModule } from './admin/admin.module';
import { HealthModule } from './health/health.module';
import { KafkaModule } from './kafka/kafka.module';
import { ComplianceModule } from './compliance/compliance.module';
import { BlockchainModule } from './blockchain/blockchain.module';
import { ArrearsModule } from './arrears/arrears.module';
import { SearchModule } from './search/search.module';
import { VisionModule } from './vision/vision.module';
import { DiasporaModule } from './diaspora/diaspora.module';
import { IoTModule } from './iot/iot.module';
import { CommonModule } from './common/common.module';
import { StorageModule } from './common/storage/storage.module';
import { UploadsModule } from './common/storage/uploads.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { OpenBankingModule } from './open-banking/open-banking.module';
import { BillingModule } from './billing/billing.module';
import { MessagingModule } from './messaging/messaging.module';
import { DeveloperModule } from './developer/developer.module';
import { InvestorModule } from './investor/investor.module';
import { MortgageModule } from './mortgage/mortgage.module';
import { CommunicationsModule } from './communications/communications.module';
import { BoostedListingsModule } from './boosted-listings/boosted-listings.module';
import { RentReviewsModule } from './rent-reviews/rent-reviews.module';
import { RraComplianceModule } from './rra-compliance/rra-compliance.module';
import { AiModule } from './common/ai/ai.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { LeadProspectingModule } from './lead-prospecting/lead-prospecting.module';
import { LeadFlowModule } from './lead-flow/lead-flow.module';
import { CalendarSyncModule } from './calendar-sync/calendar-sync.module';
import { EmailIntegrationModule } from './email-integration/email-integration.module';
import { TaskManagementModule } from './task-management/task-management.module';
import { PropertyMarketingModule } from './property-marketing/property-marketing.module';
import { TenancyConversionModule } from './tenancy-conversion/tenancy-conversion.module';
import { InfoSheetTrackingModule } from './info-sheet-tracking/info-sheet-tracking.module';
import { ClientAccountingModule } from './client-accounting/client-accounting.module';
import { CommissionTrackingModule } from './commission-tracking/commission-tracking.module';
import { FeeManagementModule } from './fee-management/fee-management.module';
import { MtdComplianceModule } from './mtd-compliance/mtd-compliance.module';
import { AiComplianceModule } from './ai-compliance/ai-compliance.module';
import { PostcodeModule } from './postcode/postcode.module';
import { TradesModule } from './trades/trades.module';
import { AIContentModule } from './ai-content/ai-content.module';
import { ValuationModule } from './valuation/valuation.module';
import { BulkUploadModule } from './bulk-upload/bulk-upload.module';
import { ContractorMarketplaceModule } from './contractor-marketplace/contractor-marketplace.module';
import { VerificationModule } from './verification/verification.module';
import { SegmentsModule } from './integrations/segments/segments.module';
import { PlaywrightModule } from './integrations/playwright/playwright.module';
import { AiTrainingModule } from './ai-training/ai-training.module';
import { WidgetModule } from './widget/widget.module';
import { PropertyAlertModule } from './property-alerts/property-alert.module';
import { LeaseParserModule } from './lease-parser/lease-parser.module';
import { VirtualStagingModule } from './virtual-staging/virtual-staging.module';
import { KikiChatModule } from './kiki-chat/kiki-chat.module';
import { RentCollectionModule } from './rent-collection/rent-collection.module';
import { RightToRentModule } from './right-to-rent/right-to-rent.module';
import { CcodModule } from './ccod/ccod.module';
import { BuildingSafetyModule } from './building-safety/building-safety.module';
import { DepositProtectionModule } from './deposit-protection/deposit-protection.module';
import { CommercialPropertyModule } from './commercial-property/commercial-property.module';
import { ShortLetModule } from './short-let/short-let.module';
import { InsuranceMarketplaceModule } from './insurance-marketplace/insurance-marketplace.module';
import { ReferralProgramModule } from './referral-program/referral-program.module';
import { PublicApiModule } from './public-api/public-api.module';
import { DirectoryModule } from './directory/directory.module';
import { TenantExperienceModule } from './tenant-experience/tenant-experience.module';
import { WorkflowBuilderModule } from './workflow-builder/workflow-builder.module';
import { ActivityModule } from './activity/activity.module';
import { ContactModule } from './contact/contact.module';
import { NewsletterModule } from './newsletter/newsletter.module';
import { JobsModule } from './jobs/jobs.module';
import { ContentModule } from './content/content.module';
import { GuestyModule } from './integrations/portals/guesty.module';
import { MewsModule } from './integrations/portals/mews.module';
import { RootInsuranceModule } from './root-insurance/root-insurance.module';
import { HousePricesModule } from './house-prices/house-prices.module';
import { I18nModule } from './i18n/i18n.module';
import { ObUsageModule } from './ob-usage/ob-usage.module';
import { AiImagesModule } from './ai-images/ai-images.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env.local', '.env'] }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        url: cfg.getOrThrow('DATABASE_URL'),
        autoLoadEntities: true,
        entities: [
          __dirname + '/**/*.entities{.ts,.js}',
          __dirname + '/**/entities{.ts,.js}',
          __dirname + '/**/*.entity{.ts,.js}',
        ],
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
        synchronize: false,
        ssl: cfg.get('NODE_ENV') === 'production' ? { rejectUnauthorized: false } : false,
        extra: { max: 20, idleTimeoutMillis: 30000 },
        logging: cfg.get('NODE_ENV') === 'development' ? ['error', 'warn'] : ['error'],
      }),
    }),
    RedisModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'single',
        url: cfg.getOrThrow('REDIS_URL'),
      }),
    }),
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot({ wildcard: true, delimiter: '.', maxListeners: 30 }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ([{
        ttl: 60000,
        limit: cfg.get('NODE_ENV') === 'production' ? 100 : 1000,
      }]),
    }),
    InspectionsModule,
    AuthModule,
    CrmModule,
    PropertiesModule,
    PaymentsModule,
    ContractsModule,
    TenanciesModule,
    KikiModule,
    RegionModule,
    ContractorsModule,
    NotificationsModule,
    MarketplaceModule,
    AdminModule,
    HealthModule,
    KafkaModule,
    ComplianceModule,
    BlockchainModule,
    ArrearsModule,
    SearchModule,
    VisionModule,
    DiasporaModule,
    IoTModule,
    CommonModule,
    StorageModule,
    UploadsModule,
    AnalyticsModule,
    OpenBankingModule,
    BillingModule,
    EntitlementModule,
    MessagingModule,
    DeveloperModule,
    InvestorModule,
    MortgageModule,
    CommunicationsModule,
    BoostedListingsModule,
    RentReviewsModule,
    RraComplianceModule,
    AiModule,
    IntegrationsModule,
    LeadProspectingModule,
    LeadFlowModule,
    CalendarSyncModule,
    EmailIntegrationModule,
    TaskManagementModule,
    PropertyMarketingModule,
    TenancyConversionModule,
    InfoSheetTrackingModule,
    ClientAccountingModule,
    CommissionTrackingModule,
    FeeManagementModule,
    MtdComplianceModule,
    AiComplianceModule,
    PostcodeModule,
    TradesModule,
    AIContentModule,
    ValuationModule,
    BulkUploadModule,
    ContractorMarketplaceModule,
    VerificationModule,
    SegmentsModule,
    PlaywrightModule,
    AiTrainingModule,
    WidgetModule,
    PropertyAlertModule,
    LeaseParserModule,
    VirtualStagingModule,
    KikiChatModule,
    RentCollectionModule,
    RightToRentModule,
    CcodModule,
    BuildingSafetyModule,
    DepositProtectionModule,
    CommercialPropertyModule,
    ShortLetModule,
    InsuranceMarketplaceModule,
    ReferralProgramModule,
    PublicApiModule,
    DirectoryModule,
    TenantExperienceModule,
    WorkflowBuilderModule,
    ActivityModule,
    ContactModule,
    NewsletterModule,
    JobsModule,
    ContentModule,
    GuestyModule,
    MewsModule,
    RootInsuranceModule,
    HousePricesModule,
    I18nModule,
    ObUsageModule,
    AiImagesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AiUsageGuard },
  ],
})

export class AppModule {}