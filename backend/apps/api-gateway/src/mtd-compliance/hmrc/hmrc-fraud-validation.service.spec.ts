import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HmrcFraudValidationService } from './hmrc-fraud-validation.service';
import { HmrcFraudHeadersService } from './hmrc-fraud-headers.service';

const mockFraudHeaders = () => ({
  buildHeaders: jest.fn().mockReturnValue({
    'Gov-Client-Connection-Method': 'WEB_APP_VIA_SERVER',
    'Gov-Client-Device-ID': 'e2c65a78-4a92-4b36-a192-3a5e8c14d9b2',
    'Gov-Client-User-IDs': 'nextroof=test-user',
    'Gov-Client-User-ID': 'test-user',
    'Gov-Client-User-Agent': 'Mozilla/5.0',
    'Gov-Client-Timezone': 'UTC+00:00',
    'Gov-Client-Public-IP': '82.165.197.1',
    'Gov-Client-Public-Port': '52431',
    'Gov-Vendor-Version': 'nextroof=1.0.0',
    'Gov-Vendor-Forwarded': 'for=82.165.197.1;port=52431;proto=https',
    'Gov-Vendor-Public-IP': '51.104.24.18',
  }),
});

const mockConfig = () => ({
  get: jest.fn((key: string, fallback?: string) => {
    if (key === 'HMRC_ENVIRONMENT') return 'sandbox';
    return fallback;
  }),
});

describe('HmrcFraudValidationService', () => {
  let service: HmrcFraudValidationService;
  let fraudHeaders: ReturnType<typeof mockFraudHeaders>;
  const mockReq = { ip: '127.0.0.1', headers: {}, socket: { remoteAddress: '127.0.0.1' } } as any;

  beforeEach(async () => {
    fraudHeaders = mockFraudHeaders();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcFraudValidationService,
        { provide: ConfigService, useValue: mockConfig() },
        { provide: HmrcFraudHeadersService, useValue: fraudHeaders },
      ],
    }).compile();
    service = module.get(HmrcFraudValidationService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateHeaders', () => {
    it('should validate headers statically when no access token provided', async () => {
      const result = await service.validateHeaders(mockReq, 'user-1');
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('should return valid=true when live sandbox validator accepts headers', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ valid: true, errors: [], warnings: [] }),
      });

      const result = await service.validateHeaders(mockReq, 'user-1', 'mock-access-token');
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/test/fraud-prevention-headers/validate'),
        expect.objectContaining({ method: 'GET' }),
      );
    });

    it('should return valid=false when validator rejects headers', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({
          errors: ['Missing Gov-Client-Public-IP header'],
          warnings: [],
        }),
      });

      const result = await service.validateHeaders(mockReq, 'user-1', 'mock-access-token');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Missing Gov-Client-Public-IP header');
    });

    it('should handle network errors gracefully', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      const result = await service.validateHeaders(mockReq, 'user-1', 'mock-access-token');
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('Network error');
    });
  });

  describe('buildSampleHeaders', () => {
    it('should return fraud headers object', () => {
      const result = service.buildSampleHeaders(mockReq, 'user-1');
      expect(result).toHaveProperty('Gov-Client-Device-ID');
      expect(result).toHaveProperty('Gov-Client-User-Agent');
      expect(fraudHeaders.buildHeaders).toHaveBeenCalledWith(mockReq, 'user-1');
    });
  });
});
