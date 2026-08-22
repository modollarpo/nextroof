import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { RootInsuranceController } from './root-insurance.controller';
import { RootInsuranceWebhookController } from './root-insurance-webhook.controller';
import { RootPolicyholderService } from './services/root-policyholder.service';
import { RootQuoteService } from './services/root-quote.service';
import { RootPolicyService } from './services/root-policy.service';
import { RootClaimService } from './services/root-claim.service';
import { RootPlatformClient } from './client/root-platform.client';
import { RootInsuranceConfig } from './config/root-insurance.config';
import {
  RootPolicyholder,
  RootQuote,
  RootPolicy,
  RootClaim,
  RootWebhookEvent,
} from './root-insurance.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RootPolicyholder,
      RootQuote,
      RootPolicy,
      RootClaim,
      RootWebhookEvent,
    ]),
    ScheduleModule.forRoot(),
  ],
  controllers: [RootInsuranceController, RootInsuranceWebhookController],
  providers: [
    RootInsuranceConfig,
    RootPlatformClient,
    RootPolicyholderService,
    RootQuoteService,
    RootPolicyService,
    RootClaimService,
  ],
  exports: [
    RootInsuranceConfig,
    RootPlatformClient,
    RootPolicyholderService,
    RootQuoteService,
    RootPolicyService,
    RootClaimService,
  ],
})
export class RootInsuranceModule {}
