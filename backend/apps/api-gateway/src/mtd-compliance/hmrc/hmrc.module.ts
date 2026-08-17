import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HmrcToken } from './hmrc-auth.entity';
import { HmrcAuthService } from './hmrc-auth.service';
import { HmrcAuthController } from './hmrc-auth.controller';
import { HmrcClientService } from './hmrc-client.service';
import { HmrcFraudHeadersService } from './hmrc-fraud-headers.service';
import { HmrcVatService } from './hmrc-vat.service';
import { HmrcAgentService } from './hmrc-agent.service';
import { HmrcIncomeTaxService } from './hmrc-income-tax.service';
import { HmrcPropertyService } from './hmrc-property.service';
import { HmrcObligationsService } from './hmrc-obligations.service';
import { HmrcLossesService } from './hmrc-losses.service';
import { HmrcVatLookupService } from './hmrc-vat-lookup.service';
import { HmrcFraudValidationService } from './hmrc-fraud-validation.service';

@Module({
  imports: [TypeOrmModule.forFeature([HmrcToken])],
  controllers: [HmrcAuthController],
  providers: [
    HmrcAuthService,
    HmrcClientService,
    HmrcFraudHeadersService,
    HmrcVatService,
    HmrcAgentService,
    HmrcIncomeTaxService,
    HmrcPropertyService,
    HmrcObligationsService,
    HmrcLossesService,
    HmrcVatLookupService,
    HmrcFraudValidationService,
  ],
  exports: [
    HmrcAuthService,
    HmrcClientService,
    HmrcVatService,
    HmrcAgentService,
    HmrcIncomeTaxService,
    HmrcPropertyService,
    HmrcObligationsService,
    HmrcLossesService,
    HmrcVatLookupService,
    HmrcFraudValidationService,
  ],
})
export class HmrcModule {}
