import { Test, TestingModule } from '@nestjs/testing';
import { HmrcPropertyService } from './hmrc-property.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcPropertyService', () => {
  let service: HmrcPropertyService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';
  const nino = 'AB123456C';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcPropertyService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcPropertyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('UK Property', () => {
    it('listUkPropertyBusinesses should GET uk-properties', async () => {
      await service.listUkPropertyBusinesses(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/property/nino/${nino}/uk-properties`, agencyId, userId, mockReq,
      );
    });

    it('retrieveUkPropertyPeriodicSummaries should GET periods', async () => {
      await service.retrieveUkPropertyPeriodicSummaries(nino, 'prop-1', '2024-04-06', '2024-07-05', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/property/nino/${nino}/uk-properties/prop-1/period/2024-04-06/2024-07-05`,
        agencyId, userId, mockReq,
      );
    });

    it('submitUkPropertyPeriodicSummary should POST', async () => {
      const body = {
        from: '2024-04-06', to: '2024-07-05',
        income: { periodIncome: { turnover: 5000, otherPropertyIncome: 0 } },
        expenses: { periodExpenses: {
          premisesCosts: 0, costOfServices: 0, travelCosts: 0, professionalFees: 0,
          costsOfServicesProvided: 0, otherCosts: 0, residentialFinancialCost: 0,
          broughtForwardResidentialFinancialCosts: 0, residentialPropertyFinanceCosts: 0,
        }},
      };
      await service.submitUkPropertyPeriodicSummary(nino, 'prop-1', '2024-04-06', '2024-07-05', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/business/property/nino/${nino}/uk-properties/prop-1/period/2024-04-06/2024-07-05`,
        agencyId, userId, mockReq, body,
      );
    });

    it('retrieveUkPropertyAnnualSummary should GET annual', async () => {
      await service.retrieveUkPropertyAnnualSummary(nino, 'prop-1', '2024-25', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/property/nino/${nino}/uk-properties/prop-1/annual/2024-25`,
        agencyId, userId, mockReq,
      );
    });

    it('submitUkPropertyAnnualSummary should PUT annual', async () => {
      const body = { totalIncome: 20000 };
      await service.submitUkPropertyAnnualSummary(nino, 'prop-1', '2024-25', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'PUT', `/individuals/business/property/nino/${nino}/uk-properties/prop-1/annual/2024-25`,
        agencyId, userId, mockReq, body,
      );
    });
  });

  describe('Foreign Property', () => {
    it('listForeignPropertyBusinesses should GET foreign-properties', async () => {
      await service.listForeignPropertyBusinesses(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/property/nino/${nino}/foreign-properties`, agencyId, userId, mockReq,
      );
    });

    it('submitForeignPropertyPeriodicSummary should POST', async () => {
      const body = { income: { turnover: 3000 } };
      await service.submitForeignPropertyPeriodicSummary(nino, 'fp-1', '2024-04-06', '2024-07-05', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/business/property/nino/${nino}/foreign-properties/fp-1/period/2024-04-06/2024-07-05`,
        agencyId, userId, mockReq, body,
      );
    });
  });
});
