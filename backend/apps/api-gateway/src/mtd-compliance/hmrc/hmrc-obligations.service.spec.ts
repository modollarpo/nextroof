import { Test, TestingModule } from '@nestjs/testing';
import { HmrcObligationsService } from './hmrc-obligations.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcObligationsService', () => {
  let service: HmrcObligationsService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';
  const nino = 'AB123456C';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcObligationsService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcObligationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('retrieveBusinessIncomeSourceObligations', () => {
    it('should GET obligations for business', async () => {
      await service.retrieveBusinessIncomeSourceObligations(nino, 'biz-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/business/biz-1/obligations`, agencyId, userId, mockReq,
      );
    });

    it('should include date filters', async () => {
      await service.retrieveBusinessIncomeSourceObligations(nino, 'biz-1', agencyId, userId, mockReq, '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/business/biz-1/obligations?from=2024-01-01&to=2024-12-31`,
        agencyId, userId, mockReq,
      );
    });
  });

  describe('retrieveEndOfPeriodStatementObligations', () => {
    it('should GET end-of-period obligations', async () => {
      await service.retrieveEndOfPeriodStatementObligations(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/end-of-period-statement/obligations`, agencyId, userId, mockReq,
      );
    });

    it('should include date filters', async () => {
      await service.retrieveEndOfPeriodStatementObligations(nino, agencyId, userId, mockReq, '2024-01-01', '2024-12-31');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/end-of-period-statement/obligations?from=2024-01-01&to=2024-12-31`,
        agencyId, userId, mockReq,
      );
    });
  });

  describe('submitEndOfPeriodStatement', () => {
    it('should POST end-of-period statement', async () => {
      const body = { income: { turnover: 20000 } };
      await service.submitEndOfPeriodStatement(nino, 'biz-1', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/business/property/nino/${nino}/uk-properties/biz-1/end-of-period-statement`,
        agencyId, userId, mockReq, body,
      );
    });
  });

  describe('retrieveFinalDeclarationObligations', () => {
    it('should GET final declaration obligations', async () => {
      await service.retrieveFinalDeclarationObligations(nino, '2024-25', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/obligations/nino/${nino}/final-declaration/obligations/2024-25`, agencyId, userId, mockReq,
      );
    });
  });

  describe('submitSelfAssessmentFinalDeclaration', () => {
    it('should PUT final declaration', async () => {
      const body = { totalIncome: 50000 };
      await service.submitSelfAssessmentFinalDeclaration(nino, '2024-25', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'PUT', `/individuals/self-assessment/nino/${nino}/final-declaration/2024-25`, agencyId, userId, mockReq, body,
      );
    });
  });

  describe('retrieveSelfAssessmentAccounts', () => {
    it('should GET SA accounts', async () => {
      await service.retrieveSelfAssessmentAccounts(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/accounts/nino/${nino}/self-assessment`, agencyId, userId, mockReq,
      );
    });
  });
});
