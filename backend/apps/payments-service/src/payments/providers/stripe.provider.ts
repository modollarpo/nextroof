import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

@Injectable()
export class StripeProvider {
  private readonly logger = new Logger(StripeProvider.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(private config: ConfigService) {
    this.stripe = new Stripe(config.getOrThrow('STRIPE_SECRET_KEY'), { apiVersion: '2023-10-16' as any, typescript: true });
    this.webhookSecret = config.getOrThrow('STRIPE_WEBHOOK_SECRET');
  }

  async createPaymentIntent(data: { amount: number; currency: string; customerId?: string; metadata?: Record<string, string> }) {
    return this.stripe.paymentIntents.create({
      amount: Math.round(data.amount * 100),
      currency: data.currency.toLowerCase(),
      customer: data.customerId,
      metadata: data.metadata ?? {},
      automatic_payment_methods: { enabled: true },
    });
  }

  // ── US rent rail (defaults to ACH Direct Debit; fallback 'card' when the live
  //    account cannot run us_bank_account) ── Select via STRIPE_USD_RAIL.
  /** Creates a USD PaymentIntent that collects rent from the tenant's bank account (ACH) or card. */
  async createUsAchPaymentIntent(data: { amount: number; metadata?: Record<string, string> }) {
    if (!(data.amount > 0)) throw new BadRequestException('ACH amount must be greater than zero');
    const rail = (this.config.get<string>('STRIPE_USD_RAIL') ?? 'us_bank_account').toLowerCase();
    if (rail === 'card') {
      return this.stripe.paymentIntents.create({
        amount: Math.round(data.amount * 100),
        currency: 'usd',
        payment_method_types: ['card'],
        metadata: data.metadata ?? {},
      });
    }
    return this.stripe.paymentIntents.create({
      amount: Math.round(data.amount * 100),
      currency: 'usd',
      payment_method_types: ['us_bank_account'],
      payment_method_options: {
        us_bank_account: {
          verification_method: 'automatic',
          financial_connections: { permissions: ['payment_method'] },
        },
      },
      metadata: data.metadata ?? {},
    });
  }

  async confirmPaymentIntent(paymentIntentId: string, paymentMethod?: string) {
    return this.stripe.paymentIntents.confirm(
      paymentIntentId,
      paymentMethod ? { payment_method: paymentMethod } : undefined,
    );
  }

  async retrievePaymentIntent(paymentIntentId: string) {
    return this.stripe.paymentIntents.retrieve(paymentIntentId);
  }

  async createCheckoutSession(data: { amount: number; currency: string; reference: string; successUrl: string; cancelUrl: string }) {
    return this.stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: data.currency.toLowerCase(),
          product_data: { name: 'NextRoof wallet top-up' },
          unit_amount: Math.round(data.amount * 100),
        },
      }],
      metadata: { reference: data.reference },
      payment_intent_data: { metadata: { reference: data.reference } },
      success_url: data.successUrl,
      cancel_url: data.cancelUrl,
    });
  }

  async createCustomer(data: { email: string; name: string; phone?: string; metadata?: Record<string, string> }) {
    return this.stripe.customers.create({ email: data.email, name: data.name, phone: data.phone, metadata: data.metadata });
  }

  async createSetupIntent(customerId: string) {
    return this.stripe.setupIntents.create({ customer: customerId, automatic_payment_methods: { enabled: true } });
  }

  async issueVirtualCard(cardholderId: string, data: { currency: string; spendingLimits?: Stripe.Issuing.CardCreateParams.SpendingControls.SpendingLimit[] }) {
    return this.stripe.issuing.cards.create({
      cardholder: cardholderId, currency: data.currency.toLowerCase(),
      type: 'virtual', status: 'active',
      spending_controls: { spending_limits: data.spendingLimits ?? [] },
    });
  }

  async createCardholder(data: { name: string; email: string; billingAddress: Stripe.Issuing.CardholderCreateParams.Billing }) {
    return this.stripe.issuing.cardholders.create({ type: 'individual', name: data.name, email: data.email, billing: data.billingAddress });
  }

  constructWebhookEvent(payload: string | Buffer, signature: string): Stripe.Event {
    return this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
  }

  async refund(paymentIntentId: string, amountCents?: number) {
    return this.stripe.refunds.create({ payment_intent: paymentIntentId, amount: amountCents });
  }
}
