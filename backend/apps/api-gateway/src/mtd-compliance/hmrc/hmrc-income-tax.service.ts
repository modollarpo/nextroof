import { Injectable } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcIncomeTaxService {
  constructor(private hmrcClient: HmrcClientService) {}

  async listBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business-details/nino/${nino}/businesses`, agencyId, userId, req);
  }

  async getBusinessDetails(nino: string, businessId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business-details/nino/${nino}/businesses/${businessId}`, agencyId, userId, req);
  }

  async retrieveObligations(nino: string, agencyId: string, userId: string, req: Request, businessId?: string, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const path = businessId
      ? `/individuals/obligations/nino/${nino}/business/${businessId}/obligations${qs}`
      : `/individuals/obligations/nino/${nino}/obligations${qs}`;
    return this.hmrcClient.apiCall('GET', path, agencyId, userId, req);
  }

  async submitSelfEmploymentAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('PUT', `/individuals/business/self-employment/nino/${nino}/business/${businessId}/annual-periods/${taxYear}`, agencyId, userId, req, body);
  }

  async submitSelfEmploymentPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/business/self-employment/nino/${nino}/business/${businessId}/period/${periodStart}/${periodEnd}`, agencyId, userId, req, body);
  }

  async getSelfEmploymentPeriodicSummaries(nino: string, businessId: string, agencyId: string, userId: string, req: Request, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/business/self-employment/nino/${nino}/business/${businessId}/periods${qs}`, agencyId, userId, req);
  }

  async getSelfEmploymentAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business/self-employment/nino/${nino}/business/${businessId}/annual/${taxYear}`, agencyId, userId, req);
  }

  async triggerSelfAssessmentCalculation(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('POST', `/individuals/calculations/nino/${nino}/self-assessment/${taxYear}`, agencyId, userId, req);
  }

  async retrieveSelfAssessmentCalculation(nino: string, taxYear: string, calculationId: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/calculations/nino/${nino}/self-assessment/${taxYear}/${calculationId}`, agencyId, userId, req);
  }

  async listSelfAssessmentCalculations(nino: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/calculations/nino/${nino}/self-assessment/${taxYear}`, agencyId, userId, req);
  }

  async getIndividualDetails(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/details/nino/${nino}`, agencyId, userId, req);
  }

  async getEmploymentIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    const qs = taxYear ? `?taxYear=${taxYear}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/income/nino/${nino}/employments${qs}`, agencyId, userId, req);
  }

  async getSelfEmploymentIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    const qs = taxYear ? `?taxYear=${taxYear}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/income/nino/${nino}/self-employments${qs}`, agencyId, userId, req);
  }

  async getPropertyIncome(nino: string, agencyId: string, userId: string, req: Request, taxYear?: string) {
    const qs = taxYear ? `?taxYear=${taxYear}` : '';
    return this.hmrcClient.apiCall('GET', `/individuals/income/nino/${nino}/uk-properties${qs}`, agencyId, userId, req);
  }
}
