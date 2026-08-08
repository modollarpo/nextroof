import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { ValuationService } from './valuation.service';

@ApiTags('Valuation')
@Controller('valuation')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ValuationController {
  constructor(private readonly valuationService: ValuationService) {}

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
  async calculateAVM(
    @Query('postcode') postcode: string,
    @Query('propertyType') propertyType: string,
    @Query('bedrooms') bedrooms: number,
    @Query('squareFootage') squareFootage?: number,
  ) {
    return this.valuationService.calculateAVM({
      postcode,
      propertyType,
      bedrooms: parseInt(String(bedrooms)),
      squareFootage: squareFootage ? parseInt(String(squareFootage)) : undefined,
    });
  }

  @Get('trend')
  @Public()
  @ApiOperation({ summary: 'Get market trend for an area' })
  @ApiQuery({ name: 'postcode', required: true })
  async getMarketTrend(@Query('postcode') postcode: string) {
    return this.valuationService.getMarketTrend(postcode);
  }
}
