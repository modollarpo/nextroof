import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractorMarketplaceController } from './contractor-marketplace.controller';
import { ContractorMarketplaceService } from './contractor-marketplace.service';
import { ContractorVerificationService } from './contractor-verification.service';
import { IntegrationsModule } from '../integrations/integrations.module';
import { Contractor } from './contractor.entity';
import { MaintenanceJob } from './maintenance-job.entity';

@Module({
  imports: [
    IntegrationsModule,
    TypeOrmModule.forFeature([Contractor, MaintenanceJob,
        
  ]),
  ],
  controllers: [ContractorMarketplaceController],
  providers: [ContractorMarketplaceService, ContractorVerificationService],
  exports: [ContractorMarketplaceService, ContractorVerificationService],
})
export class ContractorMarketplaceModule {}

