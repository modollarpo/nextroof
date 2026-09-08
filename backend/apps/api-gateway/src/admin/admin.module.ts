import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminService } from './admin.service';
import { AdminController } from './admin.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { RegionModule } from '../region/region.module';
import { Agency, User, Property, Tenancy, Wallet, MaintenanceRequest } from '../common/entities/entities';
import { AuditService } from '../common/services/audit.service';

@Module({
  imports: [TypeOrmModule.forFeature([Agency, User, Property, Tenancy, Wallet, MaintenanceRequest]), KafkaModule, RegionModule],
  controllers: [AdminController],
  providers: [AdminService, AuditService],
})
export class AdminModule {}
