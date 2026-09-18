import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { PaymentsController } from './payments.controller';

import { PaymentsService } from './payments.service';

import { KafkaModule } from '../kafka/kafka.module';

import { RegionModule } from '../region/region.module';

import { KikiModule } from '../kiki/kiki.module';

import { PaystackProvider } from './providers/paystack.provider';

import { FlutterwaveProvider } from './providers/flutterwave.provider';

import { StripeProvider } from './providers/stripe.provider';

import { OpenBankingProvider } from './providers/open-banking.provider';

import { PaypalProvider } from './providers/paypal.provider';

import { WiseProvider } from './providers/wise.provider';

import { Wallet, Transaction, LedgerEntry, EscrowAccount, VirtualCard, CardTransaction } from './payments.entities';

@Module({
  imports: [    TypeOrmModule.forFeature([Wallet, Transaction, LedgerEntry, EscrowAccount, VirtualCard, CardTransaction,]),    KafkaModule,    RegionModule,    KikiModule,  ],  controllers: [PaymentsController],  providers: [PaymentsService, PaystackProvider, FlutterwaveProvider, StripeProvider, OpenBankingProvider, PaypalProvider, WiseProvider],  exports: [PaymentsService, PaystackProvider, FlutterwaveProvider, StripeProvider, OpenBankingProvider, PaypalProvider, WiseProvider],})
export class PaymentsModule {}