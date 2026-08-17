import { Controller, Post, Get, Body, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { SyncEngineService } from './sync-engine.service';
import { IntegrationHealthService } from './integration-health.service';
import { IntegrationRegistryService } from './integration-registry.service';
import { PortalLeadIngestionService } from './portal-lead-ingestion.service';
import { BaseIntegrationAdapter } from './adapters/base.adapter';
import { INTEGRATION_CATALOG } from './catalog';
import { BulkSyncDto, RetryFailedDto } from './dto';

@Controller('integrations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntegrationsController {
  constructor(
    private syncEngine: SyncEngineService,
    private health: IntegrationHealthService,
    private registry: IntegrationRegistryService,
    private leadIngestion: PortalLeadIngestionService,
  ) {}

  private toPublic(adapter: BaseIntegrationAdapter) {
    const catalog = INTEGRATION_CATALOG[adapter.id];
    return {
      id: adapter.id,
      name: adapter.name,
      category: adapter.category,
      authType: adapter.authType,
      regions: adapter.regions,
      ...(catalog ? {
        tagline: catalog.tagline,
        description: catalog.description,
        features: catalog.features,
        popular: catalog.popular,
      } : {}),
    };
  }

  @Get()
  @Public()
  getAvailableIntegrations() {
    return this.registry.getAllAdapters().map(a => this.toPublic(a));
  }

  @Get('category/:category')
  @Public()
  getAdaptersByCategory(@Param('category') category: string) {
    return this.registry.getAdaptersByCategory(category as any).map(a => this.toPublic(a));
  }

  @Get('region/:region')
  @Public()
  getAdaptersByRegion(@Param('region') region: string) {
    return this.registry.getAdaptersByRegion(region).map(a => this.toPublic(a));
  }

  @Get(':id')
  @Public()
  getIntegration(@Param('id') id: string) {
    return this.toPublic(this.registry.getAdapter(id));
  }

  @Post('sync/:integrationId/property/:propertyId')
  @Roles('agent','property_manager','admin','super_admin')
  syncProperty(
    @Param('integrationId') integrationId: string,
    @Param('propertyId') propertyId: string,
    @Query('direction') direction: 'inbound' | 'outbound' = 'outbound',
  ) {
    return this.syncEngine.syncProperty(integrationId, propertyId, direction);
  }

  @Post('sync/:integrationId/bulk')
  @Roles('agent','property_manager','admin','super_admin')
  bulkSync(
    @Param('integrationId') integrationId: string,
    @Body() dto: BulkSyncDto,
  ) {
    return this.syncEngine.syncAllProperties(
      integrationId,
      dto.agencyId,
      dto.direction,
      dto.batchSize,
    );
  }

  @Post('sync/:integrationId/leads')
  @Roles('agent','property_manager','admin','super_admin')
  syncLeads(
    @Param('integrationId') integrationId: string,
    @Body('agencyId') agencyId: string,
  ) {
    return this.syncEngine.syncLeads(integrationId, agencyId);
  }

  @Post('sync/:integrationId/viewings')
  @Roles('agent','property_manager','admin','super_admin')
  syncViewings(
    @Param('integrationId') integrationId: string,
    @Body('agencyId') agencyId: string,
  ) {
    return this.syncEngine.syncViewings(integrationId, agencyId);
  }

  @Get('sync/status/:integrationId')
  @Roles('agent','property_manager','admin','super_admin')
  getSyncStatus(@Param('integrationId') integrationId: string) {
    return this.syncEngine.getLastSyncStatus(integrationId);
  }

  @Post('sync/retry/:integrationId')
  @Roles('agent','property_manager','admin','super_admin')
  retryFailedSyncs(
    @Param('integrationId') integrationId: string,
    @Body() dto: RetryFailedDto,
  ) {
    return this.syncEngine.retryFailedSyncs(integrationId, dto.agencyId);
  }

  @Get('health/:agencyId')
  @Roles('agent','property_manager','admin','super_admin')
  checkAllHealth(@Param('agencyId') agencyId: string) {
    return this.health.checkAllHealth(agencyId);
  }

  @Get('health/:agencyId/:integrationId')
  @Roles('agent','property_manager','admin','super_admin')
  checkHealth(
    @Param('agencyId') agencyId: string,
    @Param('integrationId') integrationId: string,
  ) {
    return this.health.checkHealth(integrationId, agencyId);
  }

  @Get('metrics/:integrationId')
  @Roles('agent','property_manager','admin','super_admin')
  getSyncMetrics(
    @Param('integrationId') integrationId: string,
    @Query('agencyId') agencyId: string,
  ) {
    return this.health.getSyncMetrics(integrationId, agencyId);
  }

  // ── Portal Lead Ingestion ──────────────────────────────────
  @Post('leads/ingest')
  @Roles('admin','super_admin')
  triggerLeadIngestion(@Query('agencyId') agencyId?: string) {
    return this.leadIngestion.triggerIngestion(agencyId);
  }

  @Get('leads/stats/:agencyId')
  @Roles('admin','super_admin')
  getLeadIngestionStats(@Param('agencyId') agencyId: string) {
    return this.leadIngestion.getIngestionStats(agencyId);
  }
}
