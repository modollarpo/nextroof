import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OpenBankingService } from './open-banking.service';
import { OpenBankingController } from './open-banking.controller';
import { User } from '../common/entities/entities';
import { KafkaModule } from '../kafka/kafka.module';
import { ArrearsModule } from '../arrears/arrears.module';

@Module({
  imports: [TypeOrmModule.forFeature([User,
        
  ]), KafkaModule, ArrearsModule],
  controllers: [OpenBankingController],
  providers: [OpenBankingService],
  exports: [OpenBankingService],
})
export class OpenBankingModule {}

