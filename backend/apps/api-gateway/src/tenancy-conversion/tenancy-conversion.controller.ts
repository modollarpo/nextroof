import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { TenancyConversionService } from './tenancy-conversion.service';
import {
  CreateConversionBatchDto,
  RunConversionDto,
  FilterConversionsDto,
  CreateConversionTemplateDto,
  UpdateConversionTemplateDto,
} from './dto/tenancy-conversion.dto';

@Controller('tenancy-conversion')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TenancyConversionController {
  constructor(private readonly conversionService: TenancyConversionService) {}

  // ── Batch Endpoints ────────────────────────────────────────

  @Post('batches')
  @Roles('admin', 'super_admin', 'agent')
  createBatch(
    @Body() dto: CreateConversionBatchDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.createBatch(dto, agencyId, userId);
  }

  @Get('batches')
  getBatches(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.conversionService.getBatches(agencyId ?? fallbackAgencyId);
  }

  @Get('batches/:id')
  getBatch(@Param('id') id: string) {
    return this.conversionService.getBatch(id);
  }

  @Post('batches/:id/run')
  @Roles('admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  runConversion(
    @Param('id') id: string,
    @Body() dto: RunConversionDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.runConversion(id, dto, agencyId, userId);
  }

  @Get('batches/:id/records')
  getRecords(
    @Param('id') id: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.conversionService.getConversionRecords(id, {
      batchId: id,
      status: status as any,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Post('records/:id/retry')
  @Roles('admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  retryConversion(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.retryConversion(id, userId);
  }

  // ── Eligibility & Preview ──────────────────────────────────

  @Get('eligible')
  getEligibleTenancies(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.conversionService.getEligibleTenancies(agencyId ?? fallbackAgencyId);
  }

  @Post('preview/:tenancyId')
  @HttpCode(HttpStatus.OK)
  previewConversion(@Param('tenancyId') tenancyId: string) {
    return this.conversionService.previewConversion(tenancyId);
  }

  @Post('letter/:tenancyId')
  @HttpCode(HttpStatus.OK)
  generateLetter(
    @CurrentUser('sub') userId: string,
    @Param('tenancyId') tenancyId: string,
    @Query('templateId') templateId?: string,
  ) {
    return this.conversionService.generateConversionLetter(tenancyId, userId, templateId);
  }

  // ── Templates ──────────────────────────────────────────────

  @Get('templates')
  getTemplates(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.conversionService.getTemplates(agencyId ?? fallbackAgencyId);
  }

  @Post('templates')
  @Roles('admin', 'super_admin', 'agent')
  createTemplate(
    @Body() dto: CreateConversionTemplateDto,
    @AgencyId() agencyId: string,
  ) {
    return this.conversionService.createTemplate(dto, agencyId);
  }

  @Patch('templates/:id')
  @Roles('admin', 'super_admin', 'agent')
  updateTemplate(
    @Param('id') id: string,
    @Body() dto: UpdateConversionTemplateDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.updateTemplate(id, dto, userId);
  }

  // ── Stats ──────────────────────────────────────────────────

  @Get('stats')
  getStats(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    return this.conversionService.getStatsSummary(agencyId ?? fallbackAgencyId);
  }

  // ── Task List (frontend dashboard) ─────────────────────────

  @Get('tasks')
  getTasks(
    @AgencyId() agencyId: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ) {
    return this.conversionService.getTasks(
      agencyId,
      status,
      search,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @Post('tenancies/:id/convert')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  convertTenancy(
    @Param('id') tenancyId: string,
    @Body() dto: { effectiveDate?: string; conversionType?: string; noticePeriodDays?: number },
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.convertTenancy(tenancyId, dto, agencyId, userId);
  }

  @Post('bulk')
  @Roles('admin', 'super_admin')
  @HttpCode(HttpStatus.OK)
  bulkConvert(
    @Body() dto: { tenancyIds: string[]; conversionType: string; effectiveDate: string },
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.conversionService.bulkConvert(dto, agencyId, userId);
  }
}
