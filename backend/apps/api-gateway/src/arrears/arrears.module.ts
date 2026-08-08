import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArrearsService } from './arrears.service';
import { ArrearsController } from './arrears.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { ArrearsRiskAssessment, OpenBankingConsent, PaymentVelocitySnapshot, RentScheduleEntry, Tenancy, User } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([ArrearsRiskAssessment, OpenBankingConsent, PaymentVelocitySnapshot, RentScheduleEntry, Tenancy, User,
        
  ]), KafkaModule],
  controllers: [ArrearsController],
  providers: [ArrearsService],
  exports: [ArrearsService],
})
export class ArrearsModule {}

