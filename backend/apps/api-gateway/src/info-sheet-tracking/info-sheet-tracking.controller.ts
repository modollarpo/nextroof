import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
  UseGuards, BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { InfoSheetTrackingService } from './info-sheet-tracking.service';
import {
  SendInfoSheetDto,
  BulkSendInfoSheetsDto,
  AcknowledgeInfoSheetDto,
  CreateInfoSheetTemplateDto,
  UpdateInfoSheetTemplateDto,
  GetAuditHistoryDto,
} from './dto/info-sheet-tracking.dto';

@Controller('info-sheets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InfoSheetTrackingController {
  constructor(private readonly infoSheetService: InfoSheetTrackingService) {}

  // ── Types ──────────────────────────────────────────────────

  @Get('types')
  getInfoSheetTypes(@Query('regionCode') regionCode?: string) {
    return this.infoSheetService.getInfoSheetTypes(regionCode);
  }

  // ── Records (frontend list) ────────────────────────────────

  @Get()
  getInfoSheetRecords(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.infoSheetService.getInfoSheetRecords(
      agencyId ?? fallbackAgencyId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
      status,
    );
  }

  @Get('stats')
  getStats(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.getInfoSheetStats(agencyId ?? fallbackAgencyId);
  }

  @Post('generate')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  async generateFromBody(@Body() dto: { tenancyId: string }) {
    const types = await this.infoSheetService.getInfoSheetTypes();
    const type = types.find(t => t.mandatory) ?? types[0];
    if (!type) throw new BadRequestException('No info sheet types configured');
    return this.infoSheetService.generateInfoSheet(dto.tenancyId, type.id);
  }

  // ── Send Info Sheet ────────────────────────────────────────

  @Post('send')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  sendInfoSheet(
    @Body() dto: SendInfoSheetDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.infoSheetService.sendInfoSheet(dto, agencyId, userId);
  }

  @Post('bulk-send')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  bulkSendInfoSheets(
    @Body() dto: BulkSendInfoSheetsDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.infoSheetService.bulkSendInfoSheets(dto, agencyId, userId);
  }

  @Post('acknowledge')
  @Roles('admin', 'super_admin', 'tenant')
  @HttpCode(HttpStatus.OK)
  acknowledgeInfoSheet(
    @Body() dto: AcknowledgeInfoSheetDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.infoSheetService.acknowledgeInfoSheet(dto, userId);
  }

  // ── Status ─────────────────────────────────────────────────

  @Get('tenancy/:tenancyId')
  getTenancyStatus(@Param('tenancyId') tenancyId: string) {
    return this.infoSheetService.getTenancyInfoSheetStatus(tenancyId);
  }

  @Get('property/:propertyId')
  getPropertyStatus(@Param('propertyId') propertyId: string) {
    return this.infoSheetService.getPropertyInfoSheetStatus(propertyId);
  }

  @Get('dashboard')
  getDashboard(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.getAgencyComplianceDashboard(agencyId ?? fallbackAgencyId);
  }

  @Get('overdue')
  getOverdue(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.getOverdueInfoSheets(agencyId ?? fallbackAgencyId);
  }

  // ── Document Generation ────────────────────────────────────

  @Post('generate/:tenancyId/:typeId')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  generateDocument(
    @Param('tenancyId') tenancyId: string,
    @Param('typeId') typeId: string,
    @Query('templateId') templateId?: string,
  ) {
    return this.infoSheetService.generateInfoSheet(tenancyId, typeId, templateId);
  }

  // ── Templates ──────────────────────────────────────────────

  @Get('templates')
  getTemplates(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('typeId') typeId?: string,
  ) {
    return this.infoSheetService.getTemplates(agencyId ?? fallbackAgencyId, typeId);
  }

  @Post('templates')
  @Roles('admin', 'super_admin', 'agent')
  createTemplate(
    @Body() dto: CreateInfoSheetTemplateDto,
    @AgencyId() agencyId: string,
  ) {
    return this.infoSheetService.createTemplate(dto, agencyId);
  }

  @Patch('templates/:id')
  @Roles('admin', 'super_admin', 'agent')
  updateTemplate(
    @Param('id') id: string,
    @Body() dto: UpdateInfoSheetTemplateDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.infoSheetService.updateTemplate(id, dto, userId);
  }

  // ── Audit ──────────────────────────────────────────────────

  @Post('audit')
  @Roles('admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  runAudit(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.runComplianceAudit(agencyId ?? fallbackAgencyId);
  }

  @Get('audit/history')
  getAuditHistory(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.infoSheetService.getAuditHistory(agencyId ?? fallbackAgencyId, { dateFrom, dateTo });
  }

  // ── Single record (declared last so static paths win) ─────────

  @Get(':id/download')
  downloadInfoSheet(
    @Param('id') id: string,
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.downloadInfoSheet(id, agencyId ?? fallbackAgencyId);
  }

  @Get(':id')
  getInfoSheetRecord(
    @Param('id') id: string,
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.infoSheetService.getInfoSheetRecord(id, agencyId ?? fallbackAgencyId);
  }
}
