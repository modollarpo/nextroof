import { VisionModule } from '../vision/vision.module';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { TenanciesService } from './tenancies.service';
import { TenanciesController } from './tenancies.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { Tenancy, TenancyTenant, RentScheduleEntry, MaintenanceRequest } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([Tenancy, TenancyTenant, RentScheduleEntry, MaintenanceRequest,
        
  ]), VisionModule, ScheduleModule, KafkaModule],
  controllers: [TenanciesController],
  providers: [TenanciesService],
  exports: [TenanciesService],
})
export class TenanciesModule {}

