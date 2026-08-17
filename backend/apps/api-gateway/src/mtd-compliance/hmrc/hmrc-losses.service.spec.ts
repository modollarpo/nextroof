import { Test, TestingModule } from '@nestjs/testing';
import { HmrcLossesService } from './hmrc-losses.service';
import { HmrcClientService } from './hmrc-client.service';

const mockHmrcClient = () => ({
  apiCall: jest.fn().mockResolvedValue({ status: 200, data: {} }),
});

describe('HmrcLossesService', () => {
  let service: HmrcLossesService;
  let hmrcClient: ReturnType<typeof mockHmrcClient>;
  const mockReq = {} as any;
  const agencyId = 'agency-1';
  const userId = 'user-1';
  const nino = 'AB123456C';

  beforeEach(async () => {
    hmrcClient = mockHmrcClient();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HmrcLossesService,
        { provide: HmrcClientService, useValue: hmrcClient },
      ],
    }).compile();
    service = module.get(HmrcLossesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listLosses', () => {
    it('should GET losses without type filter', async () => {
      await service.listLosses(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/losses/nino/${nino}/losses`, agencyId, userId, mockReq,
      );
    });

    it('should include lossType filter', async () => {
      await service.listLosses(nino, agencyId, userId, mockReq, 'self-employment');
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/losses/nino/${nino}/losses?lossType=self-employment`, agencyId, userId, mockReq,
      );
    });
  });

  describe('getLossDetails', () => {
    it('should GET specific loss', async () => {
      await service.getLossDetails(nino, 'loss-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/losses/nino/${nino}/losses/loss-1`, agencyId, userId, mockReq,
      );
    });
  });

  describe('carryForwardLoss', () => {
    it('should POST carry-forward', async () => {
      const body = { lossAmount: 5000, lossType: 'self-employment' };
      await service.carryForwardLoss(nino, 'self-employment', '2024-25', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/losses/nino/${nino}/losses/self-employment/carry-since/2024-25`,
        agencyId, userId, mockReq, body,
      );
    });
  });

  describe('updateLossAmount', () => {
    it('should PUT loss amount', async () => {
      await service.updateLossAmount(nino, 'loss-1', agencyId, userId, mockReq, { amount: 3000 });
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'PUT', `/individuals/losses/nino/${nino}/losses/loss-1`, agencyId, userId, mockReq, { amount: 3000 },
      );
    });
  });

  describe('deleteLoss', () => {
    it('should DELETE loss', async () => {
      await service.deleteLoss(nino, 'loss-1', agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'DELETE', `/individuals/losses/nino/${nino}/losses/loss-1`, agencyId, userId, mockReq,
      );
    });
  });

  describe('getBroughtForwardLosses', () => {
    it('should GET brought-forward losses', async () => {
      await service.getBroughtForwardLosses(nino, agencyId, userId, mockReq);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'GET', `/individuals/losses/nino/${nino}/losses/brought-forward`, agencyId, userId, mockReq,
      );
    });
  });

  describe('useBroughtForwardLoss', () => {
    it('should POST use brought-forward loss', async () => {
      const body = { lossAmount: 2000 };
      await service.useBroughtForwardLoss(nino, 'loss-1', '2024-25', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/losses/nino/${nino}/losses/loss-1/carry-forward-usage/2024-25`,
        agencyId, userId, mockReq, body,
      );
    });
  });

  describe('createLoss', () => {
    it('should POST create loss', async () => {
      const body = { lossAmount: 1000, lossType: 'self-employment', taxYear: '2024-25' };
      await service.createLoss(nino, 'self-employment', agencyId, userId, mockReq, body);
      expect(hmrcClient.apiCall).toHaveBeenCalledWith(
        'POST', `/individuals/losses/nino/${nino}/losses/self-employment`, agencyId, userId, mockReq, body,
      );
    });
  });
});
