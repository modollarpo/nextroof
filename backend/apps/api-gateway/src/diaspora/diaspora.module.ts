import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DiasporaService } from './diaspora.service';
import { DiasporaController } from './diaspora.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { PaymentsModule } from '../payments/payments.module';
import { TransferIntent, FxRateCache, User } from '../common/entities/entities';

import { FlutterwaveProvider } from '../payments/providers/flutterwave.provider';

@Module({
  imports: [
    TypeOrmModule.forFeature([TransferIntent, FxRateCache, User]),
    KafkaModule,
    PaymentsModule,
  ],
  controllers: [DiasporaController],
  providers: [DiasporaService, FlutterwaveProvider],
  exports: [DiasporaService],
})
export class DiasporaModule {}
