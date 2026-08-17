import { Injectable } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcLossesService {
  constructor(private hmrcClient: HmrcClientService) {}

  async listLosses(nino: string, agencyId: string, userId: string, req: Request, lossType?: string) {
    const qs = lossType ? `?lossType=${lossType}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/losses/nino/${nino}/losses${qs}`, agencyId, userId, req);
  }

  async getLossDetails(nino: string, lossId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/losses/nino/${nino}/losses/${lossId}`, agencyId, userId, req);
  }

  async carryForwardLoss(nino: string, lossType: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/losses/nino/${nino}/losses/${lossType}/carry-since/${taxYear}`, agencyId, userId, req, body);
  }

  async updateLossAmount(nino: string, lossId: string, agencyId: string, userId: string, req: Request, body: { amount: number }) {
    return this.hmrcClient.apiCall('PUT', `/individuals/losses/nino/${nino}/losses/${lossId}`, agencyId, userId, req, body);
  }

  async deleteLoss(nino: string, lossId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('DELETE', `/individuals/losses/nino/${nino}/losses/${lossId}`, agencyId, userId, req);
  }

  async getBroughtForwardLosses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/losses/nino/${nino}/losses/brought-forward`, agencyId, userId, req);
  }

  async useBroughtForwardLoss(nino: string, lossId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/losses/nino/${nino}/losses/${lossId}/carry-forward-usage/${taxYear}`, agencyId, userId, req, body);
  }

  async createLoss(nino: string, lossType: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/losses/nino/${nino}/losses/${lossType}`, agencyId, userId, req, body);
  }
}
