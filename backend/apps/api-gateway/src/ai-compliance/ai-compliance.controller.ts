import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AiComplianceService } from './ai-compliance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { RunPropertyCheckDto, GenerateCertificateDto, CreateRenewalScheduleDto, BulkCheckDto } from './dto/ai-compliance.dto';

@ApiTags('AI Compliance') @ApiBearerAuth()
@Controller('ai-compliance') @UseGuards(JwtAuthGuard, RolesGuard)
export class AiComplianceController {
  constructor(private readonly svc: AiComplianceService) {}

  @Post('check/:propertyId')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  runCheck(@Param('propertyId', ParseUUIDPipe) propertyId: string, @Body() dto: RunPropertyCheckDto) {
    return this.svc.runPropertyCheck(propertyId, dto);
  }

  @Get('history/:propertyId')
  getHistory(@Param('propertyId', ParseUUIDPipe) propertyId: string) {
    return this.svc.getComplianceHistory(propertyId);
  }

  @Get('stats')
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('renewals')
  getRenewals(@AgencyId() agencyId: string) {
    return this.svc.getRenewals(agencyId);
  }

  @Get('checks')
  getChecks(@AgencyId() agencyId: string, @Query('limit') limit?: string) {
    const parsed = limit ? parseInt(limit, 10) : undefined;
    return this.svc.getChecks(agencyId, Number.isFinite(parsed) && parsed! > 0 ? parsed : 50);
  }

  @Post('checks')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  runCheckByProperty(@Body('propertyId') propertyId: string, @Body('checkType') checkType: string, @AgencyId() agencyId: string) {
    if (!propertyId) throw new BadRequestException('propertyId is required');
    return this.svc.runCheckByPropertyId(propertyId, agencyId, checkType);
  }

  @Post('certificate')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  generateCertificate(@Body() dto: GenerateCertificateDto) {
    return this.svc.generateCertificate(dto);
  }

  @Get('certificates')
  async getCertificates(@AgencyId() agencyId: string, @Query('propertyId') propertyId?: string) {
    const certificates = await this.svc.getCertificates(agencyId, propertyId);
    return { certificates };
  }

  @Post('certificate/:id/pdf')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  generateCertificatePdf(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.generateCertificatePdf(id, agencyId);
  }

  @Post('renewal-schedule')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  createRenewalSchedule(@Body() dto: CreateRenewalScheduleDto) {
    return this.svc.createRenewalSchedule(dto);
  }

  @Get('renewal-dashboard')
  getRenewalDashboard(@AgencyId() agencyId: string) {
    return this.svc.getRenewalDashboard(agencyId);
  }

  @Post('bulk-check')
  @Roles('admin', 'super_admin')
  bulkCheck(@Body() dto: BulkCheckDto) {
    return this.svc.bulkCheck(dto.agencyId, dto.propertyIds, dto.checkType);
  }

  @Get('report/:propertyId')
  getReport(@Param('propertyId', ParseUUIDPipe) propertyId: string) {
    return this.svc.generateComplianceReport(propertyId);
  }
}
