import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subscription } from './subscription.entities';
import { REGIONAL_PLANS } from './billing.service';

export interface EffectivePlan {
  agencyId: string;
  plan: string;
  planName: string;
  region: string;
  status: 'none' | 'trialing' | 'active' | 'past_due' | 'paused' | 'cancelled';
  isTrialActive: boolean;
  isSubscription: boolean;
  unitLimit: number;
  userLimit: number;
  aiFeatures: boolean;
  whiteLabel: boolean;
  apiAccess: boolean;
  trialEndsAt?: Date | null;
  currentPeriodEnd?: Date | null;
}

export type FeatureFlag = 'aiFeatures' | 'whiteLabel' | 'apiAccess';

const DEFAULT_TRIAL_DAYS = 14;

@Injectable()
export class EntitlementService {
  /**
   * Resolve the effective plan for an agency, falling back to the free
   * "starter" plan when no subscription row exists.
   */
  async getEffectivePlan(agencyId: string): Promise<EffectivePlan> {
    // No tenant context (e.g. a user without an agency) — return the free
    // starter plan rather than querying with an empty string, which Postgres
    // rejects for a uuid column (`invalid input syntax for type uuid: ""`).
    if (!agencyId) return this.build('', 'starter', 'GB', 'none', null, null, false);

    const sub = await this.subs.findOne({ where: { agencyId } });
    if (!sub) return this.build('', 'starter', 'GB', 'none', null, null, false);

    const region = sub.regionCode || 'GB';
    const planKey = sub.plan || 'starter';
    const def = this.planDef(region, planKey);
    const isTrialActive = sub.status === 'trialing' && !!sub.trialEndsAt && new Date(sub.trialEndsAt) > new Date();

    return {
      agencyId,
      plan: planKey,
      planName: def.name,
      region,
      status: (sub.status as EffectivePlan['status']) || 'active',
      isTrialActive,
      isSubscription: true,
      unitLimit: def.unitLimit,
      userLimit: def.userLimit,
      aiFeatures: def.aiFeatures,
      whiteLabel: def.whiteLabel,
      apiAccess: def.apiAccess,
      trialEndsAt: sub.trialEndsAt,
      currentPeriodEnd: sub.currentPeriodEnd,
    };
  }

  /** Allow when no subscription / active / within trial. Blocks expired trials and inactive subs. */
  async assertSubscriptionActive(agencyId: string): Promise<EffectivePlan> {
    const ep = await this.getEffectivePlan(agencyId);
    if (ep.status === 'none' || ep.status === 'active') return ep;
    if (ep.status === 'trialing') {
      if (!ep.trialEndsAt || new Date(ep.trialEndsAt) > new Date()) return ep;
      throw this.paymentRequired('Your free trial has ended. Upgrade your plan to keep using this feature.', 'TRIAL_ENDED');
    }
    throw this.paymentRequired(
      `Your subscription is ${ep.status}. Please update your payment method or upgrade to continue.`,
      'SUBSCRIPTION_INACTIVE',
    );
  }

  /** Assert a plan feature is included (also enforces an active subscription/trial). */
  async assertFeature(agencyId: string, feature: FeatureFlag): Promise<EffectivePlan> {
    const ep = await this.assertSubscriptionActive(agencyId);
    if (!ep[feature]) {
      throw this.paymentRequired(
        `The ${feature} feature is not included in your ${ep.planName} plan. Upgrade to unlock it.`,
        'FEATURE_NOT_INCLUDED',
      );
    }
    return ep;
  }

  /** Assert the agency has not reached its user-seat limit. */
  async assertWithinUserLimit(agencyId: string, currentCount: number): Promise<EffectivePlan> {
    const ep = await this.getEffectivePlan(agencyId);
    if (ep.userLimit === -1) return ep;
    if (currentCount >= ep.userLimit) {
      throw this.paymentRequired(
        `User limit reached (${currentCount}/${ep.userLimit}) on the ${ep.planName} plan. Upgrade to add more team members.`,
        'USER_LIMIT_REACHED',
      );
    }
    return ep;
  }

  /**
   * Auto-start a free trial for a brand-new agency. No Stripe dependency so
   * signup never fails on billing-provider errors. Returns null if a
   * subscription already exists for the agency.
   */
  async startTrial(agencyId: string, regionCode = 'GB', trialDays = DEFAULT_TRIAL_DAYS): Promise<Subscription | null> {
    const existing = await this.subs.findOne({ where: { agencyId } });
    if (existing) return null;

    const trialEndsAt = new Date(Date.now() + trialDays * 86_400_000);
    const sub = this.subs.create({
      agencyId,
      userId: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      stripePriceId: null,
      plan: 'starter',
      billing: 'monthly',
      regionCode,
      currency: this.currencyFor(regionCode),
      basePrice: 0,
      discount: 0,
      finalPrice: 0,
      status: 'trialing',
      currentPeriodStart: new Date(),
      currentPeriodEnd: trialEndsAt,
      trialEndsAt,
      cancelAtPeriodEnd: false,
      currentUnits: 0,
      currentUsers: 0,
      addOns: [],
    });
    return this.subs.save(sub);
  }

  private currencyFor(region: string): string {
    const map: Record<string, string> = { GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED' };
    return map[region] || 'GBP';
  }

  private planDef(region: string, plan: string) {
    const r: any = (REGIONAL_PLANS as any)[region] || (REGIONAL_PLANS as any)['GB'];
    return (r.plans as any)[plan] || r.plans['starter'];
  }

  private build(
    agencyId: string,
    plan: string,
    region: string,
    status: EffectivePlan['status'],
    trialEndsAt: Date | null,
    currentPeriodEnd: Date | null,
    isTrialActive: boolean,
  ): EffectivePlan {
    const def = this.planDef(region, plan);
    return {
      agencyId,
      plan,
      planName: def.name,
      region,
      status,
      isTrialActive,
      isSubscription: status !== 'none',
      unitLimit: def.unitLimit,
      userLimit: def.userLimit,
      aiFeatures: def.aiFeatures,
      whiteLabel: def.whiteLabel,
      apiAccess: def.apiAccess,
      trialEndsAt,
      currentPeriodEnd,
    };
  }

  private paymentRequired(message: string, code: string): HttpException {
    return new HttpException({ message, upgrade: true, code }, HttpStatus.PAYMENT_REQUIRED);
  }

  constructor(
    @InjectRepository(Subscription) private readonly subs: Repository<Subscription>,
  ) {}
}
