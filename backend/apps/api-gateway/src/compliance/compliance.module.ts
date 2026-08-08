import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComplianceService } from './compliance.service';
import { ComplianceController } from './compliance.controller';
import { KafkaModule } from '../kafka/kafka.module';
import {
  PropertyDocument, ComplianceCheck, TaxCalculation, Property,
} from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([PropertyDocument, ComplianceCheck, TaxCalculation, Property,
        
  ]),
    KafkaModule,
  ],
  controllers: [ComplianceController],
  providers: [ComplianceService],
  exports: [ComplianceService],
})
export class ComplianceModule {}

