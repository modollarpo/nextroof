import {
  Controller, Get, Post, Body, Param, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { BillingService } from './billing.service';
import { SubscriptionService } from './subscription.service';
import { EntitlementService } from './entitlement.service';
import { ObUsageService } from '../ob-usage/ob-usage.service';
import { REGIONAL_PLANS, METERED_RATE_CARDS } from './billing.service';
import { QuoteDto, ChangePlanDto, LtvSnapshotDto } from './dto/billing.dto';

@ApiTags('Billing') @ApiBearerAuth()
@Controller('billing') @UseGuards(JwtAuthGuard, RolesGuard)
export class BillingController {
  constructor(
    private readonly svc: BillingService,
    private readonly subscriptions: SubscriptionService,
    private readonly entitlement: EntitlementService,
    private readonly usage: ObUsageService,
  ) {}

  /** All supported regions + starter price (public — shown on pricing page) */
  @Get('regions') @Public()
  getAllRegions() {
    return this.svc.getAllRegions();
  }

  /** Plans + commission + add-ons for a specific region (public — pricing page) */
  @Get('plans/:region') @Public()
  getRegionalPlans(@Param('region') region: string) {
    return this.svc.getRegionalPlans(region);
  }

  /** Generate a live revenue quote */
  @Post('quote')
  @Roles('admin', 'super_admin', 'agent')
  quote(
    @AgencyId() agencyId: string,
    @Body() body: QuoteDto,
  ) {
    return this.svc.calculateRevenue({ agencyId, ...body });
  }

  /** Change agency plan — delegates to SubscriptionService for real DB + Stripe updates */
  @Post('plan')
  @Roles('admin', 'super_admin', 'agent', 'property_manager', 'landlord')
  async changePlan(
    @AgencyId() agencyId: string,
    @Body() body: ChangePlanDto,
  ) {
    try {
      return await this.subscriptions.changePlan({
        agencyId,
        newPlan: body.plan,
        newBilling: body.billing as any,
        prorationBehavior: 'none' as any,
      });
    } catch {
      // Fallback to Redis-only path if no subscription record exists
      return this.svc.changePlan(agencyId, body);
    }
  }

  /** Get current billing for agency */
  @Get('current')
  @Roles('admin', 'super_admin', 'accountant')
  getCurrent(@AgencyId() agencyId: string) {
    return this.svc.getCurrentBilling(agencyId);
  }

  /** Authenticated user's effective plan + subscription state (used by the UI to show trial/upgrade banners). */
  @Get('my-plan')
  async getMyPlan(@AgencyId() agencyId: string) {
    const ep = await this.entitlement.getEffectivePlan(agencyId);
    let trialDaysRemaining: number | null = null;
    if (ep.status === 'trialing' && ep.trialEndsAt) {
      trialDaysRemaining = Math.max(0, Math.ceil((new Date(ep.trialEndsAt).getTime() - Date.now()) / 86_400_000));
    }
    return { ...ep, trialDaysRemaining };
  }

  /** LTV snapshot — record a revenue event */
  @Post('ltv/snapshot')
  @Roles('admin', 'super_admin')
  ltvSnapshot(@Body() body: LtvSnapshotDto, @AgencyId() agencyId: string) {
    return this.svc.recordLtvSnapshot({ agencyId, ...body });
  }

  /** CAC model for the agency */
  @Get('cac')
  @Roles('admin', 'super_admin', 'accountant')
  getCac(@AgencyId() agencyId: string) {
    return this.svc.computeCac(agencyId);
  }

  /** Commission calculator */
  @Get('commission/:region/:type')
  @Public()
  commission(
    @Param('region')   region: string,
    @Param('type')     type:   string,
    @Query('amount')   amount: string,
  ) {
    return this.svc.calculateCommission({
      region,
      type,
      baseAmount: parseFloat(amount ?? '0'),
    });
  }

  /** Open Banking / Plaid usage metering for the agency (revenue vs COGS). */
  @Get('usage')
  @Roles('admin', 'super_admin', 'agent', 'accountant', 'landlord')
  async getUsage(
    @AgencyId() agencyId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('userId') userId?: string,
  ) {
    const summary = await this.usage.summarize(agencyId ?? undefined, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      userId,
    });
    const rates = {
      GB: (REGIONAL_PLANS as any).GB.meteredUsage,
      ZA: (REGIONAL_PLANS as any).ZA.meteredUsage,
      ...METERED_RATE_CARDS,
    };
    return { summary, meteredUsage: rates };
  }
}
