import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { BillingService } from './billing.service';

import { BillingController } from './billing.controller';

import { SubscriptionService } from './subscription.service';

import { SubscriptionController } from './subscription.controller';

import { Subscription, Invoice, DunningAttempt, PlanChange, TaxInvoice } from './subscription.entities';

import { KafkaModule } from '../kafka/kafka.module';

import { PaymentsModule } from '../payments/payments.module';

import { AuditService } from '../common/services/audit.service';

import { StripeProvider } from '../payments/providers/stripe.provider';

import { ObUsageModule } from '../ob-usage/ob-usage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Subscription, Invoice, DunningAttempt, PlanChange, TaxInvoice]),
    KafkaModule,
    PaymentsModule,
    ObUsageModule,
  ],
  controllers: [BillingController, SubscriptionController],
  providers: [BillingService, SubscriptionService, AuditService, StripeProvider],
  exports: [BillingService, SubscriptionService],
})
export class BillingModule {}