import { Controller, Get, Post, Delete, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { TenantExperienceService } from './tenant-experience.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';
import { CreateMaintenanceRequestDto, UpdateMaintenanceRequestDto, CompleteMaintenanceRequestDto, RateMaintenanceRequestDto, UploadTenantDocumentDto, CreateTenantReviewDto } from './dto/tenant-experience.dto';

@ApiTags('Tenant Experience') @ApiBearerAuth()
@Controller('tenant-experience') @UseGuards(JwtAuthGuard, RolesGuard)
export class TenantExperienceController {
  constructor(private readonly svc: TenantExperienceService) {}

  // ── Maintenance Requests ──────────────────────────────────────

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List maintenance requests' })
  listMaintenanceRequests(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listMaintenanceRequests(agencyId, q);
  }

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a maintenance request' })
  createMaintenanceRequest(@AgencyId() agencyId: string, @Body() dto: CreateMaintenanceRequestDto) {
    return this.svc.createMaintenanceRequest(agencyId, dto);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Maintenance request statistics' })
  getMaintenanceStats(@AgencyId() agencyId: string) {
    return this.svc.listMaintenanceRequests(agencyId, { page: 1, limit: 1 });
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get a maintenance request' })
  getMaintenanceRequest(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getMaintenanceRequest(id, agencyId);
  }

  @Put(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update a maintenance request' })
  updateMaintenanceRequest(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string, @Body() dto: UpdateMaintenanceRequestDto) {
    return this.svc.updateMaintenanceRequest(id, agencyId, dto);
  }

  @Put(':id/complete')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Complete a maintenance request' })
  completeMaintenanceRequest(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string, @Body() dto: CompleteMaintenanceRequestDto) {
    return this.svc.completeMaintenanceRequest(id, agencyId, dto);
  }

  @Put(':id/rate')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Rate a completed maintenance request' })
  rateMaintenanceRequest(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string, @Body() dto: RateMaintenanceRequestDto) {
    return this.svc.rateMaintenanceRequest(id, agencyId, dto);
  }

  @Delete(':id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a maintenance request' })
  deleteMaintenanceRequest(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteMaintenanceRequest(id, agencyId);
  }

  // ── Tenant Documents ──────────────────────────────────────────

  @Get('documents')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List tenant documents' })
  listTenantDocuments(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listTenantDocuments(agencyId, q);
  }

  @Post('documents')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Upload a tenant document' })
  uploadTenantDocument(@AgencyId() agencyId: string, @Body() dto: UploadTenantDocumentDto) {
    return this.svc.uploadTenantDocument(agencyId, dto);
  }

  @Put('documents/:id/share')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Share a document with tenant' })
  shareDocumentWithTenant(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.shareDocumentWithTenant(id, agencyId);
  }

  @Delete('documents/:id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a tenant document' })
  deleteTenantDocument(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteTenantDocument(id, agencyId);
  }

  // ── Tenant Reviews ────────────────────────────────────────────

  @Get('reviews')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List tenant reviews' })
  listTenantReviews(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listTenantReviews(agencyId, q);
  }

  @Post('reviews')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a tenant review' })
  createTenantReview(@AgencyId() agencyId: string, @Body() dto: CreateTenantReviewDto) {
    return this.svc.createTenantReview(agencyId, dto);
  }

  @Put('reviews/:id/publish')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Publish a tenant review' })
  publishReview(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.publishReview(id, agencyId);
  }

  @Delete('reviews/:id')
  @Roles('admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a tenant review' })
  deleteReview(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteReview(id, agencyId);
  }

  // ── Dashboard ─────────────────────────────────────────────────

  @Get('dashboard/:tenantId')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get tenant dashboard data' })
  getTenantDashboard(@AgencyId() agencyId: string, @Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.svc.getTenantDashboard(agencyId, tenantId);
  }
}
