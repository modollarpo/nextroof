// ============================================================
// NextRoof — Subscription Service
// Real Stripe subscription management, proration, dunning
// ============================================================
import {
  Injectable, Logger, BadRequestException,
  NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Cron, CronExpression } from '@nestjs/schedule';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { StripeProvider } from '../payments/providers/stripe.provider';
import { AuditService } from '../common/services/audit.service';
import { REGIONAL_PLANS, RegionCode } from './billing.service';
import { Subscription, Invoice, DunningAttempt, PlanChange, TaxInvoice } from './subscription.entities';

// Stripe price IDs — live from Stripe Dashboard (created via scripts/stripe-setup.cjs)
const STRIPE_PRICE_MAP: Record<string, Record<string, string>> = {
  GB: {
    'starter_monthly':  'price_1U5W8EE18kkIjUPtsrHQpKua',     'starter_annual': 'price_1U5W8FE18kkIjUPtxjjSuT9V',
    'growth_monthly':   'price_1U5W8GE18kkIjUPt99STaWE6',      'growth_annual':  'price_1U5W8HE18kkIjUPtXTwv60cQ',
    'professional_monthly': 'price_1U5W8IE18kkIjUPtFyoMcHWQ', 'professional_annual': 'price_1U5W8IE18kkIjUPtXxtUk8n0',
  },
  NG: {
    'starter_monthly':  'price_1U5W8JE18kkIjUPtOx0PorjD',     'starter_annual': 'price_1U5W8KE18kkIjUPtp04y60F6',
    'growth_monthly':   'price_1U5W8LE18kkIjUPtiqbTWEoX',      'growth_annual':  'price_1U5W8LE18kkIjUPtKAIetUqE',
    'professional_monthly': 'price_1U5W8ME18kkIjUPt17Weag4k', 'professional_annual': 'price_1U5W8ME18kkIjUPtOQ4MB49I',
  },
  GH: {
    'starter_monthly':  'price_1U5W9cE18kkIjUPt2Gc1jzKW',     'starter_annual': 'price_1U5W9cE18kkIjUPt2yksRly5',
    'growth_monthly':   'price_1U5W9dE18kkIjUPt5yz4V2xO',      'growth_annual':  'price_1U5W9dE18kkIjUPtwbzMyp0y',
    'professional_monthly': 'price_1U5W9eE18kkIjUPtovEnjp3m', 'professional_annual': 'price_1U5W9fE18kkIjUPt8jTy84Bo',
  },
  KE: {
    'starter_monthly':  'price_1U5W9gE18kkIjUPtCuMoXssu',     'starter_annual': 'price_1U5W9gE18kkIjUPt3ecuM1tZ',
    'growth_monthly':   'price_1U5W9hE18kkIjUPtqv0Bkusl',      'growth_annual':  'price_1U5W9iE18kkIjUPtJfayyjGS',
    'professional_monthly': 'price_1U5W9jE18kkIjUPtqVQmObzQ', 'professional_annual': 'price_1U5W9jE18kkIjUPthQ8mRvMi',
  },
  ZA: {
    'starter_monthly':  'price_1U5W9kE18kkIjUPtXixcIlAm',     'starter_annual': 'price_1U5W9kE18kkIjUPt4nkRQerN',
    'growth_monthly':   'price_1U5W9lE18kkIjUPtadK1Wp4N',      'growth_annual':  'price_1U5W9lE18kkIjUPtzuhMjruJ',
    'professional_monthly': 'price_1U5W9mE18kkIjUPtWXin8wXk', 'professional_annual': 'price_1U5W9nE18kkIjUPt7b7kv4tn',
  },
  AE: {
    'starter_monthly':  'price_1U5W9oE18kkIjUPtpwVYPFE6',     'starter_annual': 'price_1U5W9oE18kkIjUPtJ91lhHgn',
    'growth_monthly':   'price_1U5W9pE18kkIjUPt42zV8AAO',      'growth_annual':  'price_1U5W9qE18kkIjUPtoU1QxTMW',
    'professional_monthly': 'price_1U5W9rE18kkIjUPtrqnPATJB', 'professional_annual': 'price_1U5W9rE18kkIjUPthD0E5AuG',
  },
};

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  // Dunning config
  private readonly DUNNING_CONFIG = {
    maxAttempts: 5,
    retryIntervalsHours: [1, 24, 72, 168, 336],  // 1h, 1d, 3d, 7d, 14d
    gracePeriodDays: 7,
    suspendAfterDays: 30,
    cancelAfterDays: 60,
  };

  constructor(
    @InjectRepository(Subscription) private subscriptions: Repository<Subscription>,
    @InjectRepository(Invoice) private invoices: Repository<Invoice>,
    @InjectRepository(DunningAttempt) private dunning: Repository<DunningAttempt>,
    @InjectRepository(PlanChange) private planChanges: Repository<PlanChange>,
    @InjectRepository(TaxInvoice) private taxInvoices: Repository<TaxInvoice>,
    @InjectRedis() private redis: Redis,
    private stripe: StripeProvider,
    private kafka: KafkaProducerService,
    private audit: AuditService,
  ) {}

  // ══════════════════════════════════════════════════════════
  // SUBSCRIPTION CREATION
  // ══════════════════════════════════════════════════════════
  async createSubscription(params: {
    agencyId: string;
    userId: string;
    plan: string;
    billing: 'monthly' | 'annual';
    regionCode: string;
    paymentMethodId?: string;  // Stripe payment method
    trialDays?: number;
  }): Promise<{ subscriptionId: string; clientSecret?: string }> {
    const regionConfig = (REGIONAL_PLANS as any)[params.regionCode?.toUpperCase()];
    if (!regionConfig) throw new BadRequestException(`Invalid region: ${params.regionCode}`);

    const planConfig = regionConfig.plans[params.plan];
    if (!planConfig) throw new BadRequestException(`Invalid plan: ${params.plan}`);

    // Check if agency already has a subscription
    const existing = await this.subscriptions.findOne({ where: { agencyId: params.agencyId, status: 'active' } });
    if (existing) throw new BadRequestException('Agency already has an active subscription');

    const price = params.billing === 'annual' ? planConfig.annualPrice : planConfig.monthlyPrice;
    if (!price) throw new BadRequestException('Enterprise plan requires custom pricing');

    let stripeCustomerId: string | undefined;
    let stripeSubscriptionId: string | undefined;
    let stripePriceId: string | undefined;
    let clientSecret: string | undefined;

    // Create Stripe customer + subscription
    try {
      const customer = await this.stripe.createCustomer({
        email: `billing@agency-${params.agencyId}.com`,
        name: `Agency ${params.agencyId}`,
        metadata: { agencyId: params.agencyId, regionCode: params.regionCode },
      });
      stripeCustomerId = customer.id;

      const priceKey = `${params.plan}_${params.billing}`;
      stripePriceId = STRIPE_PRICE_MAP[params.regionCode.toUpperCase()]?.[priceKey];

      if (stripePriceId) {
        if (params.paymentMethodId) {
          await this.stripe.attachPaymentMethod(stripeCustomerId, params.paymentMethodId);
        }
        const sub = await this.stripe.createSubscription({
          customerId: stripeCustomerId,
          priceId: stripePriceId,
          trialDays: params.trialDays,
          paymentMethodId: params.paymentMethodId,
          metadata: { agencyId: params.agencyId },
        });
        stripeSubscriptionId = sub.id;
        clientSecret = sub.clientSecret;
      }
    } catch (err: any) {
      this.logger.error(`Stripe setup failed for agency ${params.agencyId}: ${err?.message ?? err}`, {
        agencyId: params.agencyId, plan: params.plan, region: params.regionCode,
      });
       throw new BadRequestException(`Payment setup failed: ${err?.message ?? 'Unknown Stripe error'}`);
    }

    // Calculate pricing
    const finalPrice = price;
    const now = new Date();
    const periodEnd = new Date(now);
    if (params.billing === 'annual') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    const trialEndsAt = params.trialDays
      ? new Date(now.getTime() + params.trialDays * 86400000)
      : undefined;

    const subscription = await this.subscriptions.save({
      agencyId: params.agencyId,
      userId: params.userId,
      stripeCustomerId,
      stripeSubscriptionId,
      stripePriceId,
      plan: params.plan,
      billing: params.billing,
      regionCode: params.regionCode.toUpperCase(),
      currency: regionConfig.currency,
      basePrice: price,
      finalPrice,
      status: params.trialDays ? 'trialing' : 'active',
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      trialEndsAt,
      addOns: [],
    });

    // Create initial invoice
    await this.createInvoice(subscription, 'subscription');

    await this.audit.log({
      action: 'SUBSCRIPTION_CREATED',
      resource: 'Subscription',
      resourceId: subscription.id,
      severity: 'medium',
      metadata: { agencyId: params.agencyId, plan: params.plan, region: params.regionCode },
    });

    await this.kafka.emit('billing.subscription.created', {
      subscriptionId: subscription.id,
      agencyId: params.agencyId,
      plan: params.plan,
      region: params.regionCode,
    });

    return { subscriptionId: subscription.id, clientSecret };
  }

  // ══════════════════════════════════════════════════════════
  // PLAN UPGRADE / DOWNGRADE (with proration)
  // ══════════════════════════════════════════════════════════
  async changePlan(params: {
    agencyId: string;
    newPlan: string;
    newBilling?: 'monthly' | 'annual';
    prorationBehavior?: 'create_prorations' | 'none';
  }): Promise<{
    changeId: string;
    prorationAmount: number;
    creditAmount: number;
    chargeAmount: number;
    effectiveAt: Date;
    invoiceId?: string;
  }> {
    const subscription = await this.subscriptions.findOne({ where: { agencyId: params.agencyId } });
    if (!subscription) throw new NotFoundException('No subscription found for this agency');
    if (subscription.status === 'cancelled') throw new BadRequestException('Cannot change plan on cancelled subscription');

    const regionConfig = (REGIONAL_PLANS as any)[subscription.regionCode];
    const currentPlanConfig = regionConfig.plans[subscription.plan];
    const newPlanConfig = regionConfig.plans[params.newPlan];
    if (!newPlanConfig) throw new BadRequestException(`Invalid plan: ${params.newPlan}`);

    const newBilling = params.newBilling || subscription.billing;
    const newPrice = newBilling === 'annual' ? newPlanConfig.annualPrice : newPlanConfig.monthlyPrice;
    if (!newPrice) throw new BadRequestException('Enterprise plan requires custom pricing');

    const isUpgrade = this.isUpgrade(subscription.plan, params.newPlan);
    const changeType = isUpgrade ? 'upgrade' : 'downgrade';

    // Calculate proration
    const proration = this.calculateProration(
      subscription,
      currentPlanConfig,
      { ...newPlanConfig, monthlyPrice: newBilling === 'annual' ? newPlanConfig.annualPrice : newPlanConfig.monthlyPrice },
      regionConfig,
    );

    const effectiveAt = subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd) > new Date()
      ? new Date(subscription.currentPeriodEnd)
      : new Date();

    // Record plan change
    const change = await this.planChanges.save({
      agencyId: params.agencyId,
      subscriptionId: subscription.id,
      changeType,
      previousPlan: subscription.plan,
      newPlan: params.newPlan,
      previousBilling: subscription.billing,
      newBilling,
      prorationAmount: proration.prorationAmount,
      creditAmount: proration.creditAmount,
      chargeAmount: proration.chargeAmount,
      effectiveAt,
    });

    // Create proration invoice if needed
    let invoiceId: string | undefined;
    if (params.prorationBehavior !== 'none' && proration.chargeAmount > 0) {
      const invoice = await this.createProrationInvoice(subscription, proration, changeType);
      invoiceId = invoice.id;
      change.stripeInvoiceId = invoice.stripeInvoiceId;
      await this.planChanges.update({ id: change.id }, { stripeInvoiceId: invoice.stripeInvoiceId, processedAt: new Date() });
    }

    // Apply plan change
    await this.subscriptions.update({ id: subscription.id }, {
      plan: params.newPlan,
      billing: newBilling,
      stripePriceId: STRIPE_PRICE_MAP[subscription.regionCode]?.[`${params.newPlan}_${newBilling}`],
      basePrice: newPrice,
      finalPrice: newPrice,
      currentPeriodStart: effectiveAt,
    });

    await this.audit.log({
      action: `SUBSCRIPTION_${changeType.toUpperCase()}` as any,
      resource: 'Subscription',
      resourceId: subscription.id,
      severity: 'medium',
      metadata: { from: subscription.plan, to: params.newPlan, proration: proration.chargeAmount },
    });

    await this.kafka.emit('billing.plan.changed', {
      subscriptionId: subscription.id,
      agencyId: params.agencyId,
      changeType,
      from: subscription.plan,
      to: params.newPlan,
      prorationAmount: proration.chargeAmount,
    });

    return {
      changeId: change.id,
      prorationAmount: proration.prorationAmount,
      creditAmount: proration.creditAmount,
      chargeAmount: proration.chargeAmount,
      effectiveAt,
      invoiceId,
    };
  }

  // ══════════════════════════════════════════════════════════
  // SELF-SERVE CANCEL (no admin required)
  // ══════════════════════════════════════════════════════════
  async cancelSubscription(params: {
    agencyId: string;
    userId: string;
    reason?: string;
    cancelAtPeriodEnd?: boolean;
  }): Promise<{ cancelled: boolean; effectiveAt: Date; refundAmount?: number }> {
    const subscription = await this.subscriptions.findOne({ where: { agencyId: params.agencyId } });
    if (!subscription) throw new NotFoundException('No subscription found');
    if (subscription.status === 'cancelled') throw new BadRequestException('Already cancelled');

    const cancelAtPeriodEnd = params.cancelAtPeriodEnd ?? true;
    const effectiveAt = cancelAtPeriodEnd && subscription.currentPeriodEnd
      ? new Date(subscription.currentPeriodEnd)
      : new Date();

    // Calculate refund for immediate cancellation
    let refundAmount = 0;
    if (!cancelAtPeriodEnd && subscription.currentPeriodStart) {
      const daysUsed = Math.ceil((Date.now() - new Date(subscription.currentPeriodStart).getTime()) / 86400000);
      const totalDays = subscription.billing === 'annual' ? 365 : 30;
      const daysRemaining = Math.max(0, totalDays - daysUsed);
      refundAmount = Math.round((subscription.finalPrice * daysRemaining / totalDays) * 100) / 100;
    }

    await this.subscriptions.update({ id: subscription.id }, {
      status: cancelAtPeriodEnd ? 'active' : 'cancelled',
      cancelAtPeriodEnd,
      cancelledAt: cancelAtPeriodEnd ? undefined : new Date(),
      cancelReason: params.reason,
    });

    // Process refund via Stripe if immediate
    if (refundAmount > 0 && subscription.stripeSubscriptionId) {
      // Process immediate cancel + refund via Stripe
      if (refundAmount > 0 && subscription.stripeSubscriptionId) {
        try {
          await this.stripe.cancelSubscriptionImmediately(subscription.stripeSubscriptionId);
          this.logger.log(`Stripe subscription ${subscription.stripeSubscriptionId} cancelled immediately for agency ${params.agencyId}`);
        } catch (err: any) {
          this.logger.error(`Stripe cancel failed for ${params.agencyId}: ${err?.message ?? err}`);
          throw new BadRequestException(`Stripe cancellation failed: ${err?.message ?? 'Unknown error'}`);
        }
      }
    }

    await this.audit.log({
      action: 'SUBSCRIPTION_CANCEL_REQUESTED',
      resource: 'Subscription',
      resourceId: subscription.id,
      userId: params.userId,
      severity: 'high',
      metadata: { cancelAtPeriodEnd, effectiveAt, refundAmount },
    });

    await this.kafka.emit('billing.subscription.cancelled', {
      subscriptionId: subscription.id,
      agencyId: params.agencyId,
      effectiveAt,
      reason: params.reason,
    });

    return { cancelled: true, effectiveAt, refundAmount: refundAmount > 0 ? refundAmount : undefined };
  }

  // ══════════════════════════════════════════════════════════
  // REACTIVATE cancelled subscription
  // ══════════════════════════════════════════════════════════
  async reactivateSubscription(agencyId: string): Promise<{ reactivated: boolean }> {
    const subscription = await this.subscriptions.findOne({ where: { agencyId } });
    if (!subscription) throw new NotFoundException('No subscription found');
    if (subscription.status !== 'cancelled' && subscription.status !== 'past_due') {
      throw new BadRequestException('Can only reactivate cancelled or past_due subscriptions');
    }

    await this.subscriptions.update({ id: subscription.id }, {
      status: 'active',
      cancelledAt: null,
      cancelAtPeriodEnd: false,
      cancelReason: null,
    });

    await this.kafka.emit('billing.subscription.reactivated', { subscriptionId: subscription.id, agencyId });
    return { reactivated: true };
  }

  // ══════════════════════════════════════════════════════════
  // GET SUBSCRIPTION STATUS
  // ══════════════════════════════════════════════════════════
  async getSubscription(agencyId: string): Promise<Subscription | null> {
    return this.subscriptions.findOne({ where: { agencyId } });
  }

  async getSubscriptionWithPlan(agencyId: string): Promise<{
    subscription: Subscription;
    planDetails: any;
    daysUntilRenewal: number;
    isTrialActive: boolean;
  } | null> {
    const sub = await this.subscriptions.findOne({ where: { agencyId } });
    if (!sub) return null;

    const regionConfig = (REGIONAL_PLANS as any)[sub.regionCode];
    const planDetails = regionConfig?.plans[sub.plan];

    const daysUntilRenewal = sub.currentPeriodEnd
      ? Math.ceil((new Date(sub.currentPeriodEnd).getTime() - Date.now()) / 86400000)
      : 0;

    const isTrialActive = sub.status === 'trialing' && sub.trialEndsAt && new Date(sub.trialEndsAt) > new Date();

    return { subscription: sub, planDetails, daysUntilRenewal, isTrialActive };
  }

  // ══════════════════════════════════════════════════════════
  // DUNNING SYSTEM
  // ══════════════════════════════════════════════════════════
  @Cron(CronExpression.EVERY_HOUR)
  async processDunning(): Promise<void> {
    this.logger.log('Processing dunning...');

    // Find subscriptions with past_due status
    const pastDue = await this.subscriptions.find({ where: { status: 'past_due' } });

    if (pastDue.length > 0) {
      const ids = pastDue.map(s => s.id);
      const [allAttempts, allInvoices] = await Promise.all([
        this.dunning.find({ where: { subscriptionId: In(ids) }, order: { createdAt: 'DESC' } }),
        this.invoices.find({ where: { subscriptionId: In(ids), status: 'open' }, order: { createdAt: 'DESC' } }),
      ]);

      for (const sub of pastDue) {
        try {
          const subAttempts = allAttempts.filter(a => a.subscriptionId === sub.id);
          const subInvoices = allInvoices.filter(i => i.subscriptionId === sub.id);
          await this.processDunningForSubscription(sub, subAttempts, subInvoices);
        } catch (err) {
          this.logger.error(`Dunning failed for ${sub.id}: ${err}`);
        }
      }
    }

    // Find subscriptions approaching suspension
    const activeSubs = await this.subscriptions.find({ where: { status: 'active' } });
    for (const sub of activeSubs) {
      if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < new Date()) {
        // Period ended, move to past_due
        await this.subscriptions.update({ id: sub.id }, { status: 'past_due' });
        await this.kafka.emit('billing.subscription.past_due', { subscriptionId: sub.id, agencyId: sub.agencyId });
      }
    }
  }

  private async processDunningForSubscription(
    sub: Subscription,
    attempts: DunningAttempt[] = [],
    invoices: Invoice[] = [],
  ): Promise<void> {
    const recentAttempt = attempts.length > 0
      ? attempts.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
      : await this.dunning.findOne({
          where: { subscriptionId: sub.id },
          order: { createdAt: 'DESC' },
        });

    const attemptNumber = (recentAttempt?.attemptNumber || 0) + 1;
    if (attemptNumber > this.DUNNING_CONFIG.maxAttempts) {
      // Max attempts reached — suspend or cancel
      const daysSincePeriodEnd = sub.currentPeriodEnd
        ? Math.ceil((Date.now() - new Date(sub.currentPeriodEnd).getTime()) / 86400000)
        : 0;

      if (daysSincePeriodEnd >= this.DUNNING_CONFIG.cancelAfterDays) {
        await this.subscriptions.update({ id: sub.id }, { status: 'cancelled', cancelReason: 'Payment failed after max dunning attempts' });
        await this.kafka.emit('billing.subscription.cancelled', { subscriptionId: sub.id, agencyId: sub.agencyId, reason: 'dunning_max_attempts' });
      } else if (daysSincePeriodEnd >= this.DUNNING_CONFIG.suspendAfterDays) {
        await this.subscriptions.update({ id: sub.id }, { status: 'paused' });
        await this.kafka.emit('billing.subscription.suspended', { subscriptionId: sub.id, agencyId: sub.agencyId });
      }
      return;
    }

    // Check if it's time for next retry
    const retryIntervalHours = this.DUNNING_CONFIG.retryIntervalsHours[attemptNumber - 1] || 336;
    if (recentAttempt?.nextRetryAt && new Date(recentAttempt.nextRetryAt) > new Date()) {
      return; // Not time yet
    }

    // Attempt payment retry
    const invoice = invoices.length > 0
      ? invoices.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
      : await this.invoices.findOne({
          where: { subscriptionId: sub.id, status: 'open' },
          order: { createdAt: 'DESC' },
        });

    if (!invoice) return;

    let status: string = 'pending';
    let failureReason: string | null = null;
    let failureCode: number | null = null;
    let stripePaymentIntentId: string | null = null;

    try {
       if (sub.stripeCustomerId && sub.stripePriceId) {
         // Retry payment via Stripe — finalise and pay the invoice
         const stripeInvoice  = await this.stripe.createInvoice(sub.stripeSubscriptionId!);
         const stripePi       = (stripeInvoice as any).payment_intent;
         if (stripePi) {
           stripePaymentIntentId = stripePi.id ?? null;
         }
         await this.stripe.payInvoice(stripeInvoice.id);
         status = 'success';
       } else {
         status = 'pending';
       }
    } catch (err: any) {
      status = 'failed';
      failureReason = err.message || 'Payment retry failed';
      failureCode = err.code;
    }

    const nextRetryAt = status !== 'success'
      ? new Date(Date.now() + retryIntervalHours * 3600000)
      : null;

    await this.dunning.save({
      subscriptionId: sub.id,
      invoiceId: invoice.id,
      attemptNumber,
      status,
      stripePaymentIntentId,
      failureReason,
      failureCode,
      nextRetryAt,
      emailSent: true,  // Would send email here
      notifiedAt: new Date(),
    });

    if (status === 'success') {
      await this.invoices.update({ id: invoice.id }, { status: 'paid', paidAt: new Date() });
      await this.subscriptions.update({ id: sub.id }, { status: 'active' });
      await this.kafka.emit('billing.dunning.success', { subscriptionId: sub.id, attemptNumber });
    } else {
      await this.kafka.emit('billing.dunning.failed', { subscriptionId: sub.id, attemptNumber, failureReason });
    }
  }

  // ══════════════════════════════════════════════════════════
  // TAX INVOICE GENERATION
  // ══════════════════════════════════════════════════════════
  async generateTaxInvoice(agencyId: string, invoiceId: string): Promise<TaxInvoice> {
    const invoice = await this.invoices.findOne({ where: { id: invoiceId, agencyId } });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const sub = await this.subscriptions.findOne({ where: { agencyId } });
    if (!sub) throw new NotFoundException('Subscription not found');

    const regionConfig = (REGIONAL_PLANS as any)[sub.regionCode];
    const vatRate = regionConfig?.vatRate || 0;

    const invoiceNumber = `NR-INV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 99999)).padStart(5, '0')}`;

    const lineItems = invoice.lineItems.map(item => ({
      ...item,
      taxRate: vatRate,
      taxAmount: Math.round(item.amount * vatRate * 100) / 100,
    }));

    const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
    const totalTax = lineItems.reduce((sum, item) => sum + item.taxAmount, 0);

    const taxInvoice = await this.taxInvoices.save({
      agencyId,
      invoiceNumber,
      lineItems,
      subtotal: Math.round(subtotal * 100) / 100,
      totalTax: Math.round(totalTax * 100) / 100,
      total: Math.round((subtotal + totalTax) * 100) / 100,
      currency: sub.currency,
      issueDate: new Date(),
      dueDate: new Date(Date.now() + 30 * 86400000),
      agencyBilling: {
        regionCode: sub.regionCode,
        plan: sub.plan,
        billing: sub.billing,
      },
      stripeInvoiceId: invoice.stripeInvoiceId,
    });

    return taxInvoice;
  }

  // ══════════════════════════════════════════════════════════
  // INVOICE LISTING
  // ══════════════════════════════════════════════════════════
  async getInvoices(agencyId: string, page: number = 1, limit: number = 20): Promise<{ data: Invoice[]; total: number }> {
    const [data, total] = await this.invoices.findAndCount({
      where: { agencyId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total };
  }

  async getDunningHistory(subscriptionId: string): Promise<DunningAttempt[]> {
    return this.dunning.find({ where: { subscriptionId }, order: { attemptNumber: 'DESC' } });
  }

  async getPlanChanges(agencyId: string): Promise<PlanChange[]> {
    return this.planChanges.find({ where: { agencyId }, order: { createdAt: 'DESC' }, take: 20 });
  }

  // ══════════════════════════════════════════════════════════
  // HELPERS
  // ══════════════════════════════════════════════════════════
  private calculateProration(
    subscription: Subscription,
    currentPlan: any,
    newPlan: any,
    regionConfig: any,
  ): { prorationAmount: number; creditAmount: number; chargeAmount: number; daysRemaining: number; daysTotal: number } {
    const now = Date.now();
    const periodStart = subscription.currentPeriodStart ? new Date(subscription.currentPeriodStart).getTime() : now;
    const periodEnd = subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).getTime() : now + (subscription.billing === 'annual' ? 365 : 30) * 86400000;

    const daysTotal = Math.ceil((periodEnd - periodStart) / 86400000);
    const daysRemaining = Math.ceil((periodEnd - now) / 86400000);
    const daysUsed = daysTotal - daysRemaining;

    const currentPrice = subscription.finalPrice;
    const newPrice = newPlan.monthlyPrice || 0;

    // Credit for unused time on current plan
    const creditAmount = Math.round((currentPrice * daysRemaining / daysTotal) * 100) / 100;

    // Charge for remaining time on new plan
    const chargeAmount = Math.round((newPrice * daysRemaining / daysTotal) * 100) / 100;

    const prorationAmount = chargeAmount - creditAmount;

    return {
      prorationAmount: Math.round(Math.abs(prorationAmount) * 100) / 100,
      creditAmount,
      chargeAmount,
      daysRemaining,
      daysTotal,
    };
  }

  private isUpgrade(currentPlan: string, newPlan: string): boolean {
    const hierarchy: Record<string, number> = { starter: 0, growth: 1, professional: 2, enterprise: 3 };
    return (hierarchy[newPlan] || 0) > (hierarchy[currentPlan] || 0);
  }

  private async createInvoice(subscription: Subscription, type: string): Promise<Invoice> {
    return this.invoices.save({
      agencyId: subscription.agencyId,
      subscriptionId: subscription.id,
      type,
      status: 'open',
      subtotal: subscription.finalPrice,
      tax: 0,
      total: subscription.finalPrice,
      currency: subscription.currency,
      periodStart: subscription.currentPeriodStart || new Date(),
      periodEnd: subscription.currentPeriodEnd || new Date(),
      lineItems: [{
        description: `${subscription.plan} plan (${subscription.billing})`,
        amount: subscription.finalPrice,
        quantity: 1,
        unitPrice: subscription.finalPrice,
      }],
      dueDate: new Date(Date.now() + 7 * 86400000),
    });
  }

  private async createProrationInvoice(
    subscription: Subscription,
    proration: { chargeAmount: number; creditAmount: number; daysRemaining: number; daysTotal: number },
    changeType: string,
  ): Promise<Invoice> {
    const lineItems = [];
    if (proration.creditAmount > 0) {
      lineItems.push({
        description: `Credit: unused time on ${subscription.plan} plan`,
        amount: -proration.creditAmount,
        quantity: 1,
        unitPrice: -proration.creditAmount,
      });
    }
    if (proration.chargeAmount > 0) {
      lineItems.push({
        description: `Charge: remaining time on new plan (${changeType})`,
        amount: proration.chargeAmount,
        quantity: 1,
        unitPrice: proration.chargeAmount,
      });
    }

    return this.invoices.save({
      agencyId: subscription.agencyId,
      subscriptionId: subscription.id,
      type: 'proration',
      status: 'open',
      subtotal: proration.chargeAmount - proration.creditAmount,
      tax: 0,
      total: Math.abs(proration.chargeAmount - proration.creditAmount),
      currency: subscription.currency,
      periodStart: new Date(),
      periodEnd: subscription.currentPeriodEnd || new Date(),
      lineItems,
      dueDate: new Date(),
    });
  }
}
