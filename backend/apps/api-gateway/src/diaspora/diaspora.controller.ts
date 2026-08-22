import { Controller, Get, Post, Body, Param, Delete, UseGuards, Req, BadRequestException, NotFoundException } from '@nestjs/common';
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

const DIASPORA_ROLES = ['agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor'];

@Controller('diaspora')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DiasporaController {
  constructor(private readonly svc: DiasporaService) {}

  @Post('quote')
  @Roles(...DIASPORA_ROLES)
  quote(@Body() body: any, @Req() req: any) {
    return this.svc.getQuote(body.fromCurrency, body.toCurrency, body.sourceAmount, req.user?.sub ?? req.user?.id);
  }

  @Post('transfer')
  @Roles(...DIASPORA_ROLES)
  initiate(@Body() body: any, @Req() req: any) {
    return this.svc.initiateTransfer(req.user?.sub ?? req.user?.id, body.type, body.sourceCurrency, body.sourceAmount, body.destCurrency, body.destCountry, body.propertyId, body.tenancyId);
  }

  @Post('transfer/initiate')
  @Roles(...DIASPORA_ROLES)
  async initiateV2(@Body() body: any, @Req() req: any) {
    const { fromCurrency, toCurrency, amount, purpose, recipient } = body;
    if (!fromCurrency || !toCurrency || !amount) {
      throw new BadRequestException('fromCurrency, toCurrency and amount are required');
    }
    const type = PURPOSE_TYPES[purpose] ?? 'remittance';
    const destCountry = CURRENCY_COUNTRY[toCurrency] ?? 'GB';

    const initiation = await this.svc.initiateTransfer(
      req.user?.sub ?? req.user?.id, type, fromCurrency, Number(amount), toCurrency, destCountry, body.propertyId, body.tenancyId,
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
  @Roles(...DIASPORA_ROLES)
  submit(@Param('intentId') id: string, @Body() body: any, @Req() req: any) {
    return this.svc.submitTransfer(id, req.user?.sub ?? req.user?.id, body);
  }

  @Post('transfer/:intentId/confirm')
  @Roles(...DIASPORA_ROLES)
  confirm(@Param('intentId') id: string, @Req() req: any) {
    return this.svc.confirmTransfer(id, req.user?.sub ?? req.user?.id);
  }

  @Get('rates')
  getLiveRates() {
    return this.svc.getLiveRates();
  }

  // ── Saved recipients (address book) ──
  @Get('recipients')
  @Roles(...DIASPORA_ROLES)
  listSavedRecipients(@Req() req: any) {
    return this.svc.getSavedRecipients(req.user?.sub ?? req.user?.id);
  }

  @Get('recipients/:id')
  @Roles(...DIASPORA_ROLES)
  async getSavedRecipient(@Param('id') id: string, @Req() req: any) {
    return this.svc.getSavedRecipient(req.user?.sub ?? req.user?.id, id);
  }

  @Post('recipients')
  @Roles(...DIASPORA_ROLES)
  createSavedRecipient(@Body() body: any, @Req() req: any) {
    return this.svc.createSavedRecipient(req.user?.sub ?? req.user?.id, body);
  }

  @Delete('recipients/:id')
  @Roles(...DIASPORA_ROLES)
  async deleteSavedRecipient(@Param('id') id: string, @Req() req: any) {
    return this.svc.deleteSavedRecipient(req.user?.sub ?? req.user?.id, id);
  }

}
