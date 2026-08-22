import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiProperty } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { GuestyService } from './guesty.service';
import {
  GuestyCredentialsDto,
  GuestyListingsQueryDto,
  GuestyReservationsQueryDto,
  GuestyCalendarQueryDto,
  GuestyCalendarUpdateDto,
  GuestyCreateListingDto,
} from './guesty.dto';

@ApiTags('Guesty Integration') @ApiBearerAuth()
@Controller('guesty') @UseGuards(JwtAuthGuard, RolesGuard)
export class GuestyController {
  constructor(private readonly guesty: GuestyService) {}

  private getCredentials(req: any) {
    const clientId = req.user?.guestyClientId || process.env.GUESTY_CLIENT_ID;
    const clientSecret = req.user?.guestyClientSecret || process.env.GUESTY_CLIENT_SECRET;
    const agencyId = req.user?.agencyId || req.user?.id;
    return { clientId, clientSecret, agencyId };
  }

  @Get('account')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get Guesty account details' })
  getAccount(@Req() req: any) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getAccount(clientId, clientSecret, agencyId);
  }

  @Get('listings')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Guesty properties' })
  getListings(@Req() req: any, @Query() q: GuestyListingsQueryDto) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getListings(clientId, clientSecret, agencyId, q.page, q.limit);
  }

  @Get('listings/:listingId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get a Guesty listing by ID' })
  getListing(@Req() req: any, @Param('listingId') listingId: string) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getListing(clientId, clientSecret, agencyId, listingId);
  }

  @Post('listings')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a Guesty listing' })
  createListing(@Req() req: any, @Body() dto: GuestyCreateListingDto) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.createListing(clientId, clientSecret, agencyId, dto);
  }

  @Put('listings/:listingId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update a Guesty listing' })
  updateListing(
    @Req() req: any,
    @Param('listingId') listingId: string,
    @Body() dto: Partial<GuestyCreateListingDto>,
  ) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.updateListing(clientId, clientSecret, agencyId, listingId, dto);
  }

  @Delete('listings/:listingId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a Guesty listing' })
  deleteListing(@Req() req: any, @Param('listingId') listingId: string) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.deleteListing(clientId, clientSecret, agencyId, listingId);
  }

  @Get('reservations')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List Guesty reservations' })
  getReservations(@Req() req: any, @Query() q: GuestyReservationsQueryDto) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getReservations(clientId, clientSecret, agencyId, q);
  }

  @Get('reservations/:reservationId')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get a Guesty reservation by ID' })
  getReservation(@Req() req: any, @Param('reservationId') reservationId: string) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getReservation(clientId, clientSecret, agencyId, reservationId);
  }

  @Get('calendar')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get calendar for a Guesty listing' })
  getCalendar(@Req() req: any, @Query() q: GuestyCalendarQueryDto) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.getCalendar(clientId, clientSecret, agencyId, q.listingId, q.from, q.to);
  }

  @Put('calendar')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update calendar for a Guesty listing' })
  updateCalendar(@Req() req: any, @Body() dto: GuestyCalendarUpdateDto) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.updateCalendar(clientId, clientSecret, agencyId, dto.listingId, dto.days);
  }

  @Post('sync/listings')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Sync Guesty listings to local database' })
  syncListings(@Req() req: any) {
    const { clientId, clientSecret, agencyId } = this.getCredentials(req);
    return this.guesty.syncListingsToLocal(clientId, clientSecret, agencyId);
  }
}
