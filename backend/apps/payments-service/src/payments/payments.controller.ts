import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly pay: PaymentsService) {}

  @MessagePattern({ cmd: 'payments.myWallet' })
  myWallet(@Payload() data: { uid: string; regionCode?: string } | string) {
    const uid = typeof data === 'string' ? data : data.uid;
    const regionCode = typeof data === 'string' ? undefined : data.regionCode;
    return this.pay.getWalletByOwner(uid, regionCode);
  }

  @MessagePattern({ cmd: 'payments.getWallet' })
  getWallet(@Payload() data: { id: string, uid: string }) { 
    return this.pay.getWallet(data.id, data.uid); 
  }

  @MessagePattern({ cmd: 'payments.topup' })
  topup(@Payload() data: { id: string, dto: any, agencyId?: string }) { 
    return this.pay.initiateTopup({ ...data.dto, walletId: data.id, agencyId: data.agencyId }); 
  }

  @MessagePattern({ cmd: 'payments.transfer' })
  transfer(@Payload() data: { dto: any, uid: string, agencyId?: string }) { 
    return this.pay.transfer(data.dto, data.uid, data.agencyId); 
  }

  @MessagePattern({ cmd: 'payments.escrow' })
  escrow(@Payload() data: { walletId: string, dto: any, uid: string }) {
    return this.pay.createEscrow({ ...data.dto, fromWalletId: data.walletId });
  }

  @MessagePattern({ cmd: 'payments.releaseEscrow' })
  releaseEscrow(@Payload() data: { id: string, uid: string }) { 
    return this.pay.releaseEscrow(data.id, data.uid); 
  }

  @MessagePattern({ cmd: 'payments.transactions' })
  transactions(@Payload() data: { id: string, page: number, limit: number }) {
    return this.pay.getTransactions(data.id, data.page, data.limit);
  }

  @MessagePattern({ cmd: 'payments.statement' })
  statement(@Payload() data: { id: string, from: string, to: string }) {
    return this.pay.generateStatement(data.id, new Date(data.from), new Date(data.to));
  }

  @MessagePattern({ cmd: 'payments.issueCard' })
  issueCard(@Payload() data: { dto: any, uid: string }) { 
    return this.pay.issueVirtualCard(data.dto, data.uid); 
  }

  @MessagePattern({ cmd: 'payments.listCards' })
  listCards(@Payload() data: { uid: string }) { 
    return this.pay.listVirtualCards(data.uid); 
  }

  @MessagePattern({ cmd: 'payments.freezeCard' })
  freezeCard(@Payload() data: { id: string, uid: string }) { 
    return this.pay.freezeCard(data.id, data.uid); 
  }

  @MessagePattern({ cmd: 'payments.unfreezeCard' })
  unfreezeCard(@Payload() data: { id: string, uid: string }) { 
    return this.pay.unfreezeCard(data.id, data.uid); 
  }

  @MessagePattern({ cmd: 'payments.paystackWebhook' })
  paystackWebhook(@Payload() data: { raw?: string; sig?: string; body?: any }) {
    const raw = data.raw ?? (typeof data.body === 'string' ? data.body : JSON.stringify(data.body ?? ''));
    return this.pay.handlePaystackWebhook(raw, data.sig ?? '').then(() => ({ received: true }));
  }

  @MessagePattern({ cmd: 'payments.stripeWebhook' })
  stripeWebhook(@Payload() data: { raw?: string; sig?: string; body?: any }) {
    const raw = data.raw ?? (typeof data.body === 'string' ? data.body : JSON.stringify(data.body ?? ''));
    return this.pay.handleStripeWebhook(raw, data.sig ?? '').then(() => ({ received: true }));
  }

  @MessagePattern({ cmd: 'payments.flutterwaveWebhook' })
  flutterwaveWebhook(@Payload() data: { raw?: string; sig?: string }) {
    return this.pay.handleFlutterwaveWebhook(data.raw ?? '', data.sig ?? '').then(() => ({ received: true }));
  }

  @MessagePattern({ cmd: 'payments.paypalWebhook' })
  paypalWebhook(@Payload() data: { raw?: string; headers?: Record<string, string> }) {
    return this.pay.handlePaypalWebhook(data.raw ?? '', data.headers ?? {}).then(() => ({ received: true }));
  }
}
