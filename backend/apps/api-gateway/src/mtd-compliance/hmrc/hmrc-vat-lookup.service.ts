import { Injectable } from '@nestjs/common';
import { HmrcClientService } from './hmrc-client.service';
import { Request } from 'express';

@Injectable()
export class HmrcVatLookupService {
  constructor(private hmrcClient: HmrcClientService) {}

  async checkVatNumber(vrn: string) {
    return this.hmrcClient.appRestrictedCall('GET', `/organisations/vat/check-vat-number/lookup/${vrn}`);
  }

  async checkVatNumberWithDate(vrn: string, checkDate: string) {
    return this.hmrcClient.appRestrictedCall('GET', `/organisations/vat/check-vat-number/lookup/${vrn}/${checkDate}`);
  }
}
