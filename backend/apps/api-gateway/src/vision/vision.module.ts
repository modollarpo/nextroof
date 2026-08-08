import { MaintenanceTriageService } from './maintenance-triage.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VisionService } from './vision.service';
import { VisionController } from './vision.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { PropertyAnalysis, RoomAnalysis, Property } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([PropertyAnalysis, RoomAnalysis, Property,
        
  ]), KafkaModule],
  controllers: [VisionController],
  providers: [VisionService, MaintenanceTriageService],
  exports: [VisionService, MaintenanceTriageService],
})
export class VisionModule {}

