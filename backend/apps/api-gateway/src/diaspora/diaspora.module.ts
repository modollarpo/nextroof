import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { DiasporaService } from './diaspora.service';
import { DiasporaController } from './diaspora.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { PaymentsModule } from '../payments/payments.module';
import { TransferIntent, FxRateCache, User, DiasporaSavedRecipient } from '../common/entities/entities';
import { FlutterwaveProvider } from '../payments/providers/flutterwave.provider';
import { CurrencyService } from '../common/services/currency.service';
import { SanctionsScreenerService } from '../compliance/sanctions-screener.service';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([TransferIntent, FxRateCache, User, DiasporaSavedRecipient]),
    KafkaModule,
    PaymentsModule,
  ],
  controllers: [DiasporaController],
  providers: [DiasporaService, FlutterwaveProvider, CurrencyService, SanctionsScreenerService],
  exports: [DiasporaService],
})
export class DiasporaModule {}
