// ============================================================
// NextRoof — Subscription Controller
// REST API for self-serve plan management
// ============================================================
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { SubscriptionService } from './subscription.service';

@Controller('billing/subscription')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubscriptionController {
  constructor(private subscription: SubscriptionService) {}

  // ── Self-serve subscription ──────────────────────────────
  @Post()
  @Roles('admin','super_admin')
  create(@Body() body: {
    agencyId: string;
    userId: string;
    plan: string;
    billing: 'monthly' | 'annual';
    regionCode: string;
    paymentMethodId?: string;
    trialDays?: number;
  }) {
    return this.subscription.createSubscription(body);
  }

  @Get(':agencyId')
  get(@Param('agencyId') agencyId: string) {
    return this.subscription.getSubscriptionWithPlan(agencyId);
  }

  // ── Self-serve plan change ───────────────────────────────
  @Patch(':agencyId/plan')
  @Roles('admin', 'super_admin', 'agent', 'property_manager', 'landlord')
  changePlan(
    @Param('agencyId') agencyId: string,
    @Body() body: { plan: string; billing?: string; prorationBehavior?: string },
  ) {
    return this.subscription.changePlan({
      agencyId,
      newPlan: body.plan,
      newBilling: body.billing as any,
      prorationBehavior: body.prorationBehavior as any,
    });
  }

  // ── Self-serve cancel ────────────────────────────────────
  @Patch(':agencyId/cancel')
  @Roles('admin', 'super_admin', 'agent')
  cancel(
    @Param('agencyId') agencyId: string,
    @Body() body: { userId: string; reason?: string; cancelAtPeriodEnd?: boolean },
  ) {
    return this.subscription.cancelSubscription({
      agencyId,
      userId: body.userId,
      reason: body.reason,
      cancelAtPeriodEnd: body.cancelAtPeriodEnd,
    });
  }

  // ── Reactivate ───────────────────────────────────────────
  @Patch(':agencyId/reactivate')
  @Roles('admin', 'super_admin', 'agent')
  reactivate(@Param('agencyId') agencyId: string) {
    return this.subscription.reactivateSubscription(agencyId);
  }

  // ── Invoices ─────────────────────────────────────────────
  @Get(':agencyId/invoices')
  getInvoices(
    @Param('agencyId') agencyId: string,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    return this.subscription.getInvoices(agencyId, parseInt(page) || 1, parseInt(limit) || 20);
  }

  @Get(':agencyId/plan-changes')
  getPlanChanges(@Param('agencyId') agencyId: string) {
    return this.subscription.getPlanChanges(agencyId);
  }

  // ── Tax invoice ──────────────────────────────────────────
  @Post(':agencyId/tax-invoice/:invoiceId')
  @Roles('admin', 'super_admin', 'agent')
  generateTaxInvoice(
    @Param('agencyId') agencyId: string,
    @Param('invoiceId') invoiceId: string,
  ) {
    return this.subscription.generateTaxInvoice(agencyId, invoiceId);
  }

  // ── Dunning ──────────────────────────────────────────────
  @Get(':agencyId/dunning/:subscriptionId')
  getDunningHistory(@Param('subscriptionId') subscriptionId: string) {
    return this.subscription.getDunningHistory(subscriptionId);
  }
}
