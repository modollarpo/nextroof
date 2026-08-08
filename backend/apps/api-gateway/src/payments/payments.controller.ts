import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe, Inject } from '@nestjs/common';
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

@ApiTags('Payments') @ApiBearerAuth()
@Controller() @UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(
    @Inject('PAYMENTS_SERVICE') private readonly paymentsClient: ClientProxy,
    private readonly paymentsService: PaymentsService,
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
  myWallet(@CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.myWallet' }, uid));
  }

  @Get('wallets/:id')
  getWallet(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.getWallet' }, { id, uid }));
  }

  @Post('wallets/:id/topup')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  topup(@Param('id', ParseUUIDPipe) id: string, @Body() dto: TopupDto, @AgencyId() agencyId: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.topup' }, { id, dto, agencyId }));
  }

  @Post('wallets/transfer')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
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
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  issueCard(@Body() dto: IssueCardDto, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.issueCard' }, { dto, uid }));
  }

  @Patch('virtual-cards/:id/freeze') @Roles('agent','property_manager','admin','super_admin','landlord','tenant') @HttpCode(204)
  freezeCard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.freezeCard' }, { id, uid }));
  }

  @Patch('virtual-cards/:id/unfreeze') @Roles('agent','property_manager','admin','super_admin','landlord','tenant') @HttpCode(204)
  unfreezeCard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.unfreezeCard' }, { id, uid }));
  }

  @Post('payments/webhooks/paystack') @Public() @HttpCode(200)
  paystackWebhook(@Body() body: any, @Query('signature') sig: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.paystackWebhook' }, { body, sig }));
  }

  @Post('payments/webhooks/stripe') @Public() @HttpCode(200)
  stripeWebhook(@Body() body: any, @Query('signature') sig: string) { 
    return firstValueFrom(this.paymentsClient.send({ cmd: 'payments.stripeWebhook' }, { body, sig }));
  }
}
