import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { Property, Tenancy, MaintenanceRequest } from '../common/entities/entities';
import { Transaction } from '../payments/payments.entities';

@Module({
  imports: [TypeOrmModule.forFeature([Property, Tenancy, Transaction, MaintenanceRequest])],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
