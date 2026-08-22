import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, createHash } from 'crypto';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { HmrcToken } from './hmrc-auth.entity';
import { HmrcClientService } from './hmrc-client.service';

const SCOPES = [
  'openid',
  'profile',
  'email',
  'read:vat',
  'write:vat',
  'read:self-assessment',
  'write:self-assessment',
  'read:agent-authorisation',
  'write:agent-authorisation',
];

@Injectable()
export class HmrcAuthService {
  private readonly logger = new Logger(HmrcAuthService.name);

  constructor(
    @InjectRepository(HmrcToken) private tokenRepo: Repository<HmrcToken>,
    private hmrcClient: HmrcClientService,
    private config: ConfigService,
    @InjectRedis() private redis: Redis,
  ) {}

  async getAuthUrl(agencyId: string, userId: string): Promise<{ url: string; state: string }> {
    const nonce = randomBytes(16).toString('hex');
    const state = `${Buffer.from(agencyId).toString('base64url')}.${Buffer.from(userId).toString('base64url')}.${nonce}`;
    const redirectUri = this.config.get<string>('HMRC_REDIRECT_URI', 'https://api.nextroof.co.uk/api/v1/mtd/callback');

    const verifier = this.generateCodeVerifier();
    const challenge = this.generateCodeChallenge(verifier);

    await this.redis.setex(`mtd:hmrc:pkce:${state}`, 3600, verifier);

    const url = this.hmrcClient.buildAuthorizeUrl(SCOPES, state, redirectUri, challenge);
    this.logger.log(`HMRC auth URL generated for agency ${agencyId} user ${userId}`);
    return { url, state };
  }

  private decodeState(state: string): { agencyId: string; userId: string } {
    const parts = state.split('.');
    if (parts.length !== 3) {
      throw new UnauthorizedException('Invalid state parameter format');
    }
    try {
      const agencyId = Buffer.from(parts[0], 'base64url').toString('utf8');
      const userId = Buffer.from(parts[1], 'base64url').toString('utf8');
      if (!agencyId || !userId) throw new Error('empty');
      return { agencyId, userId };
    } catch {
      throw new UnauthorizedException('Invalid state parameter');
    }
  }

  async handleCallback(code: string, state: string): Promise<HmrcToken> {
    const { agencyId, userId } = this.decodeState(state);

    const redirectUri = this.config.get<string>('HMRC_REDIRECT_URI', 'https://api.nextroof.co.uk/api/v1/mtd/callback');

    const verifier = await this.redis.get(`mtd:hmrc:pkce:${state}`);
    await this.redis.del(`mtd:hmrc:pkce:${state}`);

    const tokenResponse = await this.hmrcClient.exchangeCodeForToken(code, redirectUri, verifier ?? undefined);

    const expiresAt = new Date(Date.now() + tokenResponse.expires_in * 1000);

    const existing = await this.tokenRepo.findOne({ where: { agencyId, userId } });
    if (existing) {
      await this.tokenRepo.update(existing.id, {
        accessToken: tokenResponse.access_token,
        refreshToken: tokenResponse.refresh_token,
        expiresAt,
        scope: tokenResponse.scope,
      });
      this.logger.log(`HMRC token updated for agency ${agencyId} user ${userId}`);
      return this.tokenRepo.findOne({ where: { id: existing.id } }) as Promise<HmrcToken>;
    }

    const token = await this.tokenRepo.save({
      agencyId,
      userId,
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      expiresAt,
      scope: tokenResponse.scope,
      environment: this.config.get<string>('HMRC_ENVIRONMENT', 'sandbox'),
    });

    this.logger.log(`HMRC token created for agency ${agencyId} user ${userId}`);
    return token;
  }

  async disconnect(agencyId: string, userId: string): Promise<void> {
    await this.tokenRepo.delete({ agencyId, userId });
    this.logger.log(`HMRC disconnected for agency ${agencyId} user ${userId}`);
  }

  async getConnectionStatus(agencyId: string, userId: string): Promise<{ connected: boolean; environment: string; expiresAt?: Date; scope?: string }> {
    const token = await this.tokenRepo.findOne({ where: { agencyId, userId } });
    if (!token) return { connected: false, environment: this.config.get('HMRC_ENVIRONMENT', 'sandbox') };

    const isExpired = token.expiresAt.getTime() < Date.now();
    return {
      connected: !isExpired,
      environment: token.environment,
      expiresAt: token.expiresAt,
      scope: token.scope,
    };
  }

  generateCodeVerifier(): string {
    return randomBytes(32).toString('base64url');
  }

  generateCodeChallenge(verifier: string): string {
    return createHash('sha256').update(verifier).digest('base64url');
  }
}
