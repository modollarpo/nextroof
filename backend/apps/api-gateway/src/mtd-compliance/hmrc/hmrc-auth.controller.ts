import { Controller, Get, Post, Query, UseGuards, Res, Logger } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AgencyId } from '../../common/decorators/agency-id.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { HmrcAuthService } from './hmrc-auth.service';
import { HmrcClientService } from './hmrc-client.service';
import { AuthService } from '../../auth/auth.service';
import { Response } from 'express';

@ApiTags('HMRC MTD Auth')
@Controller('mtd')
export class HmrcAuthController {
  private readonly logger = new Logger(HmrcAuthController.name);
  private readonly frontendUrl: string;

  constructor(
    private hmrcAuth: HmrcAuthService,
    private hmrcClient: HmrcClientService,
    private authService: AuthService,
  ) {
    this.frontendUrl = process.env.FRONTEND_URL ?? 'https://nextroof.co.uk';
  }

  @Get('auth/url')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get HMRC OAuth authorisation URL' })
  async getAuthUrl(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    return this.hmrcAuth.getAuthUrl(agencyId, userId);
  }

  @Get('callback')
  @ApiOperation({ summary: 'HMRC OAuth callback — exchanges code for token' })
  async handleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') error: string,
    @Query('error_description') errorDescription: string,
    @Res() res: Response,
  ) {
    if (error) {
      this.logger.warn(`HMRC auth failed: ${error} — ${errorDescription}`);
      return res.redirect(`${this.frontendUrl}/dashboard/mtd?hmrc_error=${encodeURIComponent(errorDescription || error)}`);
    }

    if (!code || !state) {
      this.logger.warn('HMRC callback missing code or state');
      return res.redirect(`${this.frontendUrl}/dashboard/mtd?hmrc_error=missing_parameters`);
    }

    try {
      const hmrcToken = await this.hmrcAuth.handleCallback(code, state);
      const { accessToken, refreshToken } = await this.authService.generateTokensForUserId(hmrcToken.userId);
      return res.redirect(
        `${this.frontendUrl}/auth/callback?accessToken=${encodeURIComponent(accessToken)}&refreshToken=${encodeURIComponent(refreshToken)}&method=hmrc`,
      );
    } catch (err: any) {
      this.logger.error('HMRC callback error', err?.message ?? err);
      const msg = err?.message?.includes('Invalid state') ? 'invalid_state' : 'token_exchange_failed';
      return res.redirect(`${this.frontendUrl}/dashboard/mtd?hmrc_error=${msg}`);
    }
  }

  @Get('auth/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check HMRC connection status' })
  async getStatus(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    return this.hmrcAuth.getConnectionStatus(agencyId, userId);
  }

  @Get('connection/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'super_admin', 'accountant', 'agent')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Full HMRC connection check (with live token validation)' })
  async getConnectionStatus(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    return this.hmrcClient.checkConnection(agencyId, userId);
  }

  @Post('auth/disconnect')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disconnect HMRC — removes stored tokens' })
  async disconnect(@AgencyId() agencyId: string, @CurrentUser('sub') userId: string) {
    await this.hmrcAuth.disconnect(agencyId, userId);
    return { disconnected: true };
  }
}
