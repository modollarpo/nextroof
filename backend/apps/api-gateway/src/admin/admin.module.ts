import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { Agency, User, Property, Tenancy, MaintenanceRequest } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([Agency, User, Property, Tenancy, MaintenanceRequest]), KafkaModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
