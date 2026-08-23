import { Injectable, ExecutionContext, UnauthorizedException, CanActivate, HttpException, HttpStatus } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';
import { EntitlementService } from '../billing/entitlement.service';

@Injectable()
export class PublicApiGuard implements CanActivate {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly entitlement: EntitlementService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'];
    if (!apiKey) throw new UnauthorizedException('Missing x-api-key header');

    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    const [row] = await this.ds.query(
      `SELECT id, "agencyId", status, "expiresAt", "rateLimit"
       FROM kiki.api_keys
       WHERE key = $1`,
      [keyHash],
    );

    if (!row) throw new UnauthorizedException('Invalid API key');
    if (row.status !== 'active') throw new UnauthorizedException('API key is not active');
    if (row.expires_at && new Date(row.expires_at) < new Date()) throw new UnauthorizedException('API key has expired');

    // Plan gating: the API access feature must be included in the agency's plan.
    const agencyId = row.agency_id;
    if (agencyId) {
      try {
        await this.entitlement.assertFeature(agencyId, 'apiAccess');
      } catch (err) {
        if (err instanceof HttpException) throw err;
        throw new HttpException(
          { message: 'API access is not enabled for your plan.', upgrade: true, code: 'FEATURE_NOT_INCLUDED' },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
    }

    await this.ds.query(
      `UPDATE kiki.api_keys SET "lastUsedAt" = NOW() WHERE id = $1`,
      [row.id],
    );

    request.agencyId = row.agency_id;
    return true;
  }
}
