import {
  Controller, Get, Post, Patch, Param, Body, Query, HttpCode, HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { PropertyMarketingService } from './property-marketing.service';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  ScheduleSocialPostDto,
  CreateEmailCampaignDto,
  GetMarketingAnalyticsDto,
  SyncToPortalsDto,
  GenerateContentDto,
  BulkSyncDto,
} from './dto/property-marketing.dto';

@Controller('marketing')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PropertyMarketingController {
  constructor(private readonly marketingService: PropertyMarketingService) {}

  // ── Campaign Endpoints ─────────────────────────────────────

  @Post('campaigns')
  @Roles('admin', 'super_admin', 'agent')
  createCampaign(
    @Body() dto: CreateCampaignDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.marketingService.createCampaign(dto, userId, agencyId);
  }

  @Get('campaigns')
  getCampaigns(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('status') status?: string,
    @Query('campaignType') campaignType?: string,
    @Query('propertyId') propertyId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.marketingService.getCampaigns(agencyId ?? fallbackAgencyId, {
      status,
      campaignType,
      propertyId,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('campaigns/:id')
  getCampaign(@Param('id') id: string) {
    return this.marketingService.getCampaign(id);
  }

  @Patch('campaigns/:id')
  @Roles('admin', 'super_admin', 'agent')
  updateCampaign(
    @Param('id') id: string,
    @Body() dto: UpdateCampaignDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.marketingService.updateCampaign(id, dto, userId);
  }

  @Post('campaigns/:id/start')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  startCampaign(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.marketingService.startCampaign(id, userId);
  }

  @Post('campaigns/:id/pause')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  pauseCampaign(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.marketingService.pauseCampaign(id, userId);
  }

  @Post('campaigns/:id/resume')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  resumeCampaign(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.marketingService.resumeCampaign(id, userId);
  }

  // ── Portal Sync ────────────────────────────────────────────

  @Post('sync/portals')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  syncToPortals(
    @Body() dto: SyncToPortalsDto,
    @AgencyId() agencyId: string,
  ) {
    return this.marketingService.syncToPortals(dto.propertyId, dto, agencyId);
  }

  @Post('syndication/connect')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  connectSyndication(
    @Body() body: { portal: string; apiKey: string },
    @AgencyId() agencyId: string,
  ) {
    return this.marketingService.connectSyndication(body.portal, body.apiKey, agencyId);
  }

  @Post('syndicate')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  syndicate(
    @Body() dto: { propertyId: string; portals: string[] },
    @AgencyId() agencyId: string,
  ) {
    return this.marketingService.syncToPortals(dto.propertyId, { channels: dto.portals } as any, agencyId);
  }

  // ── AI Content Generation ──────────────────────────────────

  @Post('generate-content')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  generateContent(
    @Body() dto: GenerateContentDto,
    @AgencyId() agencyId: string,
  ) {
    return this.marketingService.generateMarketingContent(
      dto.propertyId,
      dto.channel,
      agencyId,
      dto.additionalContext,
    );
  }

  // ── Social Media ───────────────────────────────────────────

  @Post('social/schedule')
  @Roles('admin', 'super_admin', 'agent')
  scheduleSocialPost(
    @Body() dto: ScheduleSocialPostDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.marketingService.scheduleSocialPost(dto, userId);
  }

  @Post('social/:id/post')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  postNow(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.marketingService.postNow(id, userId);
  }

  // ── Email Campaigns ────────────────────────────────────────

  @Post('email-campaigns')
  @Roles('admin', 'super_admin', 'agent')
  createEmailCampaign(
    @Body() dto: CreateEmailCampaignDto,
    @CurrentUser('sub') userId: string,
  ) {
    return this.marketingService.createEmailCampaign(dto, userId);
  }

  @Post('email-campaigns/:id/send')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  sendEmailCampaign(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.marketingService.sendEmailCampaign(id, userId);
  }

  // ── Analytics ──────────────────────────────────────────────

  @Get('analytics')
  getAnalytics(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.marketingService.getChannelAnalytics(agencyId ?? fallbackAgencyId, { from: dateFrom, to: dateTo });
  }

  @Get('property/:propertyId/status')
  getPropertyMarketingStatus(@Param('propertyId') propertyId: string) {
    return this.marketingService.getPropertyMarketingStatus(propertyId);
  }

  @Get('stats')
  async getStats(
    @Query('agencyId') agencyId: string,
    @AgencyId() fallbackAgencyId: string,
  ) {
    const resolved = agencyId ?? fallbackAgencyId;
    const [campaigns, channelAnalytics] = await Promise.all([
      this.marketingService.getCampaigns(resolved, { page: 1, limit: 1 }),
      this.marketingService.getChannelAnalytics(resolved),
    ]);
    const totalViews = channelAnalytics.channels.reduce((s, c) => s + Number(c.totalImpressions ?? 0), 0);
    const totalClicks = channelAnalytics.channels.reduce((s, c) => s + Number((c as any).totalClicks ?? 0), 0);
    return {
      totalCampaigns: campaigns.total,
      totalViews,
      totalClicks,
      avgCTR: totalViews > 0 ? `${((totalClicks / totalViews) * 100).toFixed(1)}%` : '0%',
    };
  }

  @Post('bulk-sync')
  @Roles('admin', 'super_admin', 'agent')
  @HttpCode(HttpStatus.OK)
  bulkSync(@Body() dto: BulkSyncDto, @CurrentUser('sub') userId: string) {
    return this.marketingService.bulkSyncToPortals(dto, userId);
  }
}
