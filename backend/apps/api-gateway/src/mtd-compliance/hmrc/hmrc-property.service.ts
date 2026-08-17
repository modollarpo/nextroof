import { Injectable, Logger } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcPropertyService {
  private readonly logger = new Logger(HmrcPropertyService.name);

  constructor(private hmrcClient: HmrcClientService) {}

  async listUkPropertyBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business/property/nino/${nino}/uk-properties`, agencyId, userId, req);
  }

  async retrieveUkPropertyPeriodicSummaries(nino: string, businessId: string, fromPeriod: string, toPeriod: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business/property/nino/${nino}/uk-properties/${businessId}/period/${fromPeriod}/${toPeriod}`, agencyId, userId, req);
  }

  async submitUkPropertyPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: {
    from: string;
    to: string;
    income: {
      periodIncome: {
        turnover: number;
        otherPropertyIncome: number;
      };
    };
    expenses: {
      periodExpenses: {
        premisesCosts: number;
        costOfServices: number;
        travelCosts: number;
        professionalFees: number;
        costsOfServicesProvided: number;
        otherCosts: number;
        residentialFinancialCost: number;
        broughtForwardResidentialFinancialCosts: number;
        residentialPropertyFinanceCosts: number;
      };
    };
    allowances?: {
      annualInvestmentAllowance?: number;
      capitalAllowances?: number;
      zeroEmissionCarAllowance?: number;
      propertyBusinessAllowances?: number;
    };
    losses?: {
      lossesEarlierYears?: number;
      previousUnusedLosses?: number;
    };
  }) {
    this.logger.log(`Submitting UK property periodic summary for NINO ${nino}, business ${businessId}, period ${periodStart}-${periodEnd}`);
    return this.hmrcClient.apiCall('POST', `/individuals/business/property/nino/${nino}/uk-properties/${businessId}/period/${periodStart}/${periodEnd}`, agencyId, userId, req, body);
  }

  async retrieveUkPropertyAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business/property/nino/${nino}/uk-properties/${businessId}/annual/${taxYear}`, agencyId, userId, req);
  }

  async submitUkPropertyAnnualSummary(nino: string, businessId: string, taxYear: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('PUT', `/individuals/business/property/nino/${nino}/uk-properties/${businessId}/annual/${taxYear}`, agencyId, userId, req, body);
  }

  async listForeignPropertyBusinesses(nino: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/individuals/business/property/nino/${nino}/foreign-properties`, agencyId, userId, req);
  }

  async submitForeignPropertyPeriodicSummary(nino: string, businessId: string, periodStart: string, periodEnd: string, agencyId: string, userId: string, req: Request, body: Record<string, unknown>) {
    return this.hmrcClient.apiCall('POST', `/individuals/business/property/nino/${nino}/foreign-properties/${businessId}/period/${periodStart}/${periodEnd}`, agencyId, userId, req, body);
  }
}
