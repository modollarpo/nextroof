import {
  Controller, Post, Get, Delete, Patch, Body, Param, HttpCode, UseGuards, Req, Res, Ip, Query, UploadedFile, UseInterceptors, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { GoogleOAuthGuard } from './google-oauth.guard';
import { LinkedInOAuthGuard } from './linkedin-oauth.guard';
import { FacebookOAuthGuard } from './facebook-oauth.guard';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../common/storage/storage.interface';
import { RegisterDto, LoginDto } from '../common/dto';

@ApiTags('Auth')
@Controller('auth')
@UseGuards(JwtAuthGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
    private readonly storage: StorageService,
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

  @Post('mfa/disable')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable MFA after verifying the current TOTP token' })
  disableMfa(@CurrentUser('sub') userId: string, @Body('token') token: string) {
    return this.authService.disableMfa(userId, token);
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

  @Post('avatar')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload and set profile avatar' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  async uploadAvatar(@CurrentUser('sub') userId: string, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Uploaded file must be an image');
    }
    const bucket = this.config.get('STORAGE_AVATARS_BUCKET', 'avatars');
    const ext = (file.originalname.match(/\.([a-zA-Z0-9]+)$/) ?? [])[1] ?? 'jpg';
    const key = `avatars/${userId}/${Date.now()}.${ext}`;
    const uploaded = await this.storage.upload(bucket, key, file.buffer, { contentType: file.mimetype, public: true });
    const base = this.config.get('STORAGE_PUBLIC_BASE_URL', '');
    const url = uploaded.url || uploaded.signedUrl || `${base.replace(/\/+$/, '')}/${key}`;
    const user = await this.authService.updateProfile(userId, { avatarUrl: url });
    return { url, user };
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
  async googleCallback(@Req() req: any, @Res({ passthrough: true }) res: Response, @Ip() ip: string) {
    const tokens = await this.authService.googleLogin(req.user, ip);
    const appUrl  = this.config.get('APP_URL', 'https://app.nextroof.co.uk');
    const params  = new URLSearchParams({
      accessToken:  tokens.accessToken,
      refreshToken: tokens.refreshToken,
      method:       'google',
    });
    res.redirect(`${appUrl}/auth/callback?${params}`);
  }

  @Post('complete-onboarding')
  @HttpCode(200)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Assign role after Google signup onboarding' })
  completeOnboarding(@CurrentUser('sub') userId: string, @Body('role') role: string) {
    return this.authService.completeGoogleSignup(userId, role);
  }

  // ── LinkedIn OAuth ────────────────────────────────────────
  @Get('linkedin')
  @Public()
  @UseGuards(LinkedInOAuthGuard)
  @ApiOperation({ summary: 'Initiate LinkedIn OAuth login' })
  linkedinAuth() {}

  @Get('linkedin/callback')
  @Public()
  @UseGuards(LinkedInOAuthGuard)
  @ApiOperation({ summary: 'LinkedIn OAuth callback' })
  async linkedinCallback(@Req() req: any, @Res({ passthrough: true }) res: Response, @Ip() ip: string) {
    const tokens = await this.authService.linkedinLogin(req.user, ip);
    const appUrl  = this.config.get('APP_URL', 'https://app.nextroof.co.uk');
    const params  = new URLSearchParams({
      accessToken:  tokens.accessToken,
      refreshToken: tokens.refreshToken,
      method:       'linkedin',
    });
    res.redirect(`${appUrl}/auth/callback?${params}`);
  }

  // ── Facebook OAuth ────────────────────────────────────────
  @Get('facebook')
  @Public()
  @UseGuards(FacebookOAuthGuard)
  @ApiOperation({ summary: 'Initiate Facebook OAuth login' })
  facebookAuth() {}

  @Get('facebook/callback')
  @Public()
  @UseGuards(FacebookOAuthGuard)
  @ApiOperation({ summary: 'Facebook OAuth callback' })
  async facebookCallback(@Req() req: any, @Res({ passthrough: true }) res: Response, @Ip() ip: string) {
    const tokens = await this.authService.facebookLogin(req.user, ip);
    const appUrl  = this.config.get('APP_URL', 'https://app.nextroof.co.uk');
    const params  = new URLSearchParams({
      accessToken:  tokens.accessToken,
      refreshToken: tokens.refreshToken,
      method:       'facebook',
    });
    res.redirect(`${appUrl}/auth/callback?${params}`);
  }

  // ── LinkedIn Posting ──────────────────────────────────────
  @Post('linkedin/post')
  @ApiBearerAuth()
  @HttpCode(201)
  @ApiOperation({ summary: 'Publish a post to LinkedIn from the authenticated user\'s profile' })
  async postToLinkedIn(
    @CurrentUser('sub') userId: string,
    @Body() body: { text: string; url?: string; imageUrl?: string },
  ) {
    return this.authService.postToLinkedIn(userId, body);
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

  // ── Set password (for OAuth users) ────────────────────────
  @Post('set-password')
  @ApiBearerAuth()
  @HttpCode(200)
  @ApiOperation({ summary: 'Set a password for OAuth-created accounts that have none' })
  setPassword(
    @CurrentUser('sub') userId: string,
    @Body() body: { password: string },
  ) {
    return this.authService.setPassword(userId, body.password);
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

  // ── AI Usage Stats ──────────────────────────────────────
  @Get('ai-usage')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current AI usage stats (rate limits and spending)' })
  async getAiUsage(@CurrentUser('sub') userId: string) {
    return this.authService.getAiUsageStats(userId);
  }
}
