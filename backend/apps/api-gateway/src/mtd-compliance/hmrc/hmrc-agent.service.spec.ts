import { Test, TestingModule } from '@nestjs/testing';
import { HmrcAgentService } from './hmrc-agent.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcAgentService', () => {
  let service: HmrcAgentService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcAgentService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcAgentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createAuthorisationRequest', () => {
    it('should POST authorisation request for mtd-vat', async () => {
      const body = { service: 'mtd-vat' as const };
      await service.createAuthorisationRequest(agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', '/agent-authorisation/authorisation-request', agencyId, userId, mockReq, body,
      );
    });

    it('should POST authorisation request for mtd-it', async () => {
      const body = { service: 'mtd-it' as const, clientIdentifier: '1234567890' };
      await service.createAuthorisationRequest(agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', '/agent-authorisation/authorisation-request', agencyId, userId, mockReq, body,
      );
    });
  });

  describe('checkAuthorisationStatus', () => {
    it('should GET authorisation status', async () => {
      await service.checkAuthorisationStatus(agencyId, userId, mockReq, 'uid-1');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/agent-authorisation/authorisation-request/uid-1', agencyId, userId, mockReq,
      );
    });
  });

  describe('cancelAuthorisationRequest', () => {
    it('should POST cancel', async () => {
      await service.cancelAuthorisationRequest(agencyId, userId, mockReq, 'uid-1');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', '/agent-authorisation/authorisation-request/uid-1/cancel', agencyId, userId, mockReq,
      );
    });
  });

  describe('getAuthorisationRequests', () => {
    it('should GET all requests', async () => {
      await service.getAuthorisationRequests(agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/agent-authorisation/authorisation-requests', agencyId, userId, mockReq,
      );
    });
  });

  describe('queryRelationships', () => {
    it('should GET relationships with service filter', async () => {
      await service.queryRelationships(agencyId, userId, mockReq, 'mtd-vat');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', '/agent-authorisation/relationships?service=mtd-vat', agencyId, userId, mockReq,
      );
    });
  });
});
