import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, HttpCode, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { BoostedListingsService } from './boosted-listings.service';
import { CreateBoostDto } from './dto/boosted-listings.dto';

@ApiTags('Boosted Listings') @ApiBearerAuth()
@Controller('boosted-listings') @UseGuards(JwtAuthGuard, RolesGuard)
export class BoostedListingsController {
  constructor(private readonly svc: BoostedListingsService) {}

  @Get('prices') @Public()
  prices(@Query('region') region: string) { return this.svc.getBoostPrices(region ?? 'GB'); }

  @Get() @Roles('agent','property_manager','admin','super_admin','landlord')
  list(@AgencyId() agencyId: string) { return this.svc.getActiveBoosts(agencyId); }

  @Post() @Roles('agent','property_manager','admin','super_admin','landlord')
  create(@Body() dto: CreateBoostDto, @AgencyId() agencyId: string) {
    return this.svc.createBoost({ ...dto as any, agencyId });
  }

  @Delete(':id') @HttpCode(204) @Roles('agent','property_manager','admin','super_admin')
  cancel(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.cancelBoost(id, agencyId);
  }

  @Post(':propertyId/impression') @Public() @HttpCode(204)
  impression(@Param('propertyId', ParseUUIDPipe) id: string) { return this.svc.trackImpression(id); }

  @Post(':propertyId/click') @Public() @HttpCode(204)
  click(@Param('propertyId', ParseUUIDPipe) id: string) { return this.svc.trackClick(id); }
}
