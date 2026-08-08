import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ShortLetService } from './short-let.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';
import { CreateShortLetPropertyDto, UpdateShortLetPropertyDto, CreateBookingDto } from './dto/short-let.dto';

@ApiTags('Short Let') @ApiBearerAuth()
@Controller('short-let') @UseGuards(JwtAuthGuard, RolesGuard)
export class ShortLetController {
  constructor(private readonly svc: ShortLetService) {}
  @Post('properties') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Create a short-let property listing' })
  createProp(@Body() dto: CreateShortLetPropertyDto, @AgencyId() a: string) { return this.svc.createProperty(a, dto); }
  @Get('properties') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'List short-let properties' })
  listProps(@AgencyId() a: string, @Query() q: any) { return this.svc.listProperties(a, q); }
  @Get('properties/stats') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Short-let statistics' })
  getStats(@AgencyId() a: string) { return this.svc.getStats(a); }
  @Get('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'Get short-let property detail' })
  getProp(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.getProperty(id, a); }
  @Put('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Update short-let property' })
  updateProp(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateShortLetPropertyDto, @AgencyId() a: string) { return this.svc.updateProperty(id, a, dto); }
  @Delete('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Delete short-let property' })
  deleteProp(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.deleteProperty(id, a); }
  @Post('bookings') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Create a booking' })
  createBooking(@Body() dto: CreateBookingDto, @AgencyId() a: string) { return this.svc.createBooking(a, dto); }
  @Get('bookings') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'List bookings' })
  listBookings(@AgencyId() a: string, @Query() q: any) { return this.svc.listBookings(a, q); }
  @Get('bookings/:id') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'Get booking detail' })
  getBooking(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.getBooking(id, a); }
  @Put('bookings/:id/cancel') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Cancel a booking' })
  cancelBooking(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.cancelBooking(id, a); }
}
