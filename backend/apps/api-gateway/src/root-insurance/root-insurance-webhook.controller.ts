import { Controller, Post, Body, Headers, HttpCode, HttpStatus, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootWebhookEvent, RootPolicy, RootClaim } from './root-insurance.entity';
import { RootInsuranceConfig } from './config/root-insurance.config';
import * as crypto from 'crypto';

@ApiTags('Insurance Webhooks')
@Controller('insurance/webhooks')
export class RootInsuranceWebhookController {
  private readonly logger = new Logger(RootInsuranceWebhookController.name);

  constructor(
    @InjectRepository(RootWebhookEvent)
    private eventRepo: Repository<RootWebhookEvent>,
    @InjectRepository(RootPolicy)
    private policyRepo: Repository<RootPolicy>,
    @InjectRepository(RootClaim)
    private claimRepo: Repository<RootClaim>,
    private config: RootInsuranceConfig,
  ) {}

  @Post('root')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Receive webhook events from Root Platform' })
  async handleWebhook(
    @Body() payload: any,
    @Headers('x-root-signature') signature?: string,
    @Headers('x-root-event-id') eventId?: string,
    @Headers('x-root-event-type') eventType?: string,
  ) {
    this.logger.log(`Webhook received: ${eventType} (${eventId})`);

    // Verify signature if secret is configured
    if (this.config.webhookSecret && signature) {
      const expectedSig = crypto
        .createHmac('sha256', this.config.webhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');
      if (signature !== expectedSig) {
        this.logger.warn('Webhook signature mismatch');
        return { received: false, error: 'Invalid signature' };
      }
    }

    // Store event
    const event = this.eventRepo.create({
      eventType: eventType || 'unknown',
      rootEventId: eventId,
      payload,
      processed: false,
    });
    await this.eventRepo.save(event);

    // Process event
    try {
      await this.processEvent(eventType || '', payload);
      event.processed = true;
      await this.eventRepo.save(event);
    } catch (err: any) {
      event.error = err.message;
      await this.eventRepo.save(event);
      this.logger.error(`Webhook processing error: ${err.message}`);
    }

    return { received: true };
  }

  private async processEvent(eventType: string, payload: any): Promise<void> {
    switch (eventType) {
      case 'policy_issued':
        await this.handlePolicyIssued(payload);
        break;
      case 'policy_cancelled':
        await this.handlePolicyCancelled(payload);
        break;
      case 'policy_expired':
        await this.handlePolicyExpired(payload);
        break;
      case 'policy_lapsed':
        await this.handlePolicyLapsed(payload);
        break;
      case 'claim_created':
      case 'claim_approved':
      case 'claim_repudiated':
      case 'claim_closed':
      case 'claim_paid_out':
        await this.handleClaimEvent(eventType, payload);
        break;
      default:
        this.logger.log(`Unhandled webhook event: ${eventType}`);
    }
  }

  private async handlePolicyIssued(payload: any): Promise<void> {
    const policyId = payload.policy_id || payload.data?.policy_id;
    if (!policyId) return;
    const policy = await this.policyRepo.findOneBy({ rootPolicyId: policyId });
    if (policy) {
      policy.status = 'active';
      policy.synced = true;
      policy.lastSyncedAt = new Date();
      if (payload.policy_number) policy.policyNumber = payload.policy_number;
      await this.policyRepo.save(policy);
    }
  }

  private async handlePolicyCancelled(payload: any): Promise<void> {
    const policyId = payload.policy_id || payload.data?.policy_id;
    if (!policyId) return;
    const policy = await this.policyRepo.findOneBy({ rootPolicyId: policyId });
    if (policy) {
      policy.status = 'cancelled';
      policy.lastSyncedAt = new Date();
      await this.policyRepo.save(policy);
    }
  }

  private async handlePolicyExpired(payload: any): Promise<void> {
    const policyId = payload.policy_id || payload.data?.policy_id;
    if (!policyId) return;
    const policy = await this.policyRepo.findOneBy({ rootPolicyId: policyId });
    if (policy) {
      policy.status = 'expired';
      policy.lastSyncedAt = new Date();
      await this.policyRepo.save(policy);
    }
  }

  private async handlePolicyLapsed(payload: any): Promise<void> {
    const policyId = payload.policy_id || payload.data?.policy_id;
    if (!policyId) return;
    const policy = await this.policyRepo.findOneBy({ rootPolicyId: policyId });
    if (policy) {
      policy.status = 'lapsed';
      policy.lastSyncedAt = new Date();
      await this.policyRepo.save(policy);
    }
  }

  private async handleClaimEvent(eventType: string, payload: any): Promise<void> {
    const claimId = payload.claim_id || payload.data?.claim_id;
    if (!claimId) return;
    const claim = await this.claimRepo.findOneBy({ rootClaimId: claimId });
    if (claim) {
      const statusMap: Record<string, string> = {
        claim_created: 'open',
        claim_approved: 'approved',
        claim_repudiated: 'repudiated',
        claim_closed: 'closed',
        claim_paid_out: 'paid_out',
      };
      claim.status = statusMap[eventType] || claim.status;
      await this.claimRepo.save(claim);
    }
  }
}
