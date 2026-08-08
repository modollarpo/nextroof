import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ContractorMarketplaceService } from './contractor-marketplace.service';

@ApiTags('Contractor Marketplace')
@Controller('contractors/marketplace')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContractorMarketplaceController {
  constructor(private readonly marketplaceService: ContractorMarketplaceService) {}

  @Get('trades')
  @Public()
  @ApiOperation({ summary: 'Get available trades' })
  getTrades() {
    return this.marketplaceService.getTrades();
  }

  @Get('find')
  @Public()
  @ApiOperation({ summary: 'Find contractors by trade and location' })
  @ApiQuery({ name: 'trade', required: true })
  @ApiQuery({ name: 'postcode', required: false })
  @ApiQuery({ name: 'radius', required: false, schema: { default: 10 } })
  @ApiQuery({ name: 'verified', required: false, schema: { default: true } })
  async findContractors(
    @Query('trade') trade: string,
    @Query('postcode') postcode?: string,
    @Query('radius') radius?: number,
    @Query('verified') verified?: boolean,
  ) {
    return this.marketplaceService.findContractors({
      trade,
      postcode,
      radius: radius ? parseInt(String(radius)) : 10,
      verified,
    });
  }

  @Post('quotes')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Request quotes from contractors' })
  async requestQuotes(@Body() data: {
    propertyId: string;
    trade: string;
    description: string;
    priority: string;
    photos?: string[];
    budget?: number;
  }) {
    return this.marketplaceService.requestQuotes(data);
  }

  @Post('dispatch')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Auto-dispatch contractors for maintenance' })
  async autoDispatch(@Body() data: {
    category: string;
    description: string;
    propertyPostcode: string;
    priority: string;
  }) {
    return this.marketplaceService.autoDispatch(data);
  }

  @Get('verify/:id')
  @Public()
  @ApiOperation({ summary: 'Verify UK contractor credentials' })
  async verifyContractor(
    @Param('id') id: string,
    @Body() data?: {
      trade?: string;
      gasSafeRegistrationNumber?: string;
      cscsCardNumber?: string;
      niceicCertificateNumber?: string;
      checkatradeMemberId?: string;
      trustMarkId?: string;
      publicLiability?: boolean;
      publicLiabilityAmount?: number;
      insuranceExpiry?: string;
    },
  ) {
    return this.marketplaceService.verifyUKContractor(id, data);
  }

  @Post('register')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Register a new contractor' })
  async registerContractor(@Body() dto: any) {
    return this.marketplaceService.registerContractor(dto);
  }

  @Post('jobs/:id/accept-quote')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Accept a contractor quote for a job' })
  async acceptQuote(
    @Param('id') jobId: string,
    @Body('quoteId') quoteId: string,
  ) {
    return this.marketplaceService.acceptQuote(quoteId, jobId);
  }

  @Post('jobs/:id/complete')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Mark a job as complete' })
  async completeJob(
    @Param('id') jobId: string,
    @Body() data: { finalAmount: number; photos?: string[]; notes?: string },
  ) {
    return this.marketplaceService.completeJob(jobId, data);
  }

  @Post('jobs/:id/rate')
  @Roles('agent','property_manager','admin','super_admin','contractor')
  @ApiOperation({ summary: 'Rate and review the contractor for a completed job' })
  async rateContractor(
    @Param('id') jobId: string,
    @Body() data: { rating: number; review: string },
  ) {
    return this.marketplaceService.rateContractor(jobId, data.rating, data.review);
  }
}
