import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CcodService } from './ccod.service';

@ApiTags('Corporate Ownership (CCOD)')
@Controller('ccod') @UseGuards(JwtAuthGuard, RolesGuard)
export class CcodController {
  constructor(private readonly ccod: CcodService) {}

  @Get('search')
  @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'Search corporate ownership records' })
  @ApiQuery({ name: 'q', required: false }) @ApiQuery({ name: 'postcode', required: false })
  @ApiQuery({ name: 'company', required: false }) @ApiQuery({ name: 'titleNumber', required: false })
  @ApiQuery({ name: 'page', required: false }) @ApiQuery({ name: 'limit', required: false })
  search(
    @Query('q') q: string,
    @Query('postcode') postcode: string,
    @Query('company') company: string,
    @Query('titleNumber') titleNumber: string,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    return this.ccod.search({
      q, postcode, company, titleNumber,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });
  }

  @Get('stats')
  @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get CCOD dataset statistics' })
  getStats() {
    return this.ccod.getStats();
  }

  @Get(':titleNumber')
  @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'Get corporate ownership by title number' })
  getByTitle(@Param('titleNumber') titleNumber: string) {
    return this.ccod.getByTitleNumber(titleNumber);
  }
}
