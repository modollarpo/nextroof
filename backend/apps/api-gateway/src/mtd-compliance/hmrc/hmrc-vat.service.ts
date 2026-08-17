import { Injectable, Logger } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcVatService {
  private readonly logger = new Logger(HmrcVatService.name);

  constructor(private hmrcClient: HmrcClientService) {}

  async retrieveVatObligations(vrn: string, agencyId: string, userId: string, req: Request, status?: string, from?: string, to?: string) {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/obligations${qs}`, agencyId, userId, req);
  }

  async submitVatReturn(vrn: string, agencyId: string, userId: string, req: Request, body: {
    periodKey: string;
    vatDuePublicFundedOrg: number;
    vatDueOtherOrg: number;
    totalValueSalesExVAT: number;
    totalValuePurchasesExVAT: number;
    totalValueGoodsSuppliedExVAT: number;
    totalAcquisitionsExVAT: number;
    vatDue: number;
    vatReclaimed: number;
    totalVatDue: number;
    netVatDue: number;
    totalSalesValueExVATAndReverseCharge: number;
    totalPurchasesValueExVATAndReverseCharge: number;
    totalValueGoodsSuppliedExVATAndReverseCharge: number;
    totalAcquisitionsExVATAndReverseCharge: number;
  }) {
    this.logger.log(`Submitting VAT return for VRN ${vrn}, period ${body.periodKey}`);
    return this.hmrcClient.apiCall('POST', `/organisations/vat/${vrn}/returns`, agencyId, userId, req, body);
  }

  async viewVatReturn(vrn: string, periodKey: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/returns/${periodKey}`, agencyId, userId, req);
  }

  async retrieveVatLiabilities(vrn: string, agencyId: string, userId: string, req: Request, from: string, to: string) {
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/liabilities?from=${from}&to=${to}`, agencyId, userId, req);
  }

  async retrieveVatPayments(vrn: string, agencyId: string, userId: string, req: Request, from: string, to: string) {
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/payments?from=${from}&to=${to}`, agencyId, userId, req);
  }

  async retrieveVatPenalties(vrn: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/penalties`, agencyId, userId, req);
  }

  async retrieveVatCustomerInformation(vrn: string, agencyId: string, userId: string, req: Request) {
    return this.hmrcClient.apiCall('GET', `/organisations/vat/${vrn}/customer-information`, agencyId, userId, req);
  }
}
