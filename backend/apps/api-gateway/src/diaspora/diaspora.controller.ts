import { Controller, Get, Post, Body, Param, UseGuards, Req, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { DiasporaService, TransferType } from './diaspora.service';

const PURPOSE_TYPES: Record<string, TransferType> = {
  rent_payment:      'rental_payment',
  property_purchase: 'property_purchase',
  maintenance:       'remittance',
  mortgage_payment:  'remittance',
  family_support:    'remittance',
  investment:        'investment',
};

const CURRENCY_COUNTRY: Record<string, string> = {
  NGN: 'NG', GHS: 'GH', KES: 'KE', ZAR: 'ZA', AED: 'AE', USD: 'US', EUR: 'FR', GBP: 'GB',
};

@Controller('diaspora')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DiasporaController {
  constructor(private readonly svc: DiasporaService) {}

  @Post('quote')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  quote(@Body() body: any, @Req() req: any) {
    return this.svc.getQuote(body.fromCurrency, body.toCurrency, body.sourceAmount, req.user.id);
  }

  @Post('transfer')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  initiate(@Body() body: any, @Req() req: any) {
    return this.svc.initiateTransfer(req.user.id, body.type, body.sourceCurrency, body.sourceAmount, body.destCurrency, body.destCountry, body.propertyId, body.tenancyId);
  }

  @Post('transfer/initiate')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  async initiateV2(@Body() body: any, @Req() req: any) {
    const { fromCurrency, toCurrency, amount, purpose, recipient } = body;
    if (!fromCurrency || !toCurrency || !amount) {
      throw new BadRequestException('fromCurrency, toCurrency and amount are required');
    }
    const type = PURPOSE_TYPES[purpose] ?? 'remittance';
    const destCountry = CURRENCY_COUNTRY[toCurrency] ?? 'GB';

    const initiation = await this.svc.initiateTransfer(
      req.user.id, type, fromCurrency, Number(amount), toCurrency, destCountry, body.propertyId, body.tenancyId,
    );
    await this.svc.saveRecipientDetails(initiation.intentId, recipient);

    return {
      id:                   initiation.intentId,
      intentId:             initiation.intentId,
      status:               initiation.status,
      nextStep:             initiation.nextStep,
      quoteId:              initiation.quoteId,
      complianceRequired:   !!initiation.complianceRequirements,
      complianceRequirements: initiation.complianceRequirements?.requiredDocuments ?? [],
      estimatedCompletion:  initiation.estimatedCompletion,
    };
  }

  @Post('transfer/:intentId/submit')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  submit(@Param('intentId') id: string, @Body() body: any, @Req() req: any) {
    return this.svc.submitTransfer(id, req.user.id, body);
  }

  @Post('transfer/:intentId/confirm')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  confirm(@Param('intentId') id: string, @Req() req: any) {
    return this.svc.confirmTransfer(id, req.user.id);
  }

  @Get('rates')
  getLiveRates() {
    return this.svc.getLiveRates();
  }

}
