import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DpsClientService } from './dps-client.service';
import { DpsMapper } from './dps-mapper';
import { BadRequestException } from '@nestjs/common';

describe('DpsClientService & DpsMapper', () => {
  let service: DpsClientService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DpsClientService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultVal?: string) => {
              if (key === 'DPS_BASE_URL') return 'https://api-uat.depositprotection.com';
              if (key === 'DPS_CLIENT_ID') return 'test-client-id';
              if (key === 'DPS_CLIENT_SECRET') return 'test-client-secret';
              if (key === 'DPS_AGENT_ID') return '1234567';
              return defaultVal;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<DpsClientService>(DpsClientService);
    configService = module.get<ConfigService>(ConfigService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('DpsMapper', () => {
    it('should format dates as DD/MM/YYYY', () => {
      const formatted = DpsMapper.formatDate('2026-05-21T00:00:00.000Z');
      expect(formatted).toBe('21/05/2026');
    });

    it('should calculate tenancy length in months clamped 1-108', () => {
      const length = DpsMapper.calculateLengthMonths('2026-01-01', '2027-01-01');
      expect(length).toBe(12);

      const tooShort = DpsMapper.calculateLengthMonths('2026-01-01', '2026-01-01');
      expect(tooShort).toBe(1);
    });

    it('should map property types to numeric enums', () => {
      expect(DpsMapper.mapPropertyType('terraced house')).toBe(1);
      expect(DpsMapper.mapPropertyType('detached')).toBe(2);
      expect(DpsMapper.mapPropertyType('semi-detached')).toBe(3);
      expect(DpsMapper.mapPropertyType('flat')).toBe(4);
      expect(DpsMapper.mapPropertyType('maisonette')).toBe(5);
      expect(DpsMapper.mapPropertyType('bungalow')).toBe(6);
      expect(DpsMapper.mapPropertyType('studio')).toBe(7);
      expect(DpsMapper.mapPropertyType(null)).toBe(4);
    });

    it('should map furnishing types to numeric enums', () => {
      expect(DpsMapper.mapFurnishingType('furnished')).toBe(1);
      expect(DpsMapper.mapFurnishingType('unfurnished')).toBe(2);
      expect(DpsMapper.mapFurnishingType('part furnished')).toBe(3);
      expect(DpsMapper.mapFurnishingType('white goods only')).toBe(4);
      expect(DpsMapper.mapFurnishingType(null)).toBe(0);
    });

    it('should normalise UK mobile numbers to 11 digits starting with 07', () => {
      expect(DpsMapper.normaliseUkMobile('+44 7777 777771')).toBe('07777777771');
      expect(DpsMapper.normaliseUkMobile('07777777771')).toBe('07777777771');
      expect(DpsMapper.normaliseUkMobile('447777777771')).toBe('07777777771');
      expect(DpsMapper.normaliseUkMobile('0121 496 0000')).toBeUndefined(); // Landline
    });

    it('should map tenant object correctly', () => {
      const mapped = DpsMapper.mapTenant({
        firstName: 'Leon',
        lastName: 'Spinks',
        email: 'leon@example.com',
        phone: '07777777771',
      });
      expect(mapped.firstName).toBe('Leon');
      expect(mapped.lastName).toBe('Spinks');
      expect(mapped.emailAddress).toBe('leon@example.com');
      expect(mapped.mobileNumber).toBe('07777777771');
      expect(mapped.MobileNumberCountryCode).toBe('+44');
    });
  });

  describe('DpsClientService', () => {
    it('should report isConfigured as true when credentials exist', () => {
      expect(service.isConfigured).toBe(true);
    });

    it('should get access token via POST /v1.0/connect/token and cache it', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'mock-jwt-token-xyz',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      });

      const token1 = await service.getAccessToken();
      expect(token1).toBe('mock-jwt-token-xyz');
      expect(global.fetch).toHaveBeenCalledTimes(1);

      // Second call should return cached token without fetching again
      const token2 = await service.getAccessToken();
      expect(token2).toBe('mock-jwt-token-xyz');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should call /v1.0/tenancy/create and return deposit ID', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'token-123', token_type: 'Bearer', expires_in: 3600 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          text: async () => JSON.stringify({ 'deposit ID': '29933400' }),
        });

      const result = await service.createTenancy({
        AgentLandlordId: '1234567',
        AddressLine1: '4 High Street',
        Town: 'Devon',
        Postcode: 'BS1 2AA',
        RentAmount: '90.10',
        RentFrequency: 1,
        TenancyStartDate: '21/05/2026',
        TenancyLength: 12,
        DepositAmount: '4800.25',
        DatePaid: '17/05/2026',
        Tenants: [
          { title: 'Mr', firstName: 'Leon', lastName: 'Spinks', emailAddress: 'a@b.c' },
        ],
      });

      expect(result.depositId).toBe('29933400');
    });

    it('should call /v1.0/tenancy/MarkForBankTransfer and return paymentReference', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'token-123', token_type: 'Bearer', expires_in: 3600 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            requestId: '8000039a-0000-da00-b63f-84710c7967bb',
            response: { paymentReference: 'DP82770-38464' },
          }),
        });

      const result = await service.markForBankTransfer({
        DepositId: '29933400',
        AllocationReference: 'BATCH-001',
      });

      expect(result.paymentReference).toBe('DP82770-38464');
      expect(result.requestId).toBe('8000039a-0000-da00-b63f-84710c7967bb');
    });
  });
});
