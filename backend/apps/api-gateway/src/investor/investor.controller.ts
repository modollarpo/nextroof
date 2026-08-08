import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, HttpCode, DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { Public } from '../common/decorators/public.decorator';
import { InvestorService } from './investor.service';
import { SaveAnalysisDto } from './dto/investor.dto';

@ApiTags('Investor') @ApiBearerAuth()
@Controller('investor') @UseGuards(JwtAuthGuard, RolesGuard)
export class InvestorController {
  constructor(private readonly svc: InvestorService) {}

  @Post('analyses')
  @Roles('investor','landlord','buyer','agent','admin','super_admin')
  saveAnalysis(
    @Body() dto: SaveAnalysisDto,
    @CurrentUser('sub') uid: string,
    @AgencyId() agencyId: string,
  ) { return this.svc.saveRoiAnalysis(uid, agencyId, dto); }

  @Get('analyses')
  @Roles('investor','landlord','buyer','agent','admin','super_admin')
  listAnalyses(
    @CurrentUser('sub') uid: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) { return this.svc.listSavedAnalyses(uid, limit); }

  @Delete('analyses/:id') @HttpCode(204)
  @Roles('investor','landlord','buyer','agent','admin','super_admin')
  deleteAnalysis(@Param('id') id: string, @CurrentUser('sub') uid: string) {
    return this.svc.deleteAnalysis(uid, id);
  }

  @Get('portfolio')
  @Roles('investor','landlord','buyer','agent','admin','super_admin')
  portfolio(@CurrentUser('sub') uid: string) {
    return this.svc.getPortfolioSummary(uid);
  }

  @Get('heatmap') @Public()
  heatmap(
    @Query('regionCode') regionCode: string,
    @Query('metric') metric: 'yield' | 'price_growth' | 'rental_demand' | 'vacancy_rate' = 'yield',
    @Query('north') north: string, @Query('south') south: string,
    @Query('east')  east:  string, @Query('west')  west:  string,
  ) {
    const bounds = north && south && east && west
      ? { north: +north, south: +south, east: +east, west: +west }
      : undefined;
    return this.svc.getHeatMapData({ regionCode, metric, bounds });
  }

  @Get('yield-index') @Public()
  yieldIndex(@Query('regionCode') regionCode: string) {
    return this.svc.getRentalYieldIndex(regionCode ?? 'GB');
  }
}
