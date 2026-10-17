// ============================================================
// NextRoof — Auth Service
// backend/src/auth/auth.service.ts
// ============================================================
import {
  Injectable, UnauthorizedException, ForbiddenException,
  ConflictException, BadRequestException, NotFoundException, Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import * as speakeasy from 'speakeasy';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { AuditService } from '../common/services/audit.service';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { RegionService } from '../region/region.service';
import { EntitlementService } from '../billing/entitlement.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Agency, User, RefreshToken } from '../common/entities/entities';
import { Wallet } from '../payments/payments.entities';

export interface JwtPayload {
  sub: string;           // user.id
  agencyId: string;
  role: string;
  regionCode: string;
  currency: string;
  sessionId: string;
  iat?: number;
  exp?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user?: any;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly ACCESS_TTL = 15 * 60;        // 15 min
  private readonly REFRESH_TTL = 7 * 24 * 3600; // 7 days
  private readonly MAX_LOGIN_ATTEMPTS = 5;
  private readonly LOCKOUT_TTL = 15 * 60;        // 15 min

  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(RefreshToken) private tokens: Repository<RefreshToken>,
    @InjectRepository(Agency) private agencies: Repository<Agency>,
    @InjectRedis() private redis: Redis,
    private jwt: JwtService,
    private config: ConfigService,
    private audit: AuditService,
    private kafka: KafkaProducerService,
    private region: RegionService,
    private dataSource: DataSource,
    private notifications: NotificationsService,
    private readonly entitlement: EntitlementService,
  ) {}

  // ── Platform flags helper ────────────────────────────────
  private async getPlatformFlags(): Promise<{ maintenanceMode: boolean; registrationOpen: boolean; mfaRequired: boolean }> {
    const defaults = { maintenanceMode: false, registrationOpen: true, mfaRequired: false };
    try {
      const row = await this.dataSource.query(`SELECT value FROM auth.platform_config WHERE key='flags'`);
      if (row?.[0]?.value) return { ...defaults, ...row[0].value };
    } catch { /* table may not exist */ }
    const cached = await this.redis.get('admin:platform_config_flags').catch(() => null);
    if (cached) return { ...defaults, ...JSON.parse(cached) };
    return defaults;
  }

  // ── Registration ─────────────────────────────────────────
  async register(dto: RegisterDto, ipAddress: string): Promise<TokenPair> {
    const { email, password, role, agencyId, regionCode } = dto;

    // Platform-level: check if registration is open
    const flags = await this.getPlatformFlags();
    if (!flags.registrationOpen) {
      throw new ForbiddenException('Registration is currently closed. Please contact support.');
    }

    // Check for existing account
    const existing = await this.users.findOne({ where: { email } });
    if (existing) throw new ConflictException('Email already registered');

    // SECURITY: Strip privileged roles from public registration.
    // Only the seed script or an authenticated super_admin can create admin accounts.
    const PUBLIC_ROLES = ['agent', 'tenant', 'landlord', 'buyer', 'contractor', 'investor'];
    const safeRole = PUBLIC_ROLES.includes(role) ? role : 'tenant';

    // Validate region
    const profile = await this.region.getProfile(regionCode || 'GB');

    // Hash password with Argon2id
    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Auto-create personal agency for self-service users who didn't provide one
      let effectiveAgencyId = agencyId;
      if (!effectiveAgencyId) {
        const agencySlug = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
        const personalAgency = await queryRunner.manager.save(
          queryRunner.manager.create(Agency, {
            name:   `${email}'s Account`,
            slug:   agencySlug,
            plan:   'starter' as any,
            status: 'active',
            settings: { autoCreated: true },
          }),
        );
        effectiveAgencyId = personalAgency.id;
      }

      const user = await queryRunner.manager.save(User, {
        email: email.toLowerCase().trim(),
        passwordHash,
        role: safeRole,
        agencyId: effectiveAgencyId,
        regionCode: regionCode || 'GB',
        locale: profile.locale,
        preferredCurrency: profile.currency,
        firstName: dto.firstName,
        lastName:  dto.lastName,
        phone:     dto.phone ?? null,
      });

      // Create wallet automatically and link it back to the user
      const wallet = await queryRunner.manager.save(Wallet, {
        ownerId: user.id,
        ownerType: safeRole === 'contractor' ? 'contractor' :
                   safeRole === 'landlord' ? 'landlord' :
                   safeRole === 'agent' ? 'agency' : 'tenant',
        ownerEmail: user.email,
        agencyId: effectiveAgencyId,
        currency: profile.currency,
        regionCode: regionCode || 'GB',
        ledgerRef: crypto.randomUUID(),
      });
      if (wallet.id) {
        user.walletId = wallet.id;
        await queryRunner.manager.save(User, user);
      }

      await queryRunner.commitTransaction();

      // Auto-start a free trial so plan gating works immediately for new agencies.
      await this.entitlement
        .startTrial(effectiveAgencyId, regionCode || 'GB')
        .catch((e) => this.logger.warn(`startTrial failed for ${effectiveAgencyId}: ${(e as Error)?.message}`));

      // Emit event
      await this.kafka.emit('auth.user.registered', {
        userId: user.id,
        email: user.email,
        role: user.role,
        regionCode: user.regionCode,
      });

      await this.audit.log({
        userId: user.id,
        ipAddress,
        action: 'USER_REGISTERED', resource: 'user', resourceId: user.id,
        region: user.regionCode,
      });

      return this.generateTokenPair(user);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  // ── Login ─────────────────────────────────────────────────
  async login(dto: LoginDto, ipAddress: string): Promise<TokenPair | MfaChallengeResponse> {
    const { email, password, mfaCode } = dto;
    const lockKey = `auth:lock:${email}`;
    const attemptsKey = `auth:attempts:${email}`;

    // Check lockout
    const locked = await this.redis.get(lockKey);
    if (locked) {
      throw new UnauthorizedException('Account temporarily locked. Try again in 15 minutes.');
    }

    // Platform-level: maintenance mode blocks all logins
    const flags = await this.getPlatformFlags();
    if (flags.maintenanceMode) {
      throw new ForbiddenException('Platform is currently in maintenance mode. Please try again later.');
    }

    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.toLowerCase() })
      .andWhere('user.isActive = :isActive', { isActive: true })
      .getOne();

    if (!user || !user.passwordHash) {
      await this.redis.incr(attemptsKey);
      await this.redis.expire(attemptsKey, this.LOCKOUT_TTL);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      const attempts = await this.redis.incr(attemptsKey);
      if (Number(attempts) >= this.MAX_LOGIN_ATTEMPTS) {
        await this.redis.setex(lockKey, this.LOCKOUT_TTL, '1');
        await this.audit.log({
          userId: user.id,
          ipAddress,
          action: 'ACCOUNT_LOCKED', resource: 'user', resourceId: user.id,
        });
      }
      throw new UnauthorizedException('Invalid credentials');
    }

    // Clear failed attempts
    await this.redis.del(attemptsKey);

    // MFA check — per-user OR platform-wide
    if (user.mfaEnabled) {
      if (!mfaCode) {
        // Issue challenge token (short-lived)
        const challengeToken = crypto.randomBytes(32).toString('hex');
        await this.redis.setex(`auth:mfa:${challengeToken}`, 300, user.id);
        return { requiresMfa: true, challengeToken };
      }
      const secret = this.decrypt(user.mfaSecret);
      const mfaValid = authenticator.verify({ token: mfaCode, secret });
      if (!mfaValid) throw new UnauthorizedException('Invalid MFA code');
    } else if (flags.mfaRequired) {
      // Platform enforces MFA but user hasn't enrolled — let them in but flag it
      // The frontend will redirect to MFA setup
      // (user object returned below will include mfaSetupRequired: true)
    }

    // Update login meta
    await this.users.update(user.id, {
      lastLoginAt: new Date(),
      lastLoginIp: ipAddress,
      loginCount: () => 'loginCount + 1',
    } as unknown as any);

    await this.audit.log({
      userId: user.id,
      ipAddress,
      action: 'LOGIN', resource: 'user', resourceId: user.id,
    });

    await this.kafka.emit('auth.user.logged_in', {
      userId: user.id, regionCode: user.regionCode, ip: ipAddress,
    });

    const tokens = await this.generateTokenPair(user);
    return {
      ...tokens,
      ...(flags.mfaRequired && !user.mfaEnabled ? { mfaSetupRequired: true } : {}),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        agencyId: user.agencyId,
        regionCode: user.regionCode,
        walletId: user.walletId,
        avatarUrl: user.avatarUrl,
        preferences: user.preferences ?? {},
      },
    };
  }

  // ── Token Refresh ─────────────────────────────────────────
  async refreshTokens(refreshToken: string, ipAddress: string): Promise<TokenPair> {
    let payload: JwtPayload;
    try {
      payload = this.jwt.verify(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.tokens.findOne({
      where: { tokenHash, userId: payload.sub },
    });

    if (!stored || stored.revokedAt || new Date() > stored.expiresAt) {
      // Possible token theft — revoke all sessions
      if (stored) {
        await this.revokeAllSessions(payload.sub);
        this.logger.warn(`Possible token theft for user ${payload.sub}`);
      }
      throw new UnauthorizedException('Refresh token invalid or expired');
    }

    // Rotate refresh token
    await this.tokens.update(stored.id, { revokedAt: new Date() });

    const user = await this.users.findOne({ where: { id: payload.sub, isActive: true } });
    if (!user) throw new UnauthorizedException('User not found');

    return this.generateTokenPair(user);
  }

  // ── Logout ────────────────────────────────────────────────
  async logout(userId: string, sessionId: string): Promise<void> {
    await this.tokens.update({ userId, sessionId } as any, { revokedAt: new Date() });
    await this.redis.del(`auth:session:${sessionId}`);
  }

  // ── MFA Setup ─────────────────────────────────────────────
  async setupMfa(userId: string): Promise<{ secret: string; qrCodeUrl: string }> {
    const user = await this.users.findOne({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const otpAuthUrl = authenticator.keyuri(user.email, 'NextRoof', secret);
    // Store encrypted secret (not yet enabled)
    await this.users.update(userId, { mfaSecret: this.encrypt(secret) });
    const qrCodeUrl = await QRCode.toDataURL(otpAuthUrl);
    return { secret, qrCodeUrl };
  }

  async confirmMfa(userId: string, code: string): Promise<void> {
    const user = await this.users.createQueryBuilder('user')
      .addSelect('user.mfaSecret')
      .where('user.id = :id', { id: userId })
      .getOne();
    const secret = this.decrypt(user.mfaSecret);
    const valid = authenticator.verify({ token: code, secret });
    if (!valid) throw new BadRequestException('Invalid MFA code');
    await this.users.update(userId, { mfaEnabled: true });
  }

  async disableMfa(userId: string, code: string): Promise<void> {
    const user = await this.users.createQueryBuilder('user')
      .addSelect('user.mfaSecret')
      .where('user.id = :id', { id: userId })
      .getOne();
    if (user.mfaSecret) {
      const valid = authenticator.verify({ token: code, secret: this.decrypt(user.mfaSecret) });
      if (!valid) throw new BadRequestException('Invalid MFA code');
    }
    await this.users.update(userId, { mfaEnabled: false, mfaSecret: null });
  }

  // ── Validate JWT ──────────────────────────────────────────
  async validateToken(token: string): Promise<JwtPayload> {
    try {
      const payload = this.jwt.verify<JwtPayload>(token, {
        secret: this.config.get('JWT_SECRET'),
      });
      // Check session not revoked in Redis
      const revoked = await this.redis.get(`auth:revoked:${payload.sessionId}`);
      if (revoked) throw new UnauthorizedException('Session revoked');
      return payload;
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
  }

  // ── Permission Check ──────────────────────────────────────
  checkPermission(role: string, action: string): boolean {
    const PERMISSIONS: Record<string, string[]> = {
      super_admin: ['*'],
      admin: ['crm.*', 'properties.*', 'payments.*', 'tenancies.*',
               'contracts.*', 'contractors.*', 'reports.*', 'users.*'],
      agent: ['crm.*', 'properties.*', 'tenancies.read', 'contracts.read',
              'communications.*', 'viewings.*'],
      landlord: ['properties.own.*', 'tenancies.own.*', 'contracts.own.read',
                 'payments.own.*', 'maintenance.own.*'],
      tenant: ['properties.search', 'properties.read', 'viewings.book',
               'offers.submit', 'contracts.own.sign', 'payments.own.*',
               'maintenance.own.*', 'portal.*'],
      contractor: ['jobs.own.*', 'invoices.own.*', 'payments.own.*'],
      partner: ['api.read', 'webhooks.*'],
    };

    const rolePerms = PERMISSIONS[role] || [];
    if (rolePerms.includes('*')) return true;
    return rolePerms.some(p => {
      if (p.endsWith('.*')) return action.startsWith(p.slice(0, -2));
      return p === action;
    });
  }

  // ── HMRC OAuth helper ───────────────────────────────────
  async generateTokensForUserId(userId: string): Promise<TokenPair> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    return this.generateTokenPair(user);
  }

  // ── Private Helpers ───────────────────────────────────────
  private async generateTokenPair(user: any): Promise<TokenPair> {
    const sessionId = crypto.randomUUID();
    const currency = user.preferredCurrency
      ?? user.preferences?.currency
      ?? this.getCurrencyForRegion(user.regionCode);
    const payload: JwtPayload = {
      sub: user.id,
      agencyId: user.agencyId,
      role: user.role,
      regionCode: user.regionCode,
      currency,
      sessionId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_SECRET'),
        expiresIn: this.ACCESS_TTL,
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.REFRESH_TTL,
      }),
    ]);

    // Store refresh token hash
    await this.tokens.save({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      sessionId,
      expiresAt: new Date(Date.now() + this.REFRESH_TTL * 1000),
    });

    return { accessToken, refreshToken, expiresIn: this.ACCESS_TTL };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private encrypt(text: string): string {
    const key = Buffer.from(this.config.get('ENCRYPTION_KEY'), 'hex');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return iv.toString('hex') + ':' + tag.toString('hex') + ':' + enc.toString('hex');
  }

  private decrypt(encrypted: string): string {
    const key = Buffer.from(this.config.get('ENCRYPTION_KEY'), 'hex');
    const [ivHex, tagHex, dataHex] = encrypted.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  }

  private async revokeAllSessions(userId: string): Promise<void> {
    await this.tokens.update({ userId }, { revokedAt: new Date() });
  }

  // ── Compute currency from region ────────────────────
  private getCurrencyForRegion(regionCode: string): string {
    const defaults: Record<string, string> = {
      GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
      US: 'USD', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR',
      SG: 'SGD', HK: 'HKD', IN: 'INR', JP: 'JPY', KR: 'KRW', CA: 'CAD',
      AU: 'AUD', MY: 'MYR', ID: 'IDR', TH: 'THB', PH: 'PHP',
    };
    return defaults[regionCode?.toUpperCase()] ?? 'GBP';
  }

  // ── Change password ──────────────────────────────────────
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.users.findOne({
      where: { id: userId } as any,
      select: ['id', 'passwordHash'] as any,
    });
    if (!user) throw new UnauthorizedException('User not found');

    const valid = await argon2.verify((user as any).passwordHash, currentPassword);
    if (!valid) throw new UnauthorizedException('Current password is incorrect');

    if (newPassword.length < 8) throw new BadRequestException('Password must be at least 8 characters');

    const newHash = await argon2.hash(newPassword);
    await this.users.update(userId, { passwordHash: newHash } as any);
    await this.redis.lpush(`audit:pw_changes:${userId}`, JSON.stringify({ at: new Date(), ip: 'api' }));
    await this.kafka.emit('auth.password.changed', { userId });
  }

  // ── Set password (for OAuth users without one) ──────────
  async setPassword(userId: string, newPassword: string): Promise<{ message: string }> {
    const user = await this.users.findOne({
      where: { id: userId } as any,
      select: ['id', 'passwordHash'] as any,
    });
    if (!user) throw new NotFoundException('User not found');

    if ((user as any).passwordHash && (user as any).passwordHash.length > 0) {
      throw new BadRequestException('Account already has a password. Use change-password instead.');
    }

    if (newPassword.length < 8) throw new BadRequestException('Password must be at least 8 characters');

    const passwordHash = await argon2.hash(newPassword);
    await this.users.update(userId, { passwordHash } as any);
    await this.redis.lpush(`audit:pw_changes:${userId}`, JSON.stringify({ at: new Date(), ip: 'api', action: 'set_password' }));
    await this.kafka.emit('auth.password.set', { userId });

    return { message: 'Password set successfully. You can now login with email and password.' };
  }

  // ── Forgot password (request reset link) ─────────────────
  async requestPasswordReset(email: string, ipAddress: string): Promise<{ message: string }> {
    const user = await this.users.findOne({ where: { email: email.toLowerCase().trim() } });

    // Always respond with the same message to avoid user enumeration
    if (!user) {
      this.logger.warn(`Password reset requested for unknown email: ${email}`);
      return { message: 'If an account exists for that email, a reset link has been sent.' };
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const ttlSeconds = 60 * 60; // 1 hour
    await this.redis.setex(`auth:reset:${tokenHash}`, ttlSeconds, user.id);

    const appUrl = (this.config.get('FRONTEND_URL') ?? this.config.get('APP_URL') ?? 'https://nextroof.co.uk').replace(/\/+$/, '');
    const resetUrl = `${appUrl}/reset-password?token=${token}`;

    await this.notifications.send({
      userId: user.id,
      type: 'password_reset',
      title: 'Reset your NextRoof password',
      body: `We received a request to reset the password for ${user.email}. Use the link below (valid for 1 hour):\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
      channels: ['email'],
      priority: 'high',
      data: { resetUrl },
    });

    await this.kafka.emit('auth.password.reset_requested', { userId: user.id });
    await this.audit.log({
      userId: user.id, ipAddress, action: 'PASSWORD_RESET_REQUESTED', resource: 'user', resourceId: user.id,
    });

    return { message: 'If an account exists for that email, a reset link has been sent.' };
  }

  // ── Validate password reset token ─────────────────────────
  async validatePasswordResetToken(token: string): Promise<{ valid: boolean }> {
    if (!token) return { valid: false };
    const userId = await this.redis.get(`auth:reset:${this.hashToken(token)}`);
    return { valid: !!userId };
  }

  // ── Complete password reset ───────────────────────────────
  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    if (!token) throw new BadRequestException('Reset token is required');

    const tokenHash = this.hashToken(token);
    const userId = await this.redis.get(`auth:reset:${tokenHash}`);
    if (!userId) throw new BadRequestException('Reset link is invalid or has expired');

    if (newPassword.length < 12) {
      throw new BadRequestException('Password must be at least 12 characters');
    }
    if (!/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      throw new BadRequestException('Password must include an uppercase letter and a number');
    }

    const newHash = await argon2.hash(newPassword);
    await this.users.update(userId, { passwordHash: newHash } as any);

    // Invalidate the token and revoke existing sessions for security
    await this.redis.del(`auth:reset:${tokenHash}`);
    await this.redis.lpush(`audit:pw_changes:${userId}`, JSON.stringify({ at: new Date(), ip: 'reset-flow' }));
    await this.revokeAllSessions(userId);

    await this.kafka.emit('auth.password.reset_completed', { userId });
    return { message: 'Password updated successfully' };
  }

  // ── List active sessions ──────────────────────────────────
  async getActiveSessions(userId: string): Promise<any[]> {
    const sessions = await this.tokens.find({
      where: { userId, revokedAt: null as any } as any,
      order: { createdAt: 'DESC' } as any,
      take: 20,
    });
    return sessions.map((s: any) => ({
      id:        s.id,
      jti:       s.jti,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      isCurrent: false, // populated by controller from JWT
    }));
  }

  // ── Revoke single session ────────────────────────────────
  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await this.tokens.findOne({
      where: { id: sessionId, userId } as any,
    });
    if (!session) throw new NotFoundException('Session not found');
    await this.tokens.update(sessionId, { revokedAt: new Date() } as any);
    await this.redis.setex(`token:blacklist:${(session as any).jti}`, 86400 * 7, '1');
  }

  // ── Revoke all sessions except current ───────────────────
  async revokeAllOtherSessions(userId: string, currentJti: string): Promise<void> {
    const sessions = await this.tokens.find({
      where: { userId, revokedAt: null as any } as any,
    });
    for (const s of sessions) {
      if ((s as any).jti === currentJti) continue;
      await this.tokens.update((s as any).id, { revokedAt: new Date() } as any);
      await this.redis.setex(`token:blacklist:${(s as any).jti}`, 86400 * 7, '1');
    }
  }

  // ── Google OAuth — find or create user ───────────────────
  async validateGoogleUser(googleProfile: {
    googleId: string; email: string;
    firstName?: string; lastName?: string; avatarUrl?: string;
  }): Promise<any> {
    const { googleId, email, firstName, lastName, avatarUrl } = googleProfile;

    // 1. Check if user with this email exists
    let user = await this.users.findOne({ where: { email } });

    if (user) {
      // Update google ID if not set, refresh avatar
      const updates: Record<string, unknown> = {};
      if (!(user as unknown as Record<string, unknown>).googleId) updates.googleId = googleId;
      if (avatarUrl && !(user as unknown as Record<string, unknown>).avatarUrl) updates.avatarUrl = avatarUrl;
      if (Object.keys(updates).length) await this.users.update(user.id, updates);
      return user;
    }

    // 2. New user — determine agency or create personal account
    // Create a personal agency for individual sign-ups via Google
    const agencySlug = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;

    const agency = await this.agencies.save(
      this.agencies.create({
        name:   firstName ? `${firstName}${lastName ? ' ' + lastName : ''}'s Account` : email,
        slug:   agencySlug,
        plan:   'starter' as any,
        status: 'active',
        settings: { googleSignup: true },
      }),
    );

    await this.entitlement.startTrial(agency.id, 'GB').catch(() => null);

    user = await this.users.save(
      this.users.create({
        agencyId:     agency.id,
        email,
        passwordHash: '',
        role:         'pending',
        firstName:    firstName ?? '',
        lastName:     lastName ?? '',
        avatarUrl:    avatarUrl ?? null,
        status:       'active',
      }),
    );

    await this.kafka.emit('user.registered', {
      userId: user.id, agencyId: agency.id, email, method: 'google',
    });

    return user;
  }

  async googleLogin(googleUser: { googleId: string; email: string; firstName?: string; lastName?: string; avatarUrl?: string }, ipAddress: string): Promise<TokenPair> {
    const user = await this.validateGoogleUser({
      googleId:  googleUser.googleId,
      email:     googleUser.email,
      firstName: googleUser.firstName,
      lastName:  googleUser.lastName,
      avatarUrl: googleUser.avatarUrl,
    });

    // Update last login
    await this.users.update(user.id, { lastLoginAt: new Date(), lastLoginIp: ipAddress });
    await this.redis.lpush(`audit:logins:${user.id}`, JSON.stringify({ ip: ipAddress, method: 'google', at: new Date() }));
    await this.redis.ltrim(`audit:logins:${user.id}`, 0, 49);

    return this.generateTokenPair(user);
  }

  // ── LinkedIn OAuth — find or create user ───────────────────
  async validateLinkedInUser(linkedinProfile: {
    linkedinId: string; email: string;
    firstName?: string; lastName?: string; avatarUrl?: string;
    accessToken?: string; refreshToken?: string;
  }): Promise<any> {
    const { linkedinId, email, firstName, lastName, avatarUrl, accessToken, refreshToken } = linkedinProfile;

    // 1. Check if user with this email exists
    let user = await this.users.findOne({ where: { email } });

    if (user) {
      const updates: Record<string, unknown> = {};
      if (!(user as unknown as Record<string, unknown>).linkedinId) updates.linkedinId = linkedinId;
      if (accessToken) updates.linkedinAccessToken = accessToken;
      if (refreshToken) updates.linkedinRefreshToken = refreshToken;
      if (avatarUrl && !(user as unknown as Record<string, unknown>).avatarUrl) updates.avatarUrl = avatarUrl;
      if (Object.keys(updates).length) await this.users.update(user.id, updates);
      return user;
    }

    // 2. New user — create personal agency + account (same pattern as Google)
    const agencySlug = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;

    const agency = await this.agencies.save(
      this.agencies.create({
        name:   firstName ? `${firstName}${lastName ? ' ' + lastName : ''}'s Account` : email,
        slug:   agencySlug,
        plan:   'starter' as any,
        status: 'active',
        settings: { linkedinSignup: true },
      }),
    );

    await this.entitlement.startTrial(agency.id, 'GB').catch(() => null);

    user = await this.users.save(
      this.users.create({
        agencyId:              agency.id,
        email,
        passwordHash:          '',
        role:                  'pending',
        firstName:             firstName ?? '',
        lastName:              lastName ?? '',
        avatarUrl:             avatarUrl ?? null,
        linkedinId,
        linkedinAccessToken:   accessToken ?? null,
        linkedinRefreshToken:  refreshToken ?? null,
        status:                'active',
      }),
    );

    await this.kafka.emit('user.registered', {
      userId: user.id, agencyId: agency.id, email, method: 'linkedin',
    });

    return user;
  }

  async linkedinLogin(linkedinUser: {
    linkedinId: string; email: string; firstName?: string; lastName?: string;
    avatarUrl?: string; accessToken?: string; refreshToken?: string;
  }, ipAddress: string): Promise<TokenPair> {
    const user = await this.validateLinkedInUser({
      linkedinId:  linkedinUser.linkedinId,
      email:       linkedinUser.email,
      firstName:   linkedinUser.firstName,
      lastName:    linkedinUser.lastName,
      avatarUrl:   linkedinUser.avatarUrl,
      accessToken: linkedinUser.accessToken,
      refreshToken: linkedinUser.refreshToken,
    });

    // Update last login
    await this.users.update(user.id, { lastLoginAt: new Date(), lastLoginIp: ipAddress });
    await this.redis.lpush(`audit:logins:${user.id}`, JSON.stringify({ ip: ipAddress, method: 'linkedin', at: new Date() }));
    await this.redis.ltrim(`audit:logins:${user.id}`, 0, 49);

    return this.generateTokenPair(user);
  }

  // ── Facebook OAuth — find or create user ───────────────────
  async validateFacebookUser(facebookProfile: {
    facebookId: string; email: string;
    firstName?: string; lastName?: string; avatarUrl?: string;
  }): Promise<any> {
    const { facebookId, email, firstName, lastName, avatarUrl } = facebookProfile;

    // 1. Check if user with this email exists
    let user = await this.users.findOne({ where: { email } });

    if (user) {
      const updates: Record<string, unknown> = {};
      if (!(user as unknown as Record<string, unknown>).facebookId) updates.facebookId = facebookId;
      if (avatarUrl && !(user as unknown as Record<string, unknown>).avatarUrl) updates.avatarUrl = avatarUrl;
      if (Object.keys(updates).length) await this.users.update(user.id, updates);
      return user;
    }

    // 2. New user — create personal agency + account (same pattern as Google)
    const agencySlug = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;

    const agency = await this.agencies.save(
      this.agencies.create({
        name:   firstName ? `${firstName}${lastName ? ' ' + lastName : ''}'s Account` : email,
        slug:   agencySlug,
        plan:   'starter' as any,
        status: 'active',
        settings: { facebookSignup: true },
      }),
    );

    await this.entitlement.startTrial(agency.id, 'GB').catch(() => null);

    user = await this.users.save(
      this.users.create({
        agencyId:     agency.id,
        email,
        passwordHash: '',
        role:         'pending',
        firstName:    firstName ?? '',
        lastName:     lastName ?? '',
        facebookId,
        avatarUrl,
        status:       'active',
      }),
    );

    return user;
  }

  async facebookLogin(facebookUser: {
    facebookId: string; email: string; firstName?: string; lastName?: string;
    avatarUrl?: string; accessToken?: string;
  }, ipAddress: string): Promise<TokenPair> {
    const user = await this.validateFacebookUser({
      facebookId: facebookUser.facebookId,
      email:      facebookUser.email,
      firstName:  facebookUser.firstName,
      lastName:   facebookUser.lastName,
      avatarUrl:  facebookUser.avatarUrl,
    });

    // Update last login
    await this.users.update(user.id, { lastLoginAt: new Date(), lastLoginIp: ipAddress });
    await this.redis.lpush(`audit:logins:${user.id}`, JSON.stringify({ ip: ipAddress, method: 'facebook', at: new Date() }));
    await this.redis.ltrim(`audit:logins:${user.id}`, 0, 49);

    return this.generateTokenPair(user);
  }

  // ── LinkedIn Posting ───────────────────────────────────────
  async postToLinkedIn(
    userId: string,
    body: { text: string; url?: string; imageUrl?: string },
  ): Promise<{ id: string; status: string }> {
    const { default: axios } = await import('axios');

    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const accessToken = (user as any).linkedinAccessToken;
    if (!accessToken) {
      throw new BadRequestException(
        'LinkedIn access token not found. Please re-login with LinkedIn to grant posting permissions.',
      );
    }

    // 1. Get the user's LinkedIn person URN
    const profileRes = await axios.get('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const personUrn = `urn:li:person:${profileRes.data.sub}`;

    // 2. Build the share payload
    const shareBody: Record<string, any> = {
      author: personUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: body.text },
          shareMediaCategory: 'NONE',
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    // Attach a URL if provided
    if (body.url) {
      shareBody.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory = 'ARTICLE';
      shareBody.specificContent['com.linkedin.ugc.ShareContent'].media = [{
        status: 'READY',
        originalUrl: body.url,
        ...(body.imageUrl ? { thumbnail: body.imageUrl } : {}),
      }];
    }

    // 3. Post to LinkedIn
    const postRes = await axios.post(
      'https://api.linkedin.com/v2/ugcPosts',
      shareBody,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
      },
    );

    await this.kafka.emit('linkedin.posted', {
      userId,
      postId: postRes.data.id,
      textPreview: body.text.substring(0, 100),
    });

    return { id: postRes.data.id, status: 'published' };
  }

  /** Post-Google-signup onboarding: assign the role the user registered for.
   *  The JWT embeds the role, so we re-issue a fresh token pair so the new
   *  role takes effect immediately. */
  async completeGoogleSignup(userId: string, role: string): Promise<TokenPair> {
    const PUBLIC_ROLES = ['agent', 'tenant', 'landlord', 'buyer', 'contractor', 'investor'];
    if (!PUBLIC_ROLES.includes(role)) throw new BadRequestException(`Invalid role: ${role}`);

    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    await this.users.update({ id: userId }, { role });
    const updated = await this.users.findOne({ where: { id: userId } });
    if (!updated) throw new NotFoundException('User not found');

    await this.redis.lpush(`audit:onboarding:${userId}`, JSON.stringify({ role, at: new Date().toISOString() }));
    await this.redis.ltrim(`audit:onboarding:${userId}`, 0, 49);

    return this.generateTokenPair(updated);
  }
  // ── Stub methods referenced by controller ──────────────────
  async verifyMfaChallenge(challengeToken: string, totpCode: string): Promise<any> {
    const userId = await this.redis.get(`auth:mfa:${challengeToken}`);
    if (!userId) throw new UnauthorizedException('Invalid or expired MFA challenge');
    const user = await this.users.findOne({ where: { id: userId }, select: ['id','mfaSecret','mfaEnabled'] });
    if (!user?.mfaEnabled || !user.mfaSecret) throw new UnauthorizedException('MFA not enabled');
    const secret = this.decrypt(user.mfaSecret);
    const valid = authenticator.check(totpCode, secret);
    if (!valid) throw new UnauthorizedException('Invalid TOTP code');
    await this.redis.del(`auth:mfa:${challengeToken}`);
    return this.generateTokenPair(user);
  }

  async logoutSession(userId: string, jti: string): Promise<void> {
    if (jti) await this.redis.setex(`revoked:${jti}`, 3600, '1');
    await this.refreshTokens_revoke(userId);
  }

  private async refreshTokens_revoke(userId: string): Promise<void> {
    await this.tokens.update({ userId, isUsed: false } as any, { isUsed: true } as any);
  }

  async updateProfile(userId: string, dto: Record<string, any>) {
    const allowed = ['firstName', 'lastName', 'phone', 'avatarUrl', 'preferences', 'regionCode'];
    const updates: Record<string, any> = {};
    for (const key of allowed) if (dto[key] !== undefined) updates[key] = dto[key];
    await this.users.update({ id: userId }, updates).catch(() => null);
    const user = await this.users.findOne({ where: { id: userId } }).catch(() => null);
    return user ?? { id: userId, ...updates };
  }

  async getProfile(userId: string) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      agencyId: user.agencyId,
      regionCode: user.regionCode,
      walletId: user.walletId,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      preferences: user.preferences ?? {},
      status: user.status,
      mfaEnabled: !!user.mfaEnabled,
    };
  }

  async findUserByEmail(email: string): Promise<{ results: any[]; total: number }> {
    if (!email?.trim()) return { results: [], total: 0 };
    const user = await this.users.findOne({ where: { email: email.trim().toLowerCase() } });
    if (!user) return { results: [], total: 0 };
    return {
      results: [{
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        agencyId: user.agencyId,
        avatarUrl: user.avatarUrl,
        status: user.status,
      }],
      total: 1,
    };
  }

  async updatePreferences(userId: string, dto: { currency?: string }) {
    const user = await this.users.findOne({ where: { id: userId } }).catch(() => null);
    const existingPrefs = (user as any)?.preferences ?? {};
    const updates: Record<string, any> = {};
    if (dto.currency) {
      updates.preferences = { ...existingPrefs, currency: dto.currency };
      updates.preferredCurrency = dto.currency;
    }
    await this.users.update({ id: userId }, updates).catch(() => null);
    const updated = await this.users.findOne({ where: { id: userId } }).catch(() => null);
    return updated ?? { id: userId, ...dto };
  }

  // ── AI Usage Stats ──────────────────────────────────────
  async getAiUsageStats(userId: string) {
    const now = Date.now();
    const minuteKey = `ai:rate:${userId}:${Math.floor(now / 60000)}`;
    const dayKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 10)}`;
    const monthKey = `ai:spend:${userId}:${new Date().toISOString().slice(0, 7)}`;

    const [rateCount, dailySpend, monthlySpend] = await Promise.all([
      this.redis.get(minuteKey),
      this.redis.get(dayKey),
      this.redis.get(monthKey),
    ]);

    return {
      requestsThisMinute: Number(rateCount) || 0,
      rateLimitPerMinute: 10,
      dailySpend: Number(dailySpend) || 0,
      dailySpendCap: 5.00,
      monthlySpend: Number(monthlySpend) || 0,
      monthlySpendCap: 50.00,
    };
  }
}

// ============================================================
// backend/src/auth/auth.controller.ts
// ============================================================
/*
@Controller('auth')
@ApiTags('Auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register new user' })
  async register(@Body() dto: RegisterDto, @Ip() ip: string) {
    return this.auth.register(dto, ip);
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(@Body() dto: LoginDto, @Ip() ip: string) {
    return this.auth.login(dto, ip);
  }

  @Post('refresh')
  async refresh(@Body('refreshToken') token: string, @Ip() ip: string) {
    return this.auth.refreshTokens(token, ip);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: JwtPayload) {
    return this.auth.logout(user.sub, user.sessionId);
  }

  @Post('mfa/setup')
  @UseGuards(JwtAuthGuard)
  async setupMfa(@CurrentUser() user: JwtPayload) {
    return this.auth.setupMfa(user.sub);
  }

  @Post('mfa/confirm')
  @UseGuards(JwtAuthGuard)
  async confirmMfa(@CurrentUser() user: JwtPayload, @Body('code') code: string) {
    return this.auth.confirmMfa(user.sub, code);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: JwtPayload) {
    return { userId: user.sub, role: user.role, agencyId: user.agencyId };
  }
}
*/

export interface RegisterDto {
  email: string;
  password: string;
  role?: string;
  agencyId?: string;
  regionCode?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface LoginDto {
  email: string;
  password: string;
  mfaCode?: string;
}

export interface MfaChallengeResponse {
  requiresMfa: boolean;
  challengeToken: string;
}
