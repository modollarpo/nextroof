import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { SegmentRegistry } from './segment-registry.service';
import { SegmentCategory, ConnectorConfig } from './segment.types';

@ApiTags('Integration Segments')
@Controller('segments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SegmentController {
  constructor(private readonly registry: SegmentRegistry) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List all integration segments' })
  getSegments() {
    return this.registry.getAllSegments();
  }

  @Get(':segmentId')
  @Public()
  @ApiOperation({ summary: 'Get segment details' })
  getSegment(@Param('segmentId') segmentId: SegmentCategory) {
    return this.registry.getSegment(segmentId);
  }

  @Get(':segmentId/partners')
  @Public()
  @ApiOperation({ summary: 'Get available partners for a segment' })
  getPartners(@Param('segmentId') segmentId: SegmentCategory) {
    return this.registry.getAdaptersBySegment(segmentId);
  }

  @Post(':segmentId/connect')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Connect a partner' })
  async connect(
    @Param('segmentId') segmentId: SegmentCategory,
    @Body() config: ConnectorConfig,
  ) {
    config.segmentId = segmentId;
    return this.registry.connect(config);
  }

  @Post(':segmentId/disconnect/:partnerId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Disconnect a partner' })
  async disconnect(
    @Param('segmentId') segmentId: SegmentCategory,
    @Param('partnerId') partnerId: string,
    @Query('agencyId') agencyId: string,
  ) {
    await this.registry.disconnect(agencyId, partnerId);
    return { success: true };
  }

  @Get(':segmentId/status/:agencyId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get connection status for agency' })
  async getStatus(
    @Param('segmentId') segmentId: SegmentCategory,
    @Param('agencyId') agencyId: string,
  ) {
    return this.registry.getAgencyStatuses(agencyId).filter(s => s.segmentId === segmentId);
  }

  @Post(':segmentId/sync/:partnerId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Sync data with a partner' })
  async syncPartner(
    @Param('segmentId') segmentId: SegmentCategory,
    @Param('partnerId') partnerId: string,
    @Query('agencyId') agencyId: string,
    @Body() options?: { direction?: string; forceFullSync?: boolean; entityTypes?: string[] },
  ) {
    return this.registry.syncPartner(agencyId, partnerId, {
      direction: (options?.direction as any) || 'bidirectional',
      forceFullSync: options?.forceFullSync,
      entityTypes: options?.entityTypes,
    });
  }

  @Post(':segmentId/sync-all')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Sync all partners in a segment' })
  async syncSegment(
    @Param('segmentId') segmentId: SegmentCategory,
    @Query('agencyId') agencyId: string,
  ) {
    return this.registry.syncSegment(agencyId, segmentId);
  }

  @Post('sync-all')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Sync all connected partners' })
  async syncAll(@Query('agencyId') agencyId: string) {
    return this.registry.syncAll(agencyId);
  }

  @Get('connections/:agencyId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get all connections for an agency' })
  getAgencyConnections(@Param('agencyId') agencyId: string) {
    return this.registry.getAgencyConnections(agencyId);
  }

  @Get('statuses/:agencyId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get all connection statuses for agency' })
  getAgencyStatuses(@Param('agencyId') agencyId: string) {
    return this.registry.getAgencyStatuses(agencyId);
  }

  @Post('test/:agencyId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Test all connections for agency' })
  async testAll(@Param('agencyId') agencyId: string) {
    const results = await this.registry.testAll(agencyId);
    return Object.fromEntries(results);
  }
}
