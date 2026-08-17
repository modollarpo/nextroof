import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { HmrcAuthService } from './hmrc-auth.service';
import { HmrcClientService } from './hmrc-client.service';
import { HmrcToken } from './hmrc-auth.entity';
import { UnauthorizedException } from '@nestjs/common';

const mockTokenRepo = () => ({
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
});

const mockHmrcClient = () => ({
  buildAuthorizeUrl: jest.fn().mockReturnValue('https://test-www.tax.service.gov.uk/oauth/authorize?response_type=code'),
  exchangeCodeForToken: jest.fn(),
});

const mockRedis = () => ({
  get: jest.fn(),
  setex: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
});

const mockConfig = () => ({
  get: jest.fn((key: string, fallback?: string) => {
    const map: Record<string, string> = {
      HMRC_REDIRECT_URI: 'https://api.nextroof.co.uk/mtd/callback',
      HMRC_ENVIRONMENT: 'sandbox',
    };
    return map[key] ?? fallback;
  }),
});

function encodeState(agencyId: string, userId: string): string {
  return `${Buffer.from(agencyId).toString('base64url')}.${Buffer.from(userId).toString('base64url')}.testnonce`;
}

describe('HmrcAuthService', () => {
  let service: HmrcAuthService;
  let tokenRepo: ReturnType<typeof mockTokenRepo>;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  let config: ReturnType<typeof mockConfig>;
  let redis: ReturnType<typeof mockRedis>;

  beforeEach(async () => {
    tokenRepo = mockTokenRepo();
    hmrcClient = mockHmrcClient();
    config = mockConfig();
    redis = mockRedis();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcAuthService,
        { provide: getRepositoryToken(HmrcToken), useValue: tokenRepo },
        { provide: HmrcClientService, useValue: hmrcClient },
        { provide: ConfigService, useValue: config },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redis },
      ],
    }).compile();

    service = module.get(HmrcAuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getAuthUrl', () => {
    it('should generate an auth URL with base64url-encoded state', async () => {
      const result = await service.getAuthUrl('agency-1', 'user-1');
      expect(result.url).toContain('https://test-www.tax.service.gov.uk/oauth/authorize');
      const decoded = Buffer.from(result.state.split('.')[0], 'base64url').toString('utf8');
      expect(decoded).toBe('agency-1');
      const decodedUser = Buffer.from(result.state.split('.')[1], 'base64url').toString('utf8');
      expect(decodedUser).toBe('user-1');
      expect(hmrcClient.buildAuthorizeUrl).toHaveBeenCalledWith(
        expect.arrayContaining(['openid', 'read:vat', 'write:vat', 'read:self-assessment']),
        expect.any(String),
        'https://api.nextroof.co.uk/mtd/callback',
        expect.any(String),
      );
    });

    it('should store PKCE verifier in Redis', async () => {
      await service.getAuthUrl('agency-1', 'user-1');
      expect(redis.setex).toHaveBeenCalledWith(
        expect.stringContaining('mtd:hmrc:pkce:'),
        600,
        expect.any(String),
      );
    });
  });

  describe('handleCallback', () => {
    it('should create a new token on first callback', async () => {
      const state = encodeState('agency-1', 'user-1');
      tokenRepo.findOne.mockResolvedValue(null);
      tokenRepo.save.mockImplementation(async (t) => ({ ...t, id: 'new-token-1' }));
      hmrcClient.exchangeCodeForToken.mockResolvedValue({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expires_in: 14400,
        scope: 'read:vat write:vat',
      });
      redis.get.mockResolvedValue(null);

      const result = await service.handleCallback('auth-code', state);
      expect(result.accessToken).toBe('new-access');
      expect(result.refreshToken).toBe('new-refresh');
      expect(tokenRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          agencyId: 'agency-1',
          userId: 'user-1',
          accessToken: 'new-access',
        }),
      );
      expect(redis.del).toHaveBeenCalled();
    });

    it('should update existing token on re-authorisation', async () => {
      const state = encodeState('agency-1', 'user-1');
      const existingToken = { id: 'old-token', agencyId: 'agency-1', userId: 'user-1' };
      tokenRepo.findOne
        .mockResolvedValueOnce(existingToken)
        .mockResolvedValueOnce({ ...existingToken, accessToken: 'updated-access' });
      tokenRepo.update.mockResolvedValue(undefined);
      hmrcClient.exchangeCodeForToken.mockResolvedValue({
        access_token: 'updated-access',
        refresh_token: 'updated-refresh',
        expires_in: 14400,
        scope: 'read:vat',
      });
      redis.get.mockResolvedValue('test-verifier');

      const result = await service.handleCallback('auth-code', state);
      expect(result.accessToken).toBe('updated-access');
      expect(tokenRepo.update).toHaveBeenCalledWith('old-token', expect.objectContaining({
        accessToken: 'updated-access',
      }));
      expect(hmrcClient.exchangeCodeForToken).toHaveBeenCalledWith(
        'auth-code',
        'https://api.nextroof.co.uk/mtd/callback',
        'test-verifier',
      );
    });

    it('should throw on invalid state parameter', async () => {
      await expect(
        service.handleCallback('auth-code', 'invalidstate'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw on state with missing parts', async () => {
      await expect(
        service.handleCallback('auth-code', 'part1.part2'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('disconnect', () => {
    it('should delete token for agency and user', async () => {
      tokenRepo.delete.mockResolvedValue(undefined);
      await service.disconnect('agency-1', 'user-1');
      expect(tokenRepo.delete).toHaveBeenCalledWith({ agencyId: 'agency-1', userId: 'user-1' });
    });
  });

  describe('getConnectionStatus', () => {
    it('should return connected=true when token exists and not expired', async () => {
      tokenRepo.findOne.mockResolvedValue({
        agencyId: 'agency-1',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 3600_000),
        environment: 'sandbox',
        scope: 'read:vat',
      });

      const result = await service.getConnectionStatus('agency-1', 'user-1');
      expect(result.connected).toBe(true);
      expect(result.environment).toBe('sandbox');
    });

    it('should return connected=false when token is expired', async () => {
      tokenRepo.findOne.mockResolvedValue({
        agencyId: 'agency-1',
        userId: 'user-1',
        expiresAt: new Date(Date.now() - 3600_000),
        environment: 'sandbox',
        scope: 'read:vat',
      });

      const result = await service.getConnectionStatus('agency-1', 'user-1');
      expect(result.connected).toBe(false);
    });

    it('should return connected=false when no token', async () => {
      tokenRepo.findOne.mockResolvedValue(null);
      const result = await service.getConnectionStatus('agency-1', 'user-1');
      expect(result.connected).toBe(false);
    });
  });

  describe('PKCE helpers', () => {
    it('should generate a code verifier', () => {
      const verifier = service.generateCodeVerifier();
      expect(verifier).toBeTruthy();
      expect(verifier.length).toBeGreaterThan(20);
    });

    it('should generate a code challenge from verifier', () => {
      const verifier = service.generateCodeVerifier();
      const challenge = service.generateCodeChallenge(verifier);
      expect(challenge).toBeTruthy();
      expect(challenge).not.toBe(verifier);
    });

    it('should produce consistent challenge for same verifier', () => {
      const verifier = 'test-verifier-12345';
      const c1 = service.generateCodeChallenge(verifier);
      const c2 = service.generateCodeChallenge(verifier);
      expect(c1).toBe(c2);
    });
  });
});
