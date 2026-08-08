import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics') @ApiBearerAuth()
@Controller('analytics') @UseGuards(JwtAuthGuard, RolesGuard)
export class AnalyticsController {
  constructor(private readonly svc: AnalyticsService) {}

  @Get('portfolio')
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant')
  getPortfolio(
    @AgencyId() agencyId: string,
    @Query('period') period: '3m' | '6m' | '12m' | 'ytd' = '12m',
  ) {
    return this.svc.getPortfolioStats(agencyId, period);
  }

  @Get('portfolio/export')
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant')
  async exportPortfolio(
    @AgencyId() agencyId: string,
    @Query('period') period: '3m' | '6m' | '12m' | 'ytd' = '12m',
    @Query('format') format: 'pdf' | 'html' = 'pdf',
    @Res() res: Response,
  ) {
    const buf = await this.svc.exportPortfolioPdf(agencyId, period);
    const contentType = format === 'pdf' ? 'application/pdf' : 'text/html';
    const filename    = `nextroof-portfolio-${period}.${format}`;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buf);
  }
  @Get('reports')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async getReports(
    @AgencyId() agencyId: string,
    @Query('type') type = 'portfolio',
    @Query('range') range = '12m',
  ) {
    return this.svc.getReportData(agencyId, type, range as any);
  }

  @Get('landlord-summary')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  async getLandlordSummary(@CurrentUser('sub') userId: string, @AgencyId() agencyId: string) {
    return this.svc.getLandlordSummary(userId, agencyId);
  }
}
