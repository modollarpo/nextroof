import { Injectable, ExecutionContext, CanActivate, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { EntitlementService } from '../../billing/entitlement.service';
import { AI_USAGE_KEY } from './ai-usage.guard';

/**
 * Enforces plan entitlements for AI endpoints. Applied AFTER JwtAuthGuard so
 * that `request.user` (and thus `agencyId`) is already populated. Only acts on
 * routes decorated with @AiUsage(); asserts the agency's plan includes the
 * AI feature and that its subscription is active or within trial.
 */
@Injectable()
export class AiPlanGuard implements CanActivate {
  private readonly logger = new Logger(AiPlanGuard.name);

  constructor(
    private reflector: Reflector,
    private readonly entitlement: EntitlementService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const config = this.reflector.getAllAndOverride(AI_USAGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!config) return true;

    const request = context.switchToHttp().getRequest();
    const agencyId = request.user?.agencyId;
    if (!agencyId) return true;

    await this.entitlement.assertFeature(agencyId, 'aiFeatures');
    return true;
  }
}
