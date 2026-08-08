import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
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
  @Roles('agent','property_manager','admin','super_admin')
  runCheck(@Param('propertyId', ParseUUIDPipe) propertyId: string, @Body() dto: RunPropertyCheckDto) {
    return this.svc.runPropertyCheck(propertyId, dto);
  }

  @Get('history/:propertyId')
  getHistory(@Param('propertyId', ParseUUIDPipe) propertyId: string) {
    return this.svc.getComplianceHistory(propertyId);
  }

  @Post('certificate')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  generateCertificate(@Body() dto: GenerateCertificateDto) {
    return this.svc.generateCertificate(dto);
  }

  @Get('certificates')
  getCertificates(@AgencyId() agencyId: string, @Query('propertyId') propertyId?: string) {
    return this.svc.getCertificates(agencyId, propertyId);
  }

  @Post('renewal-schedule')
  @Roles('agent','property_manager', 'admin', 'super_admin')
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
