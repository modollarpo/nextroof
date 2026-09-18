import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OpenBankingService } from './open-banking.service';
import { OpenBankingController } from './open-banking.controller';
import { User } from '../common/entities/entities';
import { AccountVerification } from './account-verification.entity';
import { ObUsageModule } from '../ob-usage/ob-usage.module';
import { KafkaModule } from '../kafka/kafka.module';
import { ArrearsModule } from '../arrears/arrears.module';

@Module({
  imports: [TypeOrmModule.forFeature([User,
    AccountVerification,
  ]), KafkaModule, ArrearsModule, ObUsageModule],
  controllers: [OpenBankingController],
  providers: [OpenBankingService],
  exports: [OpenBankingService],
})
export class OpenBankingModule {}

