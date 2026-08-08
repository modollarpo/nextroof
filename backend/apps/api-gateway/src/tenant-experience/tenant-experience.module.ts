import { Module } from '@nestjs/common';
import { TenantExperienceController } from './tenant-experience.controller';
import { TenantExperienceService } from './tenant-experience.service';

@Module({
  controllers: [TenantExperienceController],
  providers:   [TenantExperienceService],
  exports:     [TenantExperienceService],
})
export class TenantExperienceModule {}
