import { Test, TestingModule } from '@nestjs/testing';
import { HmrcIncomeTaxService } from './hmrc-income-tax.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcIncomeTaxService', () => {
  let service: HmrcIncomeTaxService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';
  const nino = 'AB123456C';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcIncomeTaxService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcIncomeTaxService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listBusinesses', () => {
    it('should call GET businesses by NINO', async () => {
      await service.listBusinesses(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business-details/nino/${nino}/businesses`, agencyId, userId, mockReq,
      );
    });
  });

  describe('getBusinessDetails', () => {
    it('should call GET business details', async () => {
      await service.getBusinessDetails(nino, 'biz-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business-details/nino/${nino}/businesses/biz-1`, agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveObligations', () => {
    it('should call GET obligations without businessId', async () => {
      await service.retrieveObligations(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/obligations`, agencyId, userId, mockReq,
      );
    });

    it('should call GET obligations with businessId', async () => {
      await service.retrieveObligations(nino, agencyId, userId, mockReq, 'biz-1');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/business/biz-1/obligations`, agencyId, userId, mockReq,
      );
    });

    it('should include date filters', async () => {
      await service.retrieveObligations(nino, agencyId, userId, mockReq, undefined, '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/obligations?from=2024-01-01&to=2024-12-31`,
        agencyId, userId, mockReq,
      );
    });
  });

  describe('self-employment endpoints', () => {
    it('submitSelfEmploymentAnnualSummary should PUT annual', async () => {
      const body = { turnover: 50000 };
      await service.submitSelfEmploymentAnnualSummary(nino, 'biz-1', '2024-25', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'PUT', `/individuals/business/self-employment/nino/${nino}/business/biz-1/annual-periods/2024-25`,
        agencyId, userId, mockReq, body,
      );
    });

    it('submitSelfEmploymentPeriodicSummary should POST periodic', async () => {
      const body = { income: { turnover: 10000 } };
      await service.submitSelfEmploymentPeriodicSummary(nino, 'biz-1', '2024-04-06', '2024-07-05', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/business/self-employment/nino/${nino}/business/biz-1/period/2024-04-06/2024-07-05`,
        agencyId, userId, mockReq, body,
      );
    });

    it('getSelfEmploymentPeriodicSummaries should GET periods', async () => {
      await service.getSelfEmploymentPeriodicSummaries(nino, 'biz-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/self-employment/nino/${nino}/business/biz-1/periods`,
        agencyId, userId, mockReq,
      );
    });

    it('getSelfEmploymentAnnualSummary should GET annual', async () => {
      await service.getSelfEmploymentAnnualSummary(nino, 'biz-1', '2024-25', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/business/self-employment/nino/${nino}/business/biz-1/annual/2024-25`,
        agencyId, userId, mockReq,
      );
    });
  });

  describe('calculations', () => {
    it('triggerSelfAssessmentCalculation should POST', async () => {
      await service.triggerSelfAssessmentCalculation(nino, '2024-25', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/calculations/nino/${nino}/self-assessment/2024-25`, agencyId, userId, mockReq,
      );
    });

    it('listSelfAssessmentCalculations should GET', async () => {
      await service.listSelfAssessmentCalculations(nino, '2024-25', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/calculations/nino/${nino}/self-assessment/2024-25`, agencyId, userId, mockReq,
      );
    });

    it('retrieveSelfAssessmentCalculation should GET specific calc', async () => {
      await service.retrieveSelfAssessmentCalculation(nino, '2024-25', 'calc-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/calculations/nino/${nino}/self-assessment/2024-25/calc-1`, agencyId, userId, mockReq,
      );
    });
  });

  describe('individual details and income', () => {
    it('getIndividualDetails should GET details', async () => {
      await service.getIndividualDetails(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/details/nino/${nino}`, agencyId, userId, mockReq,
      );
    });

    it('getEmploymentIncome should GET employments', async () => {
      await service.getEmploymentIncome(nino, agencyId, userId, mockReq, '2024-25');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/income/nino/${nino}/employments?taxYear=2024-25`, agencyId, userId, mockReq,
      );
    });

    it('getSelfEmploymentIncome should GET self-employments', async () => {
      await service.getSelfEmploymentIncome(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/income/nino/${nino}/self-employments`, agencyId, userId, mockReq,
      );
    });

    it('getPropertyIncome should GET properties', async () => {
      await service.getPropertyIncome(nino, agencyId, userId, mockReq, '2024-25');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/income/nino/${nino}/uk-properties?taxYear=2024-25`, agencyId, userId, mockReq,
      );
    });
  });
});
