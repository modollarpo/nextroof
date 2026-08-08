import { Controller, Get, Post, Body, Param, Query, UseGuards, ParseUUIDPipe, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MtdComplianceService } from './mtd-compliance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateVatReturnDto, CreateIncomeTaxEstimateDto } from './dto/mtd-compliance.dto';

@ApiTags('MTD Compliance') @ApiBearerAuth()
@Controller('mtd-compliance') @UseGuards(JwtAuthGuard, RolesGuard)
export class MtdComplianceController {
  constructor(private readonly svc: MtdComplianceService) {}

  @Post('vat-returns')
  @Roles('admin', 'super_admin')
  createVatReturn(@Body() dto: CreateVatReturnDto) {
    return this.svc.createVatReturn(dto);
  }

  @Post('submit/:id')
  @Roles('admin', 'super_admin')
  submitVatReturn(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.submitVatReturn(id);
  }

  @Get('vat-returns')
  getVatReturns(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return this.svc.getVatReturns(agencyId, page, limit);
  }

  @Get('income-tax')
  getIncomeTax(@AgencyId() agencyId: string, @Query('userId') userId?: string) {
    return this.svc.getIncomeTaxEstimates(agencyId, userId);
  }

  @Post('income-tax')
  @Roles('admin', 'super_admin')
  createIncomeTax(@Body() dto: CreateIncomeTaxEstimateDto) {
    return this.svc.createIncomeTaxEstimate(dto);
  }

  @Get('submissions')
  getSubmissions(@AgencyId() agencyId: string, @Query('returnType') returnType?: string) {
    return this.svc.getSubmissionHistory(agencyId, returnType);
  }

  @Get('dashboard')
  getDashboard(@AgencyId() agencyId: string) {
    return this.svc.getMtdDashboard(agencyId);
  }
}
