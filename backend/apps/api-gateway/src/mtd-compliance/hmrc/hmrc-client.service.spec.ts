import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { HmrcClientService } from './hmrc-client.service';
import { HmrcFraudHeadersService } from './hmrc-fraud-headers.service';
import { HmrcToken } from './hmrc-auth.entity';
import { UnauthorizedException } from '@nestjs/common';

const mockTokenRepo = () => ({
  findOne: jest.fn(),
  update: jest.fn(),
  save: jest.fn(),
});

const mockRedis = () => ({
  get: jest.fn(),
  setex: jest.fn(),
  set: jest.fn().mockResolvedValue('OK'),
  del: jest.fn().mockResolvedValue(1),
});

const mockFraudHeaders = () => ({
  buildHeaders: jest.fn().mockReturnValue({ 'Gov-Client-Device-ID': 'test-device' }),
});

const mockConfig = () => ({
  get: jest.fn((key: string, fallback?: string) => {
    const map: Record<string, string> = {
      HMRC_ENVIRONMENT: 'sandbox',
      HMRC_CLIENT_ID: 'test-client-id',
      HMRC_CLIENT_SECRET: 'test-client-secret',
    };
    return map[key] ?? fallback;
  }),
});

const mockToken: Partial<HmrcToken> = {
  id: 'token-1',
  agencyId: 'agency-1',
  userId: 'user-1',
  accessToken: 'access-123',
  refreshToken: 'refresh-456',
  expiresAt: new Date(Date.now() + 3600_000),
  scope: 'read:vat write:vat',
};

describe('HmrcClientService', () => {
  let service: HmrcClientService;
  let tokenRepo: ReturnType<typeof mockTokenRepo>;
  let redis: ReturnType<typeof mockRedis>;
  let fraudHeaders: ReturnType<typeof mockFraudHeaders>;
  let config: ReturnType<typeof mockConfig>;

  beforeEach(async () => {
    tokenRepo = mockTokenRepo();
    redis = mockRedis();
    fraudHeaders = mockFraudHeaders();
    config = mockConfig();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcClientService,
        { provide: getRepositoryToken(HmrcToken), useValue: tokenRepo },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redis },
        { provide: ConfigService, useValue: config },
        { provide: HmrcFraudHeadersService, useValue: fraudHeaders },
      ],
    }).compile();

    service = module.get(HmrcClientService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('buildAuthorizeUrl', () => {
    it('should build a valid HMRC authorisation URL', () => {
      const url = service.buildAuthorizeUrl(
        ['read:vat', 'write:vat'],
        'state-123',
        'https://api.nextroof.co.uk/mtd/callback',
      );
      expect(url).toContain('test-www.tax.service.gov.uk/oauth/authorize');
      expect(url).toContain('response_type=code');
      expect(url).toContain('client_id=test-client-id');
      expect(url).toContain('scope=read%3Avat');
      expect(url).toContain('write%3Avat');
      expect(url).toContain('state=state-123');
      expect(url).toContain('redirect_uri=');
    });

    it('should include PKCE code_challenge when provided', () => {
      const url = service.buildAuthorizeUrl(
        ['read:vat'],
        'state-123',
        'https://api.nextroof.co.uk/mtd/callback',
        'test-challenge-value',
      );
      expect(url).toContain('code_challenge=test-challenge-value');
      expect(url).toContain('code_challenge_method=S256');
    });

    it('should throw when HMRC_CLIENT_ID is empty', () => {
      config.get.mockImplementation((key: string, fallback?: string) => {
        if (key === 'HMRC_CLIENT_ID') return '';
        return fallback;
      });
      expect(() => service.buildAuthorizeUrl(['read:vat'], 's', 'https://r')).toThrow('HMRC_CLIENT_ID is not configured');
    });
  });

  describe('exchangeCodeForToken', () => {
    beforeEach(() => {
      global.fetch = jest.fn();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should exchange code for token successfully', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'new-access',
          token_type: 'bearer',
          expires_in: 14400,
          refresh_token: 'new-refresh',
          scope: 'read:vat write:vat',
        }),
      });

      const result = await service.exchangeCodeForToken('auth-code', 'https://redirect');
      expect(result.access_token).toBe('new-access');
      expect(result.refresh_token).toBe('new-refresh');
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/oauth/token'),
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('should throw UnauthorizedException on failed exchange', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'INVALID_CLIENT',
      });

      await expect(
        service.exchangeCodeForToken('bad-code', 'https://redirect'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refreshAccessToken', () => {
    beforeEach(() => {
      global.fetch = jest.fn();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should refresh token and update entity', async () => {
      redis.set.mockResolvedValue('OK');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'refreshed-access',
          token_type: 'bearer',
          expires_in: 14400,
          refresh_token: 'refreshed-refresh',
          scope: 'read:vat',
        }),
      });

      const result = await service.refreshAccessToken(mockToken as HmrcToken);
      expect(result.access_token).toBe('refreshed-access');
      expect(tokenRepo.update).toHaveBeenCalledWith('token-1', expect.objectContaining({
        accessToken: 'refreshed-access',
        refreshToken: 'refreshed-refresh',
      }));
      expect(redis.del).toHaveBeenCalled();
    });

    it('should wait if lock is held by another request', async () => {
      redis.set.mockResolvedValue(null);
      tokenRepo.findOne.mockResolvedValue({ ...mockToken, accessToken: 'refreshed-by-other' });

      const result = await service.refreshAccessToken(mockToken as HmrcToken);
      expect(result.access_token).toBe('refreshed-by-other');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should throw on refresh failure', async () => {
      redis.set.mockResolvedValue('OK');
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'GRANT_NOT_FOUND',
      });

      await expect(
        service.refreshAccessToken(mockToken as HmrcToken),
      ).rejects.toThrow(UnauthorizedException);
      expect(redis.del).toHaveBeenCalled();
    });
  });

  describe('getValidToken', () => {
    it('should return token when valid', async () => {
      tokenRepo.findOne.mockResolvedValue(mockToken);
      const result = await service.getValidToken('agency-1', 'user-1');
      expect(result.accessToken).toBe('access-123');
    });

    it('should throw when no token found', async () => {
      tokenRepo.findOne.mockResolvedValue(null);
      await expect(
        service.getValidToken('agency-1', 'user-1'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should refresh when token is about to expire', async () => {
      const expiringToken = { ...mockToken, expiresAt: new Date(Date.now() + 2 * 60 * 1000) };
      tokenRepo.findOne
        .mockResolvedValueOnce(expiringToken)
        .mockResolvedValueOnce({ ...expiringToken, accessToken: 'new-token' });
      
      redis.set.mockResolvedValue('OK');
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'new-token',
          token_type: 'bearer',
          expires_in: 14400,
          refresh_token: 'new-refresh',
          scope: 'read:vat',
        }),
      });

      const result = await service.getValidToken('agency-1', 'user-1');
      expect(result.accessToken).toBe('new-token');
      jest.restoreAllMocks();
    });
  });

  describe('apiCall', () => {
    it('should make API call with auth and fraud headers', async () => {
      tokenRepo.findOne.mockResolvedValue(mockToken);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ obligations: [] }),
      });
      const mockReq = { ip: '127.0.0.1', headers: { 'user-agent': 'test' }, socket: { remoteAddress: '127.0.0.1' } } as any;

      const result = await service.apiCall('GET', '/test', 'agency-1', 'user-1', mockReq) as any;
      expect(result.status).toBe(200);
      expect(result.data).toEqual({ obligations: [] });
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/test'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'Authorization': 'Bearer access-123',
          }),
        }),
      );
      jest.restoreAllMocks();
    });
  });

  describe('appRestrictedCall', () => {
    it('should make app-restricted call with client credentials', async () => {
      redis.set.mockResolvedValue('OK');
      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'app-token', expires_in: 14400 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ target: 'GB123456789' }),
        });

      const result = await service.appRestrictedCall('GET', '/organisations/vat/check-vat-number/lookup/100000001') as any;
      expect(result.status).toBe(200);
      expect(result.data).toEqual({ target: 'GB123456789' });
      jest.restoreAllMocks();
    });
  });

  describe('checkConnection', () => {
    it('should return connected status and cache it', async () => {
      redis.get.mockResolvedValue(null);
      tokenRepo.findOne.mockResolvedValue(mockToken);

      const result = await service.checkConnection('agency-1', 'user-1');
      expect(result.connected).toBe(true);
      expect(result.environment).toBe('sandbox');
      expect(redis.setex).toHaveBeenCalled();
    });

    it('should return cached status', async () => {
      const cached = { connected: true, environment: 'sandbox', lastChecked: '2026-08-16T20:37:33.649Z' };
      redis.get.mockResolvedValue(JSON.stringify(cached));

      const result = await service.checkConnection('agency-1', 'user-1');
      expect(result.connected).toBe(cached.connected);
      expect(result.environment).toBe(cached.environment);
    });

    it('should return disconnected when no token', async () => {
      redis.get.mockResolvedValue(null);
      tokenRepo.findOne.mockResolvedValue(null);

      const result = await service.checkConnection('agency-1', 'user-1');
      expect(result.connected).toBe(false);
    });
  });
});
