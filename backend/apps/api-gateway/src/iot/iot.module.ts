import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IoTService } from './iot.service';
import { IoTController } from './iot.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { IoTDevice, IoTTelemetry, MaintenancePrediction, Property, Job } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([IoTDevice, IoTTelemetry, MaintenancePrediction, Property, Job,
        
  ]), KafkaModule],
  controllers: [IoTController],
  providers: [IoTService],
  exports: [IoTService],
})
export class IoTModule {}

