import { Module, Global } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { SegmentRegistry } from './segment-registry.service';
import { SegmentController } from './segment.controller';
import { TenantReferencingSegment } from './tenant-referencing.segment';
import { MaintenanceSegment } from './maintenance.segment';
import { ComplianceSegment } from './compliance.segment';
import { MarketingSegment } from './marketing.segment';
import { LeadManagementSegment } from './lead-management.segment';
import { SalesProgressionSegment } from './sales-progression.segment';
import { AccountingSegment } from './accounting.segment';

@Global()
@Module({
  imports: [EventEmitterModule],
  controllers: [SegmentController],
  providers: [
    SegmentRegistry,
    TenantReferencingSegment,
    MaintenanceSegment,
    ComplianceSegment,
    MarketingSegment,
    LeadManagementSegment,
    SalesProgressionSegment,
    AccountingSegment,
  ],
  exports: [SegmentRegistry],
})
export class SegmentsModule {}
