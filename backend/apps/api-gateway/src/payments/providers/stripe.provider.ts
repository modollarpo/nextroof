// ============================================================
// StripeProvider — Full Stripe integration with multicurrency support
// Primary processor for all regions; fallback for Africa via Paystack
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';

const SUPPORTED_CURRENCIES = new Set([
  'usd','eur','gbp','aud','cad','chf','cny','dkk','hkd','inr','jpy',
  'krw','mxn','myr','ngn','sek','sgd','zar','aed','kes','ghs','all','amd',
  'ars','bob','brl','bwp','clp','cop','crc','czk','doge','dzd','egp',
  'etb','fim','pen','pgk','php','pln','ron','rwb','sar','twd','tnd',
  'try','tzs','uah','vef','vnd','xaf','xof','xpf','yer','zmw',
]);

export interface SubscriptionDetails {
  id: string;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  planName: string;
  currency: string;
  amount: number;
  clientSecret?: string;
}

@Injectable()
export class StripeProvider {
  private readonly logger = new Logger(StripeProvider.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(private config: ConfigService) {
    this.stripe = new Stripe(config.getOrThrow('STRIPE_SECRET_KEY'), { apiVersion: '2023-10-16' as any, typescript: true });
    this.webhookSecret = config.getOrThrow('STRIPE_WEBHOOK_SECRET');
  }

  // ── Currency validation ──────────────────────────────
  private normalizeCurrency(currency: string): string {
    const c = currency.toLowerCase().trim();
    if (!SUPPORTED_CURRENCIES.has(c)) {
      this.logger.warn(`Unsupported currency "${currency}" — defaulting to USD`);
      return 'usd';
    }
    return c;
  }

  private toStripeAmount(amount: number, currency: string): number {
    const c = this.normalizeCurrency(currency);
    const zeroDecimals = new Set(['jpy','krw','vnd','clp','pyg','xaf','xof','xpf','kcf','cdf','gnf','bif','rwf']);
    return zeroDecimals.has(c) ? Math.round(amount) : Math.round(amount * 100);
  }

  // ── Payment Methods ──────────────────────────────────
  async createPaymentIntent(data: { amount: number; currency: string; customerId?: string; metadata?: Record<string, string> }) {
    return this.stripe.paymentIntents.create({
      amount: this.toStripeAmount(data.amount, data.currency),
      currency: this.normalizeCurrency(data.currency),
      customer: data.customerId,
      metadata: data.metadata ?? {},
      automatic_payment_methods: { enabled: true },
    });
  }

  async createCustomer(data: { email: string; name: string; phone?: string; metadata?: Record<string, string> }) {
    return this.stripe.customers.create({ email: data.email, name: data.name, phone: data.phone, metadata: data.metadata });
  }

  async attachPaymentMethod(customerId: string, paymentMethodId: string) {
    const pm = await this.stripe.paymentMethods.attach(paymentMethodId, { customer: customerId });
    await this.stripe.customers.update(customerId, { invoice_settings: { default_payment_method: pm.id } });
    return pm;
  }

  async createSetupIntent(customerId: string) {
    return this.stripe.setupIntents.create({ customer: customerId, automatic_payment_methods: { enabled: true } });
  }

  // ── Subscriptions ─────────────────────────────────────
  async createSubscription(data: {
    customerId: string;
    priceId: string;
    paymentMethodId?: string;
    trialDays?: number;
    metadata?: Record<string, string>;
  }): Promise<SubscriptionDetails> {
    const params: Stripe.SubscriptionCreateParams = {
      customer: data.customerId,
      items: [{ price: data.priceId }],
      metadata: data.metadata ?? {},
      expand: ['latest_invoice.payment_intent'],
    };
    if (data.paymentMethodId) {
      params.default_payment_method = data.paymentMethodId;
      params.payment_behavior = 'default_incomplete';
      params.expand = [...(params.expand ?? []), 'pending_setup_intent'];
    }
    if (data.trialDays && data.trialDays > 0) {
      params.trial_period_days = data.trialDays;
    }
    const sub = await this.stripe.subscriptions.create(params);
    return this.mapSubscription(sub);
  }

  async updateSubscription(subscriptionId: string, data: {
    priceId?: string;
    prorationBehavior?: 'create_prorations' | 'none' | 'always_invoice';
    paymentMethodId?: string;
  }): Promise<SubscriptionDetails> {
    const params: Stripe.SubscriptionUpdateParams = {};
    if (data.priceId) {
      params.items = [{ price: data.priceId }];
    }
    if (data.prorationBehavior) {
      params.proration_behavior = data.prorationBehavior;
    }
    if (data.paymentMethodId) {
      params.default_payment_method = data.paymentMethodId;
    }
    const sub = await this.stripe.subscriptions.update(subscriptionId, params);
    return this.mapSubscription(sub);
  }

  async cancelSubscription(subscriptionId: string, invoiceCredit = true): Promise<SubscriptionDetails> {
    const sub = await this.stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
      ...(invoiceCredit ? { proration_behavior: 'none' } : {}),
    });
    return this.mapSubscription(sub);
  }

  async cancelSubscriptionImmediately(subscriptionId: string): Promise<SubscriptionDetails> {
    const sub = await (this.stripe.subscriptions as any).del(subscriptionId);
    return this.mapSubscription(sub);
  }

  async retrieveSubscription(subscriptionId: string): Promise<SubscriptionDetails> {
    const sub = await this.stripe.subscriptions.retrieve(subscriptionId);
    return this.mapSubscription(sub);
  }

  async listSubscriptions(customerId?: string, status?: string): Promise<SubscriptionDetails[]> {
    const params: Stripe.SubscriptionListParams = { limit: 100 };
    if (customerId) params.customer = customerId;
    if (status) params.status = status as any;
    const response = await this.stripe.subscriptions.list(params);
    return response.data.map(s => this.mapSubscription(s));
  }

  async createSubscriptionSchedule(data: {
    customerId: string;
    phases: Array<{ priceId: string; iterations?: number; endDate?: number }>;
  }): Promise<Stripe.SubscriptionSchedule> {
    return (this.stripe.subscriptionSchedules as any).create({
      customer: data.customerId,
      phases: data.phases,
    });
  }

  // ── Invoices ──────────────────────────────────────────
  async createInvoice(subscriptionId: string): Promise<Stripe.Invoice> {
    return this.stripe.invoices.create({ subscription: subscriptionId, auto_advance: true });
  }

  async finalizeInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    return this.stripe.invoices.finalizeInvoice(invoiceId);
  }

  async payInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    return this.stripe.invoices.pay(invoiceId as any);
  }

  async listInvoices(subscriptionId: string): Promise<Stripe.Invoice[]> {
    const invoices = await this.stripe.invoices.list({ subscription: subscriptionId, limit: 100 });
    return invoices.data;
  }

  // ── Payment Methods ──────────────────────────────────
  async detachPaymentMethod(paymentMethodId: string): Promise<Stripe.PaymentMethod> {
    return this.stripe.paymentMethods.detach(paymentMethodId);
  }

  listPaymentMethods(customerId: string): Promise<Stripe.ApiList<Stripe.PaymentMethod>> {
    return this.stripe.paymentMethods.list({ customer: customerId, type: 'card' });
  }

  // ── Customers ─────────────────────────────────────────
  async updateCustomer(customerId: string, data: { name?: string; phone?: string; metadata?: Record<string, string> }) {
    return this.stripe.customers.update(customerId, data);
  }

  // ── Webhooks ─────────────────────────────────────────
  constructWebhookEvent(payload: string | Buffer, signature: string): Stripe.Event {
    return this.stripe.webhooks.constructEvent(payload, signature, this.webhookSecret);
  }

  async refund(paymentIntentId: string, amountCents?: number) {
    return this.stripe.refunds.create({ payment_intent: paymentIntentId, amount: amountCents });
  }

  // ── Mapping ─────────────────────────────────────────
  private mapSubscription(sub: Stripe.Subscription): SubscriptionDetails {
    const latestPi = (sub.latest_invoice as any)?.payment_intent as Stripe.PaymentIntent | undefined;
    return {
      id: sub.id,
      status: sub.status,
      currentPeriodStart: new Date(sub.current_period_start * 1000),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      planName: (sub.items.data[0]?.price?.object === 'price') ?
        ((sub.items.data[0].price as Stripe.Price).nickname ?? 'Unknown') : 'Unknown',
      currency: sub.currency.toUpperCase(),
      amount: sub.items.data[0]?.price?.unit_amount
        ? sub.items.data[0].price.unit_amount / 100 : 0,
      clientSecret: latestPi?.client_secret ?? undefined,
    };
  }
}

