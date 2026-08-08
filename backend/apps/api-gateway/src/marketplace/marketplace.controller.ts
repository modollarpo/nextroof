import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MarketplaceService } from './marketplace.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { ConnectIntegrationDto, GenerateApiKeyDto } from './dto/marketplace.dto';

@ApiTags('Marketplace') @ApiBearerAuth()
@Controller('marketplace') @UseGuards(JwtAuthGuard, RolesGuard)
export class MarketplaceController {
  constructor(private readonly mp: MarketplaceService) {}

  @Get('integrations') @Public()
  list() { return this.mp.getAvailableIntegrations(); }

  @Get('contractors')
  listContractors(
    @Query('trade') trade?: string,
    @Query('search') search?: string,
    @Query('radius') radius?: string,
  ) {
    const parsedRadius = radius ? parseInt(radius, 10) : undefined;
    return this.mp.listContractors({
      trade,
      search,
      radius: Number.isFinite(parsedRadius) ? parsedRadius : undefined,
    });
  }

  @Post('quote-requests')
  requestQuote(@Body() body: { contractorId?: string }) {
    if (!body?.contractorId) {
      return { success: false, message: 'contractorId is required' };
    }
    return this.mp.requestQuote(body.contractorId);
  }

  @Get('integrations/my') @Roles('agent','property_manager','admin','super_admin')
  myIntegrations(@AgencyId() aid: string) { return this.mp.getAgencyIntegrationsWithMeta(aid); }

  @Post('integrations/:id/connect') @Roles('agent','property_manager','admin','super_admin')
  connect(@Param('id') id: string, @Body() dto: ConnectIntegrationDto, @AgencyId() aid: string) {
    const config = { ...(dto.config ?? {}), ...(dto.apiKey ? { apiKey: dto.apiKey } : {}) };
    return this.mp.connectIntegration(id, aid, config);
  }

  @Delete('integrations/:id') @HttpCode(204) @Roles('agent','property_manager','admin','super_admin')
  disconnect(@Param('id') id: string, @AgencyId() aid: string) { return this.mp.disconnectIntegration(id, aid); }

  @Get('integrations/:id/oauth/start') @Roles('agent','property_manager','admin','super_admin')
  oauthStart(@Param('id') id: string, @AgencyId() aid: string) { return this.mp.initiateOAuth(id, aid); }

  @Get('oauth/callback/:integrationId') @Public()
  oauthCallback(
    @Param('integrationId') integrationId: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error?: string,
  ) {
    if (error) return { error: 'authorization_denied', detail: error };
    return this.mp.handleOAuthCallback(integrationId, code, state);
  }

  @Post('api-keys') @Roles('admin','super_admin')
  generateKey(@Body() dto: GenerateApiKeyDto, @AgencyId() aid: string) { return this.mp.generateApiKey(aid, dto.name, dto.scopes ?? []); }

  @Post('webhooks/:agencyId/:integrationId') @Public() @HttpCode(200)
  webhook(@Param('agencyId') aid: string, @Param('integrationId') iid: string, @Body() body: any, @Query('signature') sig: string) {
    return this.mp.handleWebhook(aid, iid, body, sig);
  }
}
