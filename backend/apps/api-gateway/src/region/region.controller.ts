import { Controller, Get, Post, Body, Param, Query, ParseIntPipe, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RegionService } from './region.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { DepositCheckDto } from './dto/region.dto';

@ApiTags('Regions')
@Controller('regions') @UseGuards(JwtAuthGuard, RolesGuard)
export class RegionController {
  constructor(private readonly region: RegionService) {}

  @Get() @Public()
  list() { return this.region.getAllRegions(); }

  @Get(':code') @Public()
  profile(@Param('code') code: string) { return this.region.getProfile(code); }

  @Get(':code/stamp-duty') @Public()
  stampDuty(@Param('code') code: string, @Query('price', ParseIntPipe) price: number) {
    return this.region.calculateStampDuty(code, price);
  }

  @Post(':code/deposit-check') @Roles('agent','property_manager','admin','super_admin')
  depositCheck(@Param('code') code: string, @Body() dto: DepositCheckDto) {
    return this.region.enforceDepositCap(code, dto.depositAmount, dto.weeklyRent);
  }
}
