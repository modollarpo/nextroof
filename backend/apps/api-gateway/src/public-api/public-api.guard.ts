import { Injectable, ExecutionContext, UnauthorizedException, CanActivate } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';

@Injectable()
export class PublicApiGuard implements CanActivate {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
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

    await this.ds.query(
      `UPDATE kiki.api_keys SET "lastUsedAt" = NOW() WHERE id = $1`,
      [row.id],
    );

    request.agencyId = row.agency_id;
    return true;
  }
}
