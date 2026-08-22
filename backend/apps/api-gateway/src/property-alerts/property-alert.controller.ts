import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { PropertyAlertService } from './property-alert.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';
import { CreatePropertyAlertDto, UpdatePropertyAlertDto } from './dto/property-alert.dto';

@ApiTags('Property Alerts') @ApiBearerAuth()
@Controller('property-alerts') @UseGuards(JwtAuthGuard, RolesGuard)
export class PropertyAlertController {
  constructor(private readonly svc: PropertyAlertService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Create a property alert (price drop / new listing / status change)' })
  create(@Body() dto: CreatePropertyAlertDto, @AgencyId() agencyId: string, @CurrentUser('id') userId: string) {
    return this.svc.create(userId, agencyId, dto as any);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'List property alerts for the agency' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Get alert detail with event history' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Put('read-all')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Mark all alert events as read for the user' })
  markAllRead(@CurrentUser('id') userId: string, @AgencyId() agencyId: string) {
    return this.svc.markAllRead(userId, agencyId);
  }

  @Put(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Update alert configuration' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePropertyAlertDto, @AgencyId() agencyId: string) {
    return this.svc.update(id, agencyId, dto as any);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Delete a property alert' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.delete(id, agencyId);
  }

  @Get(':id/events')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'List triggered events for an alert' })
  listEvents(
    @Param('id', ParseUUIDPipe) id: string,
    @AgencyId() agencyId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.svc.listEvents(id, agencyId, page, limit);
  }

  @Put('events/:eventId/read')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Mark a single alert event as read' })
  markEventRead(@Param('eventId', ParseUUIDPipe) eventId: string, @CurrentUser('id') userId: string) {
    return this.svc.markEventRead(eventId, userId);
  }

  @Get('unread/count')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord', 'investor')
  @ApiOperation({ summary: 'Get unread alert event count for the user' })
  getUnreadCount(@CurrentUser('id') userId: string) {
    return this.svc.getUnreadCount(userId);
  }
}
