import { Test, TestingModule } from '@nestjs/testing';
import { HmrcVatLookupService } from './hmrc-vat-lookup.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  appRestrictedCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcVatLookupService', () => {
  let service: HmrcVatLookupService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcVatLookupService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcVatLookupService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('checkVatNumber', () => {
    it('should call appRestrictedCall with GET lookup', async () => {
      await service.checkVatNumber('100000001');
      expect(hmrcClient.appRestrictedCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/check-vat-number/lookup/100000001',
      );
    });
  });

  describe('checkVatNumberWithDate', () => {
    it('should call appRestrictedCall with GET lookup and date', async () => {
      await service.checkVatNumberWithDate('100000001', '2024-01-01');
      expect(hmrcClient.appRestrictedCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/check-vat-number/lookup/100000001/2024-01-01',
      );
    });
  });
});
