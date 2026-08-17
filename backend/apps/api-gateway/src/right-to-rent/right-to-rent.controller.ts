import { Controller, Get, Post, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { RightToRentService } from './right-to-rent.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';

@ApiTags('Right to Rent') @ApiBearerAuth()
@Controller('right-to-rent') @UseGuards(JwtAuthGuard, RolesGuard)
export class RightToRentController {
  constructor(private readonly svc: RightToRentService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a Right to Rent check' })
  create(
    @Body() dto: { tenantId: string; documentUrl?: string; documentType?: string; shareCode?: string; selfieUrl?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.create(agencyId, userId, dto);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List Right to Rent checks' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Right to Rent statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get check detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a check' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.delete(id, agencyId);
  }
}
