import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe, Inject, Req, Headers, HttpException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { TopupDto, TransferDto, EscrowDto, IssueCardDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';
import { ObUsageService } from '../ob-usage/ob-usage.service';
import { meteredRates } from '../billing/billing.service';

@ApiTags('Payments') @ApiBearerAuth()
@Controller() @UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(
    @Inject('PAYMENTS_SERVICE') private readonly paymentsClient: ClientProxy,
    private readonly paymentsService: PaymentsService,
    private readonly usage: ObUsageService,
  ) {}

  @Get('payments/receipts')
  receipts(
    @CurrentUser('sub') uid: string,
    @Query('search') search?: string,
    @Query('type') type?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    return this.paymentsService.listReceipts(uid, {
      search,
      type,
      limit: Number.isFinite(parsedLimit) && parsedLimit! > 0 ? parsedLimit : 100,
    });
  }

  @Get('wallets/my')
  myWallet(@CurrentUser('sub') uid: string, @Headers('x-region-code') regionCode?: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.myWallet' }, { uid, regionCode }));
  }

  @Get('wallets/:id')
  getWallet(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.getWallet' }, { id, uid }));
  }

  @Post('wallets/:id/topup')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor')
  topup(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TopupDto, @AgencyId() agencyId: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.topup' }, { id, dto, agencyId }));
  }

  @Post('wallets/transfer')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor')
  transfer(@Body() dto: TransferDto, @CurrentUser('sub') uid: string, @AgencyId() agencyId: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.transfer' }, { dto, uid, agencyId }));
  }

  @Post('wallets/:id/escrow') @Roles('agent','property_manager','admin','super_admin')
  escrow(@Param('id', ParseUUIDPipe) walletId: string, @Body() dto: EscrowDto, @CurrentUser('sub') uid: string) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.escrow' }, { walletId, dto, uid }));
  }

  @Post('escrow/:id/release') @Roles('agent','property_manager','admin','super_admin')
  releaseEscrow(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.releaseEscrow' }, { id, uid }));
  }

  @Get('wallets/:id/transactions')
  transactions(@Param('id', ParseUUIDPipe) id: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.transactions' }, { id, page, limit }));
  }

  @Get('wallets/:id/statement')
  statement(@Param('id', ParseUUIDPipe) id: string, @Query('from') from: string, @Query('to') to: string) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.statement' }, { id, from, to }));
  }

  @Post('virtual-cards')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor')
  issueCard(@Body() dto: IssueCardDto, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.issueCard' }, { dto, uid }));
  }

  @Get('virtual-cards') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor')
  listCards(@CurrentUser('sub') uid: string) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.listCards' }, { uid }));
  }

  @Patch('virtual-cards/:id/freeze') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor') @HttpCode(204)
  freezeCard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.freezeCard' }, { id, uid }));
  }

  @Patch('virtual-cards/:id/unfreeze') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer','investor','developer','contractor') @HttpCode(204)
  unfreezeCard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.unfreezeCard' }, { id, uid }));
  }

  @Post('payments/webhooks/paystack') @Public() @HttpCode(200)
  paystackWebhook(@Req() req: any) {
    const raw = (req.rawBody as Buffer)?.toString('utf8') ?? JSON.stringify(req.body ?? {});
    const sig = (req.headers['x-paystack-signature'] as string) ?? '';
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.paystackWebhook' }, { raw, sig }));
  }

  @Post('payments/webhooks/stripe') @Public() @HttpCode(200)
  stripeWebhook(@Req() req: any) {
    const raw = (req.rawBody as Buffer)?.toString('utf8') ?? JSON.stringify(req.body ?? {});
    const sig = (req.headers['stripe-signature'] as string) ?? '';
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.stripeWebhook' }, { raw, sig }));
  }

  @Post('payments/webhooks/flutterwave') @Public() @HttpCode(200)
  flutterwaveWebhook(@Req() req: any) {
    const raw = (req.rawBody as Buffer)?.toString('utf8') ?? JSON.stringify(req.body ?? {});
    const sig = (req.headers['verif-hash'] as string) ?? '';
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.flutterwaveWebhook' }, { raw, sig }));
  }

  @Post('payments/webhooks/paypal') @Public() @HttpCode(200)
  paypalWebhook(@Req() req: any) {
    const raw = (req.rawBody as Buffer)?.toString('utf8') ?? JSON.stringify(req.body ?? {});
    const headers: Record<string, string> = {};
    for (const h of ['paypal-transmission-id', 'paypal-transmission-time', 'paypal-transmission-sig', 'paypal-auth-algo', 'paypal-cert-url', 'paypal-crt-id']) {
      headers[h] = (req.headers[h] as string) ?? '';
    }
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.paypalWebhook' }, { raw, headers }));
  }

  // ── Open Banking Payment Initiation (Plaid, tenant → landlord A2A) ──
  @Post('payments/open-banking/initiate')
  @Roles('tenant', 'agent', 'property_manager', 'admin', 'super_admin', 'landlord')
  openBankingInitiate(
    @Body() body: any,
    @CurrentUser('sub') uid: string,
    @AgencyId() agencyId: string,
  ) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.openBanking.initiate' }, { ...body, actorId: uid, agencyId }),
    ).then(async (result: any) => {
      const rates = meteredRates(body?.currency ?? 'GBP', 'paymentInitiation') as any;
      await this.usage.log({
        userId: uid,
        agencyId: agencyId ?? null,
        tenancyId: body?.tenancyId ?? null,
        provider: 'plaid',
        product: 'payment_initiation',
        reference: result?.paymentId ?? undefined,
        currency: body?.currency ?? 'GBP',
        costApplied: rates.cost,
        priceApplied: rates.price,
        metadata: { amount: body?.amount },
      });
      return result;
    }, (err: any) => {
      throw new HttpException(err?.message ?? 'Open Banking payment failed', err?.statusCode ?? 500);
    });
  }

  @Get('payments/open-banking/status/:paymentId')
  @Roles('tenant', 'agent', 'property_manager', 'admin', 'super_admin', 'landlord')
  openBankingStatus(@Param('paymentId') paymentId: string) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.openBanking.status' }, { paymentId }));
  }

  @Post('payments/open-banking/simulate/:paymentId')
  @Roles('admin', 'super_admin')
  openBankingSimulate(@Param('paymentId') paymentId: string, @Body('newStatus') newStatus: string) {
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.openBanking.simulate' }, { paymentId, newStatus }));
  }

  @Post('payments/webhooks/plaid') @Public() @HttpCode(200)
  plaidWebhook(@Req() req: any) {
    const raw = (req.rawBody as Buffer)?.toString('utf8') ?? JSON.stringify(req.body ?? {});
    const signature = (req.headers['plaid-verification'] as string) ?? '';
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.plaidWebhook' }, { raw, signature }));
  }

  // ── USD rent via Stripe ACH Direct Debit (Plaid cannot initiate US ACH) ──
  @Post('payments/usd/ach-intent')
  @Roles('tenant', 'agent', 'property_manager', 'admin', 'super_admin', 'landlord')
  usdAchIntent(
    @Body() body: any,
    @CurrentUser('sub') uid: string,
    @AgencyId() agencyId: string,
  ) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.usdAch.initiate' }, { ...body, agencyId }),
    ).then(async (result: any) => {
      const rates = meteredRates('USD', 'paymentInitiation') as any;
      await this.usage.log({
        userId: uid,
        agencyId: agencyId ?? null,
        tenancyId: body?.tenancyId ?? null,
        provider: 'stripe',
        product: 'payment_initiation',
        reference: result?.paymentIntentId ?? undefined,
        currency: 'USD',
        costApplied: rates.cost,
        priceApplied: rates.price,
        metadata: { amount: body?.amount, rail: 'stripe_ach' },
      });
      return result;
    }, (err: any) => {
      throw new HttpException(err?.message ?? 'USD ACH payment failed', err?.statusCode ?? 500);
    });
  }

  @Post('payments/usd/ach-confirm/:paymentIntentId')
  @Roles('admin', 'super_admin')
  usdAchConfirm(@Param('paymentIntentId') paymentIntentId: string, @Body('paymentMethod') paymentMethod?: string) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.usdAch.confirm' }, { paymentIntentId, paymentMethod }),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'USD ACH confirmation failed', err?.statusCode ?? 500);
    });
  }

  // ── Wise cross-border / diaspora payout rail ──
  @Post('payments/wise/quote')
  @Roles('admin', 'super_admin', 'agent')
  wiseQuote(@Body() body: any) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.quote' }, body ?? {}),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise quote failed', err?.statusCode ?? 500);
    });
  }

  @Post('payments/wise/recipient')
  @Roles('admin', 'super_admin', 'agent')
  wiseRecipient(@Body() body: any) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.recipient' }, body ?? {}),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise recipient creation failed', err?.statusCode ?? 500);
    });
  }

  @Post('payments/wise/transfer')
  @Roles('admin', 'super_admin')
  wiseTransfer(@Body() body: any) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.transfer' }, body ?? {}),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise transfer failed', err?.statusCode ?? 500);
    });
  }

  @Get('payments/wise/transfer/:id')
  @Roles('admin', 'super_admin', 'agent')
  wiseTransferStatus(@Param('id') id: string) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.transferStatus' }, { transferId: id }),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise transfer lookup failed', err?.statusCode ?? 500);
    });
  }

  @Get('payments/wise/balances')
  @Roles('admin', 'super_admin')
  wiseBalances() {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.balances' }, {}),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise balances lookup failed', err?.statusCode ?? 500);
    });
  }

  @Get('payments/wise/bank-details/:currency')
  @Roles('admin', 'super_admin')
  wiseBankDetails(@Param('currency') currency: string) {
    return firstValueFrom(
      this.paymentsClient.send({ cmd: 'payments.wise.bankDetails' }, { currency }),
    ).catch((err: any) => {
      throw new HttpException(err?.message ?? 'Wise bank details lookup failed', err?.statusCode ?? 500);
    });
  }
}
