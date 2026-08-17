import { Test, TestingModule } from '@nestjs/testing';
import { HmrcVatService } from './hmrc-vat.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcVatService', () => {
  let service: HmrcVatService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcVatService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcVatService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('retrieveVatObligations', () => {
    it('should call GET obligations without filters', async () => {
      await service.retrieveVatObligations('100000001', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/obligations', agencyId, userId, mockReq,
      );
    });

    it('should include status and date filters', async () => {
      await service.retrieveVatObligations('100000001', agencyId, userId, mockReq, 'O', '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/obligations?status=O&from=2024-01-01&to=2024-12-31',
        agencyId, userId, mockReq,
      );
    });
  });

  describe('submitVatReturn', () => {
    it('should call POST returns with VAT body', async () => {
      const body = {
        periodKey: '24AA',
        vatDuePublicFundedOrg: 0, vatDueOtherOrg: 0,
        totalValueSalesExVAT: 1000, totalValuePurchasesExVAT: 0,
        totalValueGoodsSuppliedExVAT: 0, totalAcquisitionsExVAT: 0,
        vatDue: 200, vatReclaimed: 0, totalVatDue: 200, netVatDue: 200,
        totalSalesValueExVATAndReverseCharge: 0,
        totalPurchasesValueExVATAndReverseCharge: 0,
        totalValueGoodsSuppliedExVATAndReverseCharge: 0,
        totalAcquisitionsExVATAndReverseCharge: 0,
      };
      await service.submitVatReturn('100000001', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', '/organisations/vat/100000001/returns', agencyId, userId, mockReq, body,
      );
    });
  });

  describe('viewVatReturn', () => {
    it('should call GET returns with periodKey', async () => {
      await service.viewVatReturn('100000001', '24AA', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/returns/24AA', agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveVatLiabilities', () => {
    it('should call GET liabilities with from/to', async () => {
      await service.retrieveVatLiabilities('100000001', agencyId, userId, mockReq, '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/liabilities?from=2024-01-01&to=2024-12-31',
        agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveVatPayments', () => {
    it('should call GET payments with from/to', async () => {
      await service.retrieveVatPayments('100000001', agencyId, userId, mockReq, '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/payments?from=2024-01-01&to=2024-12-31',
        agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveVatPenalties', () => {
    it('should call GET penalties', async () => {
      await service.retrieveVatPenalties('100000001', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/penalties', agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveVatCustomerInformation', () => {
    it('should call GET customer-information', async () => {
      await service.retrieveVatCustomerInformation('100000001', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/organisations/vat/100000001/customer-information', agencyId, userId, mockReq,
      );
    });
  });
});
