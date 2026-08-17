import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, HttpCode, Res, Req
} from '@nestjs/common';
import { Response, Request } from 'express';
import { ApiTags, ApiBearerAuth, ApiResponse, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CalendarSyncService } from './calendar-sync.service';
import {
  ConnectCalendarDto, CreateCalendarEventDto, UpdateCalendarEventDto,
  SyncCalendarDto, CheckConflictsDto,
} from './dto';
import { Public } from '../common/decorators/public.decorator';
import { googleAuthUrl, microsoftAuthUrl } from '../common/utils/oauth-utils';

@ApiTags('Calendar Sync') @ApiBearerAuth()
@Controller('calendar') @UseGuards(JwtAuthGuard, RolesGuard)
export class CalendarSyncController {
  constructor(private readonly calSync: CalendarSyncService) {}

  /** GET /calendar/sync/google/authorize - Redirect to Google OAuth consent screen */
  @Get('sync/google/authorize')
  @ApiOperation({ summary: 'Initiate Google Calendar OAuth consent' })
  @ApiResponse({ status: 302, description: 'Redirect to Google authorization page' })
  googleAuthorize(@CurrentUser('sub') userId: string) {
    const authUrl = googleAuthUrl(userId);
    return { redirectUrl: authUrl };
  }

  /** GET /calendar/sync/microsoft/authorize - Redirect to Microsoft OAuth consent screen */
  @Get('sync/microsoft/authorize')
  @ApiOperation({ summary: 'Initiate Microsoft OAuth consent' })
  @ApiResponse({ status: 302, description: 'Redirect to Microsoft authorization page' })
  microsoftAuthorize(@CurrentUser('sub') userId: string) {
    const authUrl = microsoftAuthUrl(userId);
    return { redirectUrl: authUrl };
  }

  /** GET /calendar/sync/google/callback - Google OAuth callback */
  @Get('sync/google/callback')
  @ApiOperation({ summary: 'Handle Google OAuth callback' })
  @ApiResponse({ status: 302, description: 'Redirect to dashboard after callback' })
  googleCallback(@CurrentUser('sub') userId: string, @Query() query: any) {
    return this.calSync.oauthCallback('google', userId, query.code);
  }

  /** GET /calendar/sync/microsoft/callback - Microsoft OAuth callback */
  @Get('sync/microsoft/callback')
  @ApiOperation({ summary: 'Handle Microsoft OAuth callback' })
  @ApiResponse({ status: 302, description: 'Redirect to dashboard after callback' })
  microsoftCallback(@CurrentUser('sub') userId: string, @Query() query: any) {
    return this.calSync.oauthCallback('microsoft', userId, query.code);
  }

  @Delete('connections/:id')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  @HttpCode(204)
  disconnect(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.calSync.disconnectCalendar(id, userId);
  }

  @Public()
  @Get('oauth/:provider')
  async oauthRedirect(
    @Param('provider') provider: string,
    @Query('token') token: string,
    @Res() res: Response
  ) {
    const url = await this.calSync.getOAuthRedirectUrl(provider, token);
    return res.redirect(url);
  }

  @Public()
  @Get('oauth/:provider/callback')
  async oauthCallback(
    @Param('provider') provider: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: Response
  ) {
    await this.calSync.handleOAuthCallback(provider, code, state);
    const frontendUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://app.nextroof.co.uk';
    return res.redirect(`${frontendUrl}/dashboard/calendar`);
  }

  @Get('connections')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  getConnections(@CurrentUser('sub') userId: string) {
    return this.calSync.getConnections(userId);
  }

  @Post('sync')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  sync(@CurrentUser('sub') userId: string, @Body() dto: SyncCalendarDto) {
    return this.calSync.syncCalendar(dto.connectionId, userId, dto.forceFullSync);
  }

  @Get('sync/status')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  async syncStatus(@CurrentUser('sub') userId: string) {
    const connections = await this.calSync.getConnections(userId);
    const active = (provider: string) => connections.some(c => c.provider === provider && c.isActive);
    return {
      connected: connections.some(c => c.isActive),
      google: active('google'),
      outlook: active('outlook'),
      caldav: active('caldav'),
      apple: active('apple'),
      lastSyncedAt: connections.find(c => c.isActive)?.lastSyncedAt ?? null,
    };
  }

  @Post('sync/connect')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  syncConnect(@CurrentUser('sub') userId: string, @Body() dto: ConnectCalendarDto) {
    return this.calSync.connectCalendar(userId, dto);
  }

  @Post('events')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  createEvent(
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: CreateCalendarEventDto,
  ) {
    return this.calSync.createEvent(dto, userId, agencyId);
  }

  @Patch('events/:id')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  updateEvent(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.calSync.updateEvent(id, dto, userId);
  }

  @Delete('events/:id')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  @HttpCode(204)
  deleteEvent(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.calSync.deleteEvent(id, userId);
  }

  @Get('events')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  @ApiQuery({ name: 'eventType', required: false })
  async getEvents(
    @CurrentUser('sub') userId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('eventType') eventType?: string,
  ) {
    const events = await this.calSync.getEvents(userId, dateFrom, dateTo, eventType);
    return { events, total: events.length };
  }

  @Post('check-conflicts')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  checkConflicts(@AgencyId() agencyId: string, @Body() dto: CheckConflictsDto) {
    return this.calSync.checkConflicts(dto, agencyId);
  }

  @Get('agent/:agentId/schedule')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'dateFrom', required: true })
  @ApiQuery({ name: 'dateTo', required: true })
  getAgentSchedule(
    @Param('agentId') agentId: string,
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
  ) {
    return this.calSync.getAgentSchedule(agentId, dateFrom, dateTo);
  }

  @Get('upcoming')
  @Roles('agent','property_manager', 'admin', 'landlord', 'super_admin')
  @ApiQuery({ name: 'limit', required: false })
  getUpcoming(@CurrentUser('sub') userId: string, @Query('limit') limit?: string) {
    return this.calSync.getUpcomingEvents(userId, limit ? parseInt(limit, 10) : 10);
  }
}
