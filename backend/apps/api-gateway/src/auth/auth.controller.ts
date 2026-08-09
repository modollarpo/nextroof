import {
  Controller, Post, Get, Delete, Patch, Body, Param, HttpCode, UseGuards, Req, Res, Ip, Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { GoogleOAuthGuard } from './google-oauth.guard';
import { ConfigService } from '@nestjs/config';
import { RegisterDto, LoginDto } from '../common/dto';

@ApiTags('Auth')
@Controller('auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new user account' })
  register(@Body() dto: RegisterDto, @Req() req: any) {
    return this.authService.register(dto, req.ip);
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Login — returns JWT pair or MFA challenge' })
  login(@Body() dto: LoginDto, @Req() req: any) {
    return this.authService.login(dto, req.ip);
  }

  @Post('refresh')
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate refresh token' })
  refresh(@Body('refreshToken') token: string, @Req() req: any) {
    return this.authService.refreshTokens(token, req.ip);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke tokens and end session' })
  logout(
    @CurrentUser('jti') jti: string,
    @CurrentUser('sub') userId: string,
  ) {
    return this.authService.logout(userId, jti);
  }

  @Post('mfa/setup')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate MFA TOTP secret and QR code' })
  setupMfa(@CurrentUser('sub') userId: string) {
    return this.authService.setupMfa(userId);
  }

  @Post('mfa/confirm')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify TOTP token and activate MFA' })
  confirmMfa(@CurrentUser('sub') userId: string, @Body('token') token: string) {
    return this.authService.confirmMfa(userId, token);
  }

  @Post('mfa/verify')
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Complete MFA challenge after login' })
  verifyMfa(@Body('challengeToken') challengeToken: string, @Body('totpCode') totpCode: string) {
    return this.authService.verifyMfaChallenge(challengeToken, totpCode);
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user' })
  me(@CurrentUser('sub') userId: string) {
    return this.authService.getProfile(userId);
  }

  // ── Google OAuth ─────────────────────────────────────────
  @Get('google')
  @Public()
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  googleAuth() {}

  @Get('google/callback')
  @Public()
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleCallback(@Req() req: any, @Res() res: Response, @Ip() ip: string) {
    const tokens = await this.authService.googleLogin(req.user, ip);
    const appUrl  = this.config.get('APP_URL', 'https://app.nextroof.co.uk');
    const params  = new URLSearchParams({
      accessToken:  tokens.accessToken,
      refreshToken: tokens.refreshToken,
      method:       'google',
    });
    res.redirect(`${appUrl}/auth/callback?${params}`);
  }

  // ── Change password ───────────────────────────────────────
  @Post('change-password')
  @ApiBearerAuth()
  @HttpCode(200)
  changePassword(
    @CurrentUser('sub') userId: string,
    @Body() body: { currentPassword: string; newPassword: string },
  ) {
    return this.authService.changePassword(userId, body.currentPassword, body.newPassword);
  }

  // ── Password reset (public) ───────────────────────────────
  @Post('forgot-password')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Request a password reset link' })
  forgotPassword(@Body('email') email: string, @Req() req: any) {
    return this.authService.requestPasswordReset(email, req.ip);
  }

  @Get('reset-password/validate')
  @Public()
  @ApiOperation({ summary: 'Validate a password reset token' })
  validateReset(@Query('token') token: string) {
    return this.authService.validatePasswordResetToken(token);
  }

  @Post('reset-password')
  @Public()
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Set a new password using a reset token' })
  resetPassword(@Body() body: { token: string; password: string }) {
    return this.authService.resetPassword(body.token, body.password);
  }

  // ── Sessions ──────────────────────────────────────────────
  @Get('sessions')
  @ApiBearerAuth()
  async getSessions(@CurrentUser('sub') userId: string, @CurrentUser('jti') jti: string) {
    const sessions = await this.authService.getActiveSessions(userId);
    return {
      results: sessions.map(s => ({ ...s, isCurrent: s.jti === jti })),
    };
  }

  @Delete('sessions/:id')
  @ApiBearerAuth()
  @HttpCode(204)
  revokeSession(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.authService.revokeSession(userId, id);
  }

  @Delete('sessions')
  @ApiBearerAuth()
  @HttpCode(204)
  revokeAllSessions(@CurrentUser('sub') userId: string, @CurrentUser('jti') jti: string) {
    return this.authService.revokeAllOtherSessions(userId, jti);
  }
  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async updateProfile(
    @CurrentUser('sub') userId: string,
    @Body() dto: { firstName?: string; lastName?: string; phone?: string; bio?: string; city?: string; country?: string; avatarUrl?: string },
  ) {
    return this.authService.updateProfile(userId, dto);
  }

  @Patch('preferences')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update user preferences (e.g. currency)' })
  async updatePreferences(
    @CurrentUser('sub') userId: string,
    @Body() dto: { currency?: string },
  ) {
    return this.authService.updatePreferences(userId, dto);
  }
}
