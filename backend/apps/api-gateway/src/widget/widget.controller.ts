import { Controller, Get, Post, Param, Query, Body, Headers, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';
import { WidgetService } from './widget.service';

@ApiTags('Widget')
@Controller('widget')
export class WidgetController {
  constructor(private readonly widget: WidgetService) {}

  @Get(':agencyId/listings')
  @Public()
  async listings(
    @Param('agencyId') agencyId: string,
    @Query('limit') limit?: string,
    @Query('display') display?: string,
  ) {
    return this.widget.getListings(
      agencyId,
      limit ? parseInt(limit, 10) : 12,
      (display as 'grid' | 'list' | 'map') || 'grid',
    );
  }

  @Post('config')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Save widget configuration and generate embed codes + token' })
  async saveConfig(
    @Body() body: any,
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.widget.saveConfig(agencyId, userId, body);
  }

  @Get('config')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get the agency widget configuration' })
  async getConfig(@AgencyId() agencyId: string) {
    return this.widget.getConfigForAgency(agencyId);
  }

  @Get(':agencyId/config')
  @Public()
  @ApiOperation({ summary: 'Resolve a public widget configuration by token' })
  async getPublicConfig(
    @Param('agencyId') agencyId: string,
    @Query('token') token: string,
  ) {
    return this.widget.getConfigByToken(token);
  }

  @Post(':agencyId/events')
  @Public()
  @ApiOperation({ summary: 'Track a widget interaction (view/click/share/inquiry)' })
  async track(
    @Param('agencyId') agencyId: string,
    @Body() body: { type?: string; propertyId?: string; metadata?: Record<string, unknown> },
    @Headers('referer') referer?: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    await this.widget.trackEvent(agencyId, body ?? {}, referer, userAgent);
    return { ok: true };
  }
}