import { Controller, Get, Post, Put, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InspectionsService } from './inspections.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateInspectionDto, UpdateInspectionDto, CompleteInspectionDto } from './dto/inspections.dto';

@ApiTags('Inspections') @ApiBearerAuth()
@Controller('properties/inspections') @UseGuards(JwtAuthGuard, RolesGuard)
export class InspectionsController {
  constructor(private readonly svc: InspectionsService) {}

  @Get()
  @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'List all inspections for agency/landlord' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Post()
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Schedule a new inspection' })
  create(@Body() dto: CreateInspectionDto, @AgencyId() agencyId: string) {
    return this.svc.create({ ...dto, agencyId });
  }

  @Get('upcoming')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  @ApiOperation({ summary: 'Upcoming inspections in next 30 days' })
  upcoming(@AgencyId() agencyId: string) {
    return this.svc.upcoming(agencyId);
  }

  @Get('property/:propertyId')
  @ApiOperation({ summary: 'Inspection history for a property' })
  byProperty(@Param('propertyId', ParseUUIDPipe) propertyId: string) {
    return this.svc.byProperty(propertyId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get inspection detail with photos and findings' })
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.getOne(id);
  }

  @Patch(':id')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Update an inspection' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateInspectionDto) {
    return this.svc.update(id, dto);
  }

  @Put(':id/complete')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Complete inspection with findings and photos' })
  complete(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CompleteInspectionDto) {
    return this.svc.complete(id, dto);
  }
}
