import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { BuildingSafetyService } from './building-safety.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';
import { RegisterBuildingSafetyDto, UpdateBuildingSafetyDto } from './dto/building-safety.dto';

@ApiTags('Building Safety') @ApiBearerAuth()
@Controller('building-safety') @UseGuards(JwtAuthGuard, RolesGuard)
export class BuildingSafetyController {
  constructor(private readonly svc: BuildingSafetyService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Register a building for Building Safety Act compliance' })
  register(@Body() dto: RegisterBuildingSafetyDto, @AgencyId() agencyId: string) {
    return this.svc.register(agencyId, dto);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List building safety registrations' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Building safety statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('dashboard')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Building safety compliance dashboard' })
  getDashboard(@AgencyId() agencyId: string) {
    return this.svc.getDashboard(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get registration detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Put(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update a building safety registration' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateBuildingSafetyDto, @AgencyId() agencyId: string) {
    return this.svc.update(id, agencyId, dto);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a registration' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.delete(id, agencyId);
  }
}
