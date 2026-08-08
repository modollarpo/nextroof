import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';

@Injectable()
export class PublicApiService {
  private readonly logger = new Logger(PublicApiService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  private hashKey(key: string): string {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  async generateApiKey(agencyId: string, dto: { name: string; scopes?: string[]; expiresAt?: string; rateLimit?: number }) {
    if (!dto.name?.trim()) throw new BadRequestException('name is required');

    const raw = crypto.randomBytes(32).toString('hex');
    const rawKey = `nr_${raw}`;
    const keyHash = this.hashKey(rawKey);

    const [existing] = await this.ds.query(
      `SELECT id FROM kiki.api_keys WHERE "agencyId" = $1 AND name = $2 AND deleted_at IS NULL`,
      [agencyId, dto.name],
    );
    if (existing) throw new ConflictException('An API key with this name already exists');

    const [row] = await this.ds.query(
      `INSERT INTO kiki.api_keys ("agencyId", name, key, scopes, "expiresAt", "rateLimit")
       VALUES ($1,$2,$3,$4::jsonb,$5::timestamptz,$6) RETURNING *`,
      [
        agencyId,
        dto.name,
        keyHash,
        dto.scopes ? JSON.stringify(dto.scopes) : null,
        dto.expiresAt || null,
        dto.rateLimit ?? null,
      ],
    );

    row.key = rawKey;
    return row;
  }

  async listApiKeys(agencyId: string, q: { page?: number; limit?: number }) {
    const { page = 1, limit = 20 } = q;
    const offset = (page - 1) * limit;

    const rows = await this.ds.query(
      `SELECT id, "agencyId", name,
              '••••••••' AS key,
              status, scopes, "lastUsedAt", "expiresAt", "rateLimit", "createdAt", "updatedAt"
       FROM kiki.api_keys
       WHERE "agencyId" = $1 AND deleted_at IS NULL
       ORDER BY "createdAt" DESC LIMIT $2 OFFSET $3`,
      [agencyId, limit, offset],
    );

    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.api_keys WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );

    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getApiKey(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT id, "agencyId", name, '••••••••' AS key,
              status, scopes, "lastUsedAt", "expiresAt", "rateLimit", "createdAt", "updatedAt"
       FROM kiki.api_keys WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('API key not found');
    return row;
  }

  async revokeApiKey(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.api_keys SET status = 'revoked' WHERE id = $1 AND "agencyId" = $2 RETURNING id, "agencyId", name, '••••••••' AS key, status, scopes, "lastUsedAt", "expiresAt", "rateLimit", "createdAt", "updatedAt"`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('API key not found');
    return row;
  }

  async deleteApiKey(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.api_keys SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('API key not found');
    return { deleted: true };
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'active')::int AS active,
         COUNT(*) FILTER (WHERE status = 'revoked')::int AS revoked
       FROM kiki.api_keys WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );
    return stats;
  }
}
