import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { HmrcToken } from './hmrc-auth.entity';
import { HmrcFraudHeadersService } from './hmrc-fraud-headers.service';
import { Request } from 'express';

interface HmrcTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
}

@Injectable()
export class HmrcClientService {
  private readonly logger = new Logger(HmrcClientService.name);

  constructor(
    @InjectRepository(HmrcToken) private tokenRepo: Repository<HmrcToken>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private fraudHeaders: HmrcFraudHeadersService,
  ) {}

  private get clientId(): string {
    return this.config.get<string>('HMRC_CLIENT_ID') ?? '';
  }

  private get clientSecret(): string {
    return this.config.get<string>('HMRC_CLIENT_SECRET') ?? '';
  }

  private get environment(): string {
    return this.config.get<string>('HMRC_ENVIRONMENT', 'sandbox');
  }

  private get baseUrl(): string {
    return this.environment === 'production'
      ? 'https://api.service.hmrc.gov.uk'
      : 'https://test-api.service.hmrc.gov.uk';
  }

  private get authBaseUrl(): string {
    return this.environment === 'production'
      ? 'https://www.tax.service.gov.uk'
      : 'https://test-www.tax.service.gov.uk';
  }

  getAuthBaseUrl(): string {
    return this.authBaseUrl;
  }

  getApiBaseUrl(): string {
    return this.baseUrl;
  }

  getClientId(): string {
    return this.clientId;
  }

  buildAuthorizeUrl(scopes: string[], state: string, redirectUri: string, codeChallenge?: string): string {
    if (!this.clientId) {
      this.logger.error('HMRC_CLIENT_ID is empty — check env vars / Key Vault sync');
      throw new Error('HMRC OAuth is not configured. Please set HMRC_CLIENT_ID and HMRC_CLIENT_SECRET environment variables.');
    }
    if (!this.clientSecret) {
      this.logger.error('HMRC_CLIENT_SECRET is empty — check env vars / Key Vault sync');
      throw new Error('HMRC OAuth is not configured. Please set HMRC_CLIENT_SECRET environment variable.');
    }
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      scope: scopes.join(' '),
      state,
      redirect_uri: redirectUri,
    });
    if (codeChallenge) {
      params.set('code_challenge', codeChallenge);
      params.set('code_challenge_method', 'S256');
    }
    const url = `${this.authBaseUrl}/oauth/authorize?${params.toString()}`;
    this.logger.debug(`HMRC auth URL: ${url.substring(0, 80)}...`);
    return url;
  }

  async exchangeCodeForToken(code: string, redirectUri: string, codeVerifier?: string): Promise<HmrcTokenResponse> {
    const body: Record<string, string> = {
      client_secret: this.clientSecret,
      client_id: this.clientId,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code,
    };
    if (codeVerifier) body.code_verifier = codeVerifier;

    const response = await fetch(`${this.baseUrl}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body).toString(),
    });

    if (!response.ok) {
      const err = await response.text();
      this.logger.error(`HMRC token exchange failed: ${response.status} ${err}`);
      throw new UnauthorizedException(`HMRC token exchange failed: ${response.status}`);
    }

    return response.json() as Promise<HmrcTokenResponse>;
  }

  async refreshAccessToken(tokenEntity: HmrcToken): Promise<HmrcTokenResponse> {
    const lockKey = `mtd:hmrc:refresh-lock:${tokenEntity.agencyId}:${tokenEntity.userId}`;
    const lockTtl = 10;

    const acquired = await this.redis.set(lockKey, '1', 'EX', lockTtl, 'NX');
    if (!acquired) {
      this.logger.log(`Refresh lock held by another request — waiting for token update`);
      await new Promise(resolve => setTimeout(resolve, 2000));
      const refreshedToken = await this.tokenRepo.findOne({ where: { id: tokenEntity.id } });
      if (!refreshedToken) throw new UnauthorizedException('HMRC token not found');
      return {
        access_token: refreshedToken.accessToken,
        token_type: 'bearer',
        expires_in: Math.floor((refreshedToken.expiresAt.getTime() - Date.now()) / 1000),
        refresh_token: refreshedToken.refreshToken,
        scope: refreshedToken.scope,
      };
    }

    try {
      const body = new URLSearchParams({
        client_secret: this.clientSecret,
        client_id: this.clientId,
        grant_type: 'refresh_token',
        refresh_token: tokenEntity.refreshToken,
      });

      const response = await fetch(`${this.baseUrl}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`HMRC token refresh failed: ${response.status} ${err}`);
        throw new UnauthorizedException('HMRC token refresh failed — re-authorisation required');
      }

      const data = await response.json() as HmrcTokenResponse;
      const expiresAt = new Date(Date.now() + data.expires_in * 1000);

      await this.tokenRepo.update(tokenEntity.id, {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt,
        scope: data.scope,
      });

      return data;
    } finally {
      await this.redis.del(lockKey);
    }
  }

  async getValidToken(agencyId: string, userId: string): Promise<HmrcToken> {
    const token = await this.tokenRepo.findOne({ where: { agencyId, userId } });
    if (!token) throw new UnauthorizedException('HMRC not connected — please authorise first');

    const fiveMinutes = 5 * 60 * 1000;
    if (token.expiresAt.getTime() - Date.now() < fiveMinutes) {
      this.logger.log(`Refreshing HMRC token for user ${userId}`);
      await this.refreshAccessToken(token);
      return this.tokenRepo.findOne({ where: { id: token.id } }) as Promise<HmrcToken>;
    }

    return token;
  }

  async apiCall(
    method: string,
    path: string,
    agencyId: string,
    userId: string,
    req: Request,
    body?: unknown,
  ): Promise<unknown> {
    const token = await this.getValidToken(agencyId, userId);
    const fraudHeaders = this.fraudHeaders.buildHeaders(req, userId);

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token.accessToken}`,
      'Accept': 'application/vnd.hmrc.1.0+json',
      ...fraudHeaders,
    };
    if (body) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (response.status === 401) {
      this.logger.warn('HMRC returned 401 — attempting token refresh');
      await this.refreshAccessToken(token);
      return this.apiCall(method, path, agencyId, userId, req, body);
    }

    const data = await response.json();
    if (!response.ok) {
      this.logger.error(`HMRC API ${method} ${path} failed: ${response.status}`, data);
    }
    return { status: response.status, data };
  }

  async appRestrictedCall(method: string, path: string, body?: unknown): Promise<unknown> {
    const headers: Record<string, string> = {
      'Authorization': `Bearer ${await this.getAppRestrictedToken()}`,
      'Accept': 'application/vnd.hmrc.1.0+json',
    };
    if (body) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();
    if (!response.ok) {
      this.logger.error(`HMRC app-restricted ${method} ${path} failed: ${response.status}`, data);
    }
    return { status: response.status, data };
  }

  private appRestrictedTokenCache: { token: string; expiresAt: number } | null = null;

  private async getAppRestrictedToken(): Promise<string> {
    if (this.appRestrictedTokenCache && Date.now() < this.appRestrictedTokenCache.expiresAt - 60_000) {
      return this.appRestrictedTokenCache.token;
    }

    const lockKey = 'mtd:hmrc:app-restricted-lock';
    const acquired = await this.redis.set(lockKey, '1', 'EX', 10, 'NX');
    if (!acquired) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (this.appRestrictedTokenCache && Date.now() < this.appRestrictedTokenCache.expiresAt - 60_000) {
        return this.appRestrictedTokenCache.token;
      }
    }

    try {
      const body = new URLSearchParams({
        client_secret: this.clientSecret,
        client_id: this.clientId,
        grant_type: 'client_credentials',
      });

      const response = await fetch(`${this.baseUrl}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`HMRC app-restricted token failed: ${response.status} ${err}`);
        throw new Error(`HMRC app-restricted token exchange failed: ${response.status}`);
      }

      const data = (await response.json()) as HmrcTokenResponse;
      this.appRestrictedTokenCache = {
        token: data.access_token,
        expiresAt: Date.now() + data.expires_in * 1000,
      };
      return data.access_token;
    } finally {
      await this.redis.del(lockKey);
    }
  }

  async checkConnection(agencyId: string, userId: string): Promise<{ connected: boolean; environment: string; lastChecked: Date }> {
    const cacheKey = `mtd:hmrc:status:${agencyId}:${userId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const token = await this.getValidToken(agencyId, userId);
      const result = {
        connected: true,
        environment: this.environment,
        lastChecked: new Date(),
        expiresAt: token.expiresAt,
        scope: token.scope,
      };
      await this.redis.setex(cacheKey, 300, JSON.stringify(result));
      return result;
    } catch (err: any) {
      this.logger.warn(`HMRC connection check failed: ${err?.message ?? err}`);
      const result = { connected: false, environment: this.environment, lastChecked: new Date() };
      await this.redis.setex(cacheKey, 60, JSON.stringify(result));
      return result;
    }
  }
}
