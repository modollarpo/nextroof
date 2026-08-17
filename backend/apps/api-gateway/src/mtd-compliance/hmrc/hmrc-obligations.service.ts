import { Injectable } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcObligationsService {
  constructor(private hmrcClient: HmrcClientService) {}

  async retrieveBusinessIncomeSourceObligations(nino: string, businessId: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/obligations/nino/${nino}/business/${businessId}/obligations${qs}`, agencyId, userId, req);
  }

  async retrieveEndOfPeriodStatementObligations(nino: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/obligations/nino/${nino}/end-of-period-statement/obligations${qs}`, agencyId, userId, req);
  }

  async submitEndOfPeriodStatement(nino: string, businessId: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/business/property/nino/${nino}/uk-properties/${businessId}/end-of-period-statement`, agencyId, userId, req, body);
  }

  async retrieveFinalDeclarationObligations(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/obligations/nino/${nino}/final-declaration/obligations/${taxYear}`, agencyId, userId, req);
  }

  async submitSelfAssessmentFinalDeclaration(nino: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('PUT', `/individuals/self-assessment/nino/${nino}/final-declaration/${taxYear}`, agencyId, userId, req, body);
  }

  async retrieveSelfAssessmentAccounts(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/accounts/nino/${nino}/self-assessment`, agencyId, userId, req);
  }
}
