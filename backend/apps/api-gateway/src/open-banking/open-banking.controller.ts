import {
  Controller, Get, Post, Body, Query, Param, Headers,
  UseGuards, HttpCode, Redirect, BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OpenBankingService } from './open-banking.service';
import { ArrearsService } from '../arrears/arrears.service';

@ApiTags('Open Banking') @ApiBearerAuth()
@Controller('open-banking') @UseGuards(JwtAuthGuard, RolesGuard)
export class OpenBankingController {
  constructor(
    private readonly svc: OpenBankingService,
    private readonly arrears: ArrearsService,
    private readonly config: ConfigService,
  ) {}

  /** Initiate connection — returns OAuth URL for chosen provider */
  @Post('connect')
  connect(
    @CurrentUser('sub') userId: string,
    @Body('provider') provider: string,
    @Headers('x-region-code') regionCode?: string,
  ) {
    return this.svc.initiateConnection(userId, provider, regionCode);
  }

  /** OAuth callback from TrueLayer / Plaid / Mono / Stitch */
  @Get('callback') @Public() @Redirect()
  async callback(
    @Query('code')  code:  string,
    @Query('state') state: string,
    @Query('error') error: string,
  ) {
    const dashboard = this.config.get('FRONTEND_URL', 'https://nextroof.co.uk').replace(/\/+$/, '');
    try {
      if (error) throw new BadRequestException(`Provider returned an error: ${error}`);
      if (await this.svc.isArrearsFlowState(state)) {
        await this.arrears.handleOpenBankingCallback(code, state);
        return { url: `${dashboard}/dashboard/arrears?connected=1`, statusCode: 302 };
      }
      await this.svc.handleCallback(code, state);
      return { url: `${dashboard}/dashboard/open-banking?connected=1`, statusCode: 302 };
    } catch (err: any) {
      return {
        url: `${dashboard}/dashboard/arrears?error=${encodeURIComponent(err?.message ?? 'connection failed')}`,
        statusCode: 302,
      };
    }
  }

  /** Get current user's affordability passport */
  @Get('passport')
  async getPassport(@CurrentUser('sub') userId: string) {
    const passport = await this.svc.getPassport(userId);
    if (!passport) return null;
    return passport;
  }

  /** Re-analyse bank data and refresh the passport */
  @Post('refresh') @HttpCode(202)
  async refresh(@CurrentUser('sub') userId: string) {
    await this.svc.refreshPassport(userId);
    return { message: 'Passport refresh initiated. This may take up to 60 seconds.' };
  }

  /** Share passport with an agent or landlord via email */
  @Post('share')
  share(
    @CurrentUser('sub') userId: string,
    @Body('recipientEmail') recipientEmail: string,
  ) {
    return this.svc.sharePassport(userId, recipientEmail);
  }

  /** Verify a shared passport (public — no auth required) */
  @Get('verify/:shareToken') @Public()
  verify(@Param('shareToken') shareToken: string) {
    return this.svc.verifySharedPassport(shareToken);
  }

  /** Plaid Auth + Identity — verify who owns the connected account */
  @Post('verify-account')
  async verifyAccount(@CurrentUser('sub') userId: string) {
    return this.svc.verifyAccount(userId);
  }

  /** Stored verification result for the current user */
  @Get('verified-account')
  async getVerifiedAccount(@CurrentUser('sub') userId: string) {
    return this.svc.getVerifiedAccount(userId);
  }
}
