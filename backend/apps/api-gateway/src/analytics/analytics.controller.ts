import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';
import { CurrencyService } from '../common/services/currency.service';
import { MarketIntelligenceService } from '../common/services/market-intelligence.service';
import { DiasporaService } from '../diaspora/diaspora.service';

@ApiTags('Analytics') @ApiBearerAuth()
@Controller('analytics') @UseGuards(JwtAuthGuard, RolesGuard)
export class AnalyticsController {
  constructor(
    private readonly svc: AnalyticsService,
    private readonly currency: CurrencyService,
    private readonly market: MarketIntelligenceService,
    private readonly diaspora: DiasporaService,
  ) {}

  @Get('portfolio')
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  getPortfolio(
    @AgencyId() agencyId: string,
    @Query('period') period: '3m' | '6m' | '12m' | 'ytd' = '12m',
  ) {
    return this.svc.getPortfolioStats(agencyId, period);
  }

  @Get('portfolio/export')
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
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
  @UseGuards(JwtAuthGuard)
  async getReports(
    @AgencyId() agencyId: string,
    @Query('type') type = 'portfolio',
    @Query('range') range = '12m',
  ) {
    return this.svc.getReportData(agencyId, type, range as any);
  }

  @Get('landlord-summary')
  @UseGuards(JwtAuthGuard)
  async getLandlordSummary(@CurrentUser('sub') userId: string, @AgencyId() agencyId: string) {
    return this.svc.getLandlordSummary(userId, agencyId);
  }

  // ─── Currency ─────────────────────────────────────────────────────────────

  @Get('currency/rates')
  @ApiOperation({ summary: 'Get latest FX rates for all supported currencies (OER)' })
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  getCurrencyRates() {
    return this.currency.getRates();
  }

  @Get('currency/convert')
  @ApiOperation({ summary: 'Convert an amount between two currencies (diaspora provider rates for supported corridors, OER otherwise)' })
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  convertCurrency(
    @Query('amount') amount: string,
    @Query('from') from: string = 'GBP',
    @Query('to') to: string = 'USD',
  ) {
    return this.diaspora.convertFx(from, to, parseFloat(amount) || 0);
  }

  @Get('currency/convert-all')
  @ApiOperation({ summary: 'Convert a price into all supported currencies at once' })
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  convertToAll(
    @Query('amount') amount: string,
    @Query('from') from: string = 'GBP',
  ) {
    return this.currency.convertToAll(parseFloat(amount) || 0, from);
  }

  // ─── Market Intelligence (ONS) ────────────────────────────────────────────

  @Get('market-intelligence')
  @ApiOperation({ summary: 'Live UK House Price Index, rental index & CPI from ONS (no key required)' })
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  getMarketIntelligence(@Query('region') region?: string) {
    return this.market.getMarketIntelligence(region ?? 'E92000001');
  }

  @Get('market-intelligence/postcode')
  @ApiOperation({ summary: 'Get UK market intelligence for a specific postcode' })
  @Roles('agent','property_manager', 'landlord', 'admin', 'super_admin', 'accountant', 'investor')
  getMarketForPostcode(@Query('postcode') postcode: string = 'SW1A') {
    return this.market.getMarketForPostcode(postcode);
  }
}
