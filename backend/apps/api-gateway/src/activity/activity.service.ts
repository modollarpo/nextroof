import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

const AGENCY_ROLES = ['agent', 'property_manager', 'admin', 'super_admin'];

@Injectable()
export class ActivityService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async list(opts: {
    agencyId?: string;
    userId: string;
    role?: string;
    page?: number;
    limit?: number;
  }): Promise<{ results: Array<{ id: string; type: string; description: string; timestamp: string; href?: string }> }> {
    const page = opts.page ?? 1;
    const limit = Math.min(opts.limit ?? 20, 50);
    const offset = (page - 1) * limit;

    if (AGENCY_ROLES.includes(opts.role ?? '')) {
      return this.agencyActivity(opts.agencyId, limit, offset);
    }
    return this.personalActivity(opts.userId, limit, offset);
  }

  private async agencyActivity(
    agencyId: string | undefined,
    limit: number,
    offset: number,
  ): Promise<{ results: Array<{ id: string; type: string; description: string; timestamp: string; href?: string }> }> {
    if (!agencyId) return { results: [] };
    try {
      const rows: any[] = await this.ds.query(
        `
        SELECT * FROM (
          SELECT
            l.id::text AS id,
            'lead_created' AS type,
            COALESCE(NULLIF(l."firstName", '') || ' ' || NULLIF(l."lastName", ''), l.email, 'A lead') || ' was added' AS description,
            l."createdAt" AS timestamp,
            '/dashboard/crm' AS href
          FROM crm.leads l
          WHERE l."agencyId" = $1
          UNION ALL
          SELECT
            v.id::text AS id,
            'viewing_booked' AS type,
            'A viewing was booked' AS description,
            v."createdAt" AS timestamp,
            '/dashboard/crm/viewings' AS href
          FROM crm.viewings v
          WHERE v."agencyId" = $1
          UNION ALL
          SELECT
            o.id::text AS id,
            'offer_received' AS type,
            'An offer was received' AS description,
            o."submittedAt" AS timestamp,
            '/dashboard/crm/offers' AS href
          FROM crm.offers o
          WHERE o."agencyId" = $1
        ) a
        ORDER BY timestamp DESC NULLS LAST
        LIMIT $2 OFFSET $3
        `,
        [agencyId, limit, offset],
      );
      return {
        results: rows.map((r) => ({
          id: r.id,
          type: r.type,
          description: r.description,
          timestamp: r.timestamp ? new Date(r.timestamp).toISOString() : new Date().toISOString(),
          href: r.href,
        })),
      };
    } catch {
      return { results: [] };
    }
  }

  private async personalActivity(
    userId: string,
    limit: number,
    offset: number,
  ): Promise<{ results: Array<{ id: string; type: string; description: string; timestamp: string; href?: string }> }> {
    const results: Array<{ id: string; type: string; description: string; timestamp: string; href?: string }> = [];

    // In-app notifications (Redis) — most recent first
    const raw = await this.redis.lrange(`notif:inapp:${userId}`, 0, 49);
    for (const item of raw) {
      try {
        const n = JSON.parse(item);
        results.push({
          id: n.id ?? `notif-${results.length}`,
          type: n.type ?? 'notification',
          description: n.title ?? n.message ?? 'New notification',
          timestamp: n.createdAt ?? new Date().toISOString(),
          href: n.href ?? '/dashboard/notifications',
        });
      } catch {
        /* ignore malformed items */
      }
    }

    // Own CRM events (viewings / offers) via crm.clients mapping
    try {
      const rows: any[] = await this.ds.query(
        `
        SELECT * FROM (
          SELECT
            v.id::text AS id,
            'viewing_booked' AS type,
            'Your viewing was booked' AS description,
            v."createdAt" AS timestamp,
            '/dashboard/crm/viewings' AS href
          FROM crm.viewings v
          WHERE v."clientId" IN (SELECT c.id FROM crm.clients c WHERE c."userId" = $1)
          UNION ALL
          SELECT
            o.id::text AS id,
            'offer_received' AS type,
            'Your offer was submitted' AS description,
            o."submittedAt" AS timestamp,
            '/dashboard/crm/offers' AS href
          FROM crm.offers o
          WHERE o."clientId" IN (SELECT c.id FROM crm.clients c WHERE c."userId" = $1)
        ) a
        ORDER BY timestamp DESC NULLS LAST
        `,
        [userId],
      );
      for (const r of rows) {
        results.push({
          id: r.id,
          type: r.type,
          description: r.description,
          timestamp: r.timestamp ? new Date(r.timestamp).toISOString() : new Date().toISOString(),
          href: r.href,
        });
      }
    } catch {
      /* fall through */
    }

    results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return { results: results.slice(offset, offset + limit) };
  }
}
