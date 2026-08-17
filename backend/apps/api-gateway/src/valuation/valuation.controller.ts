import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ValuationService } from './valuation.service';
import { PreMarketService } from './pre-market.service';
import { HpiService, PricePaidService, RegisteredLeasesService } from '@nextroof/valuation-shared';

@ApiTags('Valuation')
@Controller('valuation')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ValuationController {
  constructor(
    private readonly valuationService: ValuationService,
    private readonly pricePaidService: PricePaidService,
    private readonly leasesService: RegisteredLeasesService,
    private readonly hpiService: HpiService,
    private readonly preMarketService: PreMarketService,
  ) {}

  @Get('comparables')
  @Public()
  @ApiOperation({ summary: 'Get comparable sales for a postcode' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: false })
  @ApiQuery({ name: 'bedrooms', required: false })
  @ApiQuery({ name: 'months', required: false, schema: { default: 12 } })
  async getComparables(
    @Query('postcode') postcode: string,
    @Query('propertyType') propertyType?: string,
    @Query('bedrooms') bedrooms?: number,
    @Query('months') months?: number,
  ) {
    return this.valuationService.getUKComparables({
      postcode,
      propertyType,
      bedrooms: bedrooms ? parseInt(String(bedrooms)) : undefined,
      months: months ? parseInt(String(months)) : 12,
    });
  }

  @Get('avm')
  @Public()
  @ApiOperation({ summary: 'Calculate automated valuation' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: true })
  @ApiQuery({ name: 'bedrooms', required: true })
  @ApiQuery({ name: 'squareFootage', required: false })
  @ApiQuery({ name: 'uprn', required: false })
  async calculateAVM(
    @Query('postcode') postcode: string,
    @Query('propertyType') propertyType: string,
    @Query('bedrooms') bedrooms: number,
    @Query('squareFootage') squareFootage?: number,
    @Query('uprn') uprn?: string,
  ) {
    return this.valuationService.calculateAVM({
      postcode,
      propertyType,
      bedrooms: parseInt(String(bedrooms)),
      squareFootage: squareFootage ? parseInt(String(squareFootage)) : undefined,
      uprn: uprn || undefined,
    });
  }

  @Get('trend')
  @Public()
  @ApiOperation({ summary: 'Get market trend for an area' })
  @ApiQuery({ name: 'postcode', required: true })
  async getMarketTrend(@Query('postcode') postcode: string) {
    return this.valuationService.getMarketTrend(postcode);
  }

  @Get('price-history')
  @Public()
  @ApiOperation({ summary: 'Get full price history for a property' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'street', required: false })
  @ApiQuery({ name: 'paon', required: false })
  async getPriceHistory(
    @Query('postcode') postcode: string,
    @Query('street') street?: string,
    @Query('paon') paon?: string,
  ) {
    return this.pricePaidService.getPriceHistory({ postcode, street, paon });
  }

  @Get('ingest')
  @Roles('super_admin')
  @ApiOperation({ summary: 'Trigger Price Paid Data monthly ingest (super_admin)' })
  async ingest(@Query('force') force?: string) {
    return this.pricePaidService.ingestMonthly(force === 'true');
  }

  @Get('leases/lookup')
  @ApiOperation({ summary: 'Look up registered leases by UPRN or address' })
  @ApiQuery({ name: 'uprn', required: false })
  @ApiQuery({ name: 'address', required: false })
  async lookupLeases(@Query('uprn') uprn?: string, @Query('address') address?: string) {
    if (uprn) return this.leasesService.lookupByUprn(uprn);
    if (address) return this.leasesService.lookupByAddress(address);
    return [];
  }

  @Get('leases/short')
  @ApiOperation({ summary: 'List short leases (default < 80 years remaining)' })
  @ApiQuery({ name: 'maxYears', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async shortLeases(@Query('maxYears') maxYears?: string, @Query('limit') limit?: string) {
    return this.leasesService.getShortLeases(maxYears ? parseInt(maxYears, 10) : 80, limit ? parseInt(limit, 10) : 100);
  }

@Get('leases/stats')
  @ApiOperation({ summary: 'Registered Leases dataset stats' })
  async leaseStats() {
    return this.leasesService.getLeaseStats();
  }

  @Get('hpi/trend')
  @Public()
  @ApiOperation({ summary: 'Get HPI trend for a postcode' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: false })
  async getHpiTrend(@Query('postcode') postcode: string, @Query('propertyType') propertyType?: string) {
    return this.hpiService.getTrendByPostcode(postcode, propertyType);
  }

  @Get('hpi/current')
  @Public()
  @ApiOperation({ summary: 'Get current HPI index for a postcode' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: false })
  async getHpiCurrent(@Query('postcode') postcode: string, @Query('propertyType') propertyType?: string) {
    return this.hpiService.getCurrentIndex(postcode, propertyType);
  }

  @Get('hpi/history')
  @Public()
  @ApiOperation({ summary: 'Get HPI historical trend for a postcode' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: false })
  async getHpiHistory(@Query('postcode') postcode: string, @Query('propertyType') propertyType?: string) {
    return this.hpiService.getHistoricalTrend(postcode, propertyType);
  }

  @Get('pre-market/property')
  @Public()
  @ApiOperation({ summary: 'Calculate pre-market likelihood for a property' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: true })
  @ApiQuery({ name: 'bedrooms', required: true })
  @ApiQuery({ name: 'uprn', required: false })
  async getPreMarketLikelihood(
    @Query('postcode') postcode: string,
    @Query('propertyType') propertyType: string,
    @Query('bedrooms') bedrooms: number,
    @Query('uprn') uprn?: string
  ) {
    return this.preMarketService.calculatePreMarketLikelihood({
      postcode,
      propertyType,
      bedrooms,
      uprn,
    });
  }

  @Get('pre-market/area')
  @Public()
  @ApiOperation({ summary: 'Get area pre-market intelligence' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'propertyType', required: false })
  async getAreaPreMarketIntelligence(
    @Query('postcode') postcode: string,
    @Query('propertyType') propertyType?: string
  ) {
    return this.preMarketService.getAreaPreMarketIntelligence(postcode, propertyType);
  }

  @Get('leases/ingest')
  @Roles('super_admin')
  @ApiOperation({ summary: 'Trigger Registered Leases COU ingest (super_admin)' })
  async ingestLeases(@Query('source') source?: string) {
    if (source === 'full') return this.leasesService.ingestFull();
    return this.leasesService.ingestCou();
  }
}
