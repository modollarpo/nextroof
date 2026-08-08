import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService, EVENT_TOPICS } from '../kafka/kafka-producer.service';
import { NotificationsService } from '../notifications/notifications.service';

interface CreateAlertDto {
  name: string;
  alertType: 'price_drop' | 'new_listing' | 'status_change' | 'saved_property_match';
  frequency?: 'instant' | 'daily' | 'weekly';
  filters?: Record<string, any>;
  propertyId?: string;
  isActive?: boolean;
}

interface UpdateAlertDto {
  name?: string;
  alertType?: string;
  frequency?: string;
  filters?: Record<string, any>;
  propertyId?: string;
  isActive?: boolean;
}

@Injectable()
export class PropertyAlertService {
  private readonly logger = new Logger(PropertyAlertService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRedis() private readonly redis: Redis,
    private readonly config: ConfigService,
    private readonly kafka: KafkaProducerService,
    private readonly notifications: NotificationsService,
  ) {}

  // ── CRUD ────────────────────────────────────────────────────

  async create(userId: string, agencyId: string, dto: CreateAlertDto) {
    const [row] = await this.ds.query(
      `INSERT INTO kiki.property_alerts ("userId", "agencyId", name, "alertType", frequency, filters, "propertyId", "isActive")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [userId, agencyId, dto.name, dto.alertType, dto.frequency ?? 'instant',
       dto.filters ? JSON.stringify(dto.filters) : null, dto.propertyId ?? null,
       dto.isActive ?? true],
    );
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; alertType?: string; isActive?: boolean }) {
    const { page = 1, limit = 20, alertType, isActive } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE a."agencyId" = $1';
    if (alertType) { params.push(alertType); where += ` AND a."alertType" = $${params.length}`; }
    if (isActive !== undefined) { params.push(isActive); where += ` AND a."isActive" = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT a.*,
        COALESCE((SELECT COUNT(*) FROM kiki.property_alert_events e WHERE e."alertId" = a.id), 0) AS event_count,
        COALESCE((SELECT COUNT(*) FROM kiki.property_alert_events e WHERE e."alertId" = a.id AND e."readAt" IS NULL), 0) AS unread_count
       FROM kiki.property_alerts a ${where}
       ORDER BY a."createdAt" DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.property_alerts a ${where}`,
      params.slice(0, params.length - 2),
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT a.*,
        (SELECT json_agg(e ORDER BY e."triggeredAt" DESC LIMIT 50)
         FROM kiki.property_alert_events e WHERE e."alertId" = a.id) AS events
       FROM kiki.property_alerts a WHERE a.id = $1 AND a."agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Property alert not found');
    return row;
  }

  async update(id: string, agencyId: string, dto: UpdateAlertDto) {
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;
    if (dto.name !== undefined) { sets.push(`name = $${idx++}`); params.push(dto.name); }
    if (dto.alertType !== undefined) { sets.push(`"alertType" = $${idx++}`); params.push(dto.alertType); }
    if (dto.frequency !== undefined) { sets.push(`frequency = $${idx++}`); params.push(dto.frequency); }
    if (dto.filters !== undefined) { sets.push(`filters = $${idx++}`); params.push(JSON.stringify(dto.filters)); }
    if (dto.propertyId !== undefined) { sets.push(`"propertyId" = $${idx++}`); params.push(dto.propertyId); }
    if (dto.isActive !== undefined) { sets.push(`"isActive" = $${idx++}`); params.push(dto.isActive); }
    if (!sets.length) throw new NotFoundException('No fields to update');
    params.push(id, agencyId);
    const [row] = await this.ds.query(
      `UPDATE kiki.property_alerts SET ${sets.join(', ')}, "updatedAt" = NOW()
       WHERE id = $${idx++} AND "agencyId" = $${idx} RETURNING *`,
      params,
    ).catch(() => []);
    if (!row) throw new NotFoundException('Property alert not found');
    return row;
  }

  async delete(id: string, agencyId: string) {
    const r = await this.ds.query(
      `DELETE FROM kiki.property_alerts WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    );
    if (!r[1]) throw new NotFoundException('Property alert not found');
  }

  // ── Alert Events ────────────────────────────────────────────

  async listEvents(alertId: string, agencyId: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const rows = await this.ds.query(
      `SELECT e.*, p."addressLine1", p.city, p.postcode, p.price, p.currency, p."listingType"
       FROM kiki.property_alert_events e
       JOIN kiki.property_alerts a ON a.id = e."alertId"
       LEFT JOIN crm.properties p ON p.id = e."propertyId"
       WHERE e."alertId" = $1 AND a."agencyId" = $2
       ORDER BY e."triggeredAt" DESC LIMIT $3 OFFSET $4`,
      [alertId, agencyId, limit, offset],
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.property_alert_events e
       JOIN kiki.property_alerts a ON a.id = e."alertId"
       WHERE e."alertId" = $1 AND a."agencyId" = $2`,
      [alertId, agencyId],
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async markEventRead(eventId: string, userId: string) {
    await this.ds.query(
      `UPDATE kiki.property_alert_events SET "readAt" = NOW()
       WHERE id = $1 AND "userId" = $2 AND "readAt" IS NULL`,
      [eventId, userId],
    );
  }

  async markAllRead(userId: string, agencyId: string) {
    await this.ds.query(
      `UPDATE kiki.property_alert_events e
       SET "readAt" = NOW()
       FROM kiki.property_alerts a
       WHERE e."alertId" = a.id AND e."userId" = $1 AND a."agencyId" = $2 AND e."readAt" IS NULL`,
      [userId, agencyId],
    );
  }

  async getUnreadCount(userId: string) {
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.property_alert_events
       WHERE "userId" = $1 AND "readAt" IS NULL`,
      [userId],
    ).catch(() => [{ count: 0 }]);
    return { unreadCount: parseInt(count) };
  }

  // ── Alert Engine (Cron) ─────────────────────────────────────

  @Cron(CronExpression.EVERY_10_MINUTES)
  async processInstantAlerts() {
    await this.processAlertsByFrequency('instant');
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async processDailyAlerts() {
    await this.processAlertsByFrequency('daily');
  }

  @Cron(CronExpression.EVERY_WEEK)
  async processWeeklyAlerts() {
    await this.processAlertsByFrequency('weekly');
  }

  private async processAlertsByFrequency(frequency: string) {
    try {
      const intervalMap: Record<string, string> = { instant: '15 minutes', daily: '1 day', weekly: '7 days' };
      const interval = intervalMap[frequency] ?? '1 day';
      const alerts = await this.ds.query(
        `SELECT * FROM kiki.property_alerts
         WHERE "isActive" = true AND frequency = $1
           AND ("lastTriggeredAt" IS NULL OR "lastTriggeredAt" < NOW() - $2::interval)`,
        [frequency, interval],
      ).catch(() => []);

      for (const alert of alerts) {
        try {
          const matches = await this.evaluateAlert(alert);
          for (const match of matches) {
            await this.dispatchAlert(alert, match);
          }
          if (matches.length > 0 || frequency !== 'instant') {
            await this.ds.query(
              `UPDATE kiki.property_alerts SET "lastTriggeredAt" = NOW() WHERE id = $1`,
              [alert.id],
            );
          }
        } catch (e) {
          this.logger.error(`Alert ${alert.id} evaluation failed: ${e instanceof Error ? e.message : e}`);
        }
      }
    } catch (e) {
      this.logger.error(`Alert engine (${frequency}) failed: ${e instanceof Error ? e.message : e}`);
    }
  }

  private async evaluateAlert(alert: any): Promise<Array<{ propertyId: string; message: string; oldValue?: string; newValue?: string }>> {
    const matches: Array<{ propertyId: string; message: string; oldValue?: string; newValue?: string }> = [];

    switch (alert.alertType) {
      case 'price_drop': {
        if (alert.propertyId) {
          const prop = await this.ds.query(
            `SELECT id, price, "addressLine1", city, postcode, currency
             FROM crm.properties WHERE id = $1 AND status = 'published'`,
            [alert.propertyId],
          ).catch(() => []);
          if (!prop.length) break;
          const cacheKey = `alert:price_snapshot:${alert.propertyId}`;
          const cached = await this.redis.get(cacheKey);
          if (cached && parseInt(cached) > Number(prop[0].price)) {
            const oldPrice = parseInt(cached);
            const dropPct = Math.round((oldPrice - Number(prop[0].price)) / oldPrice * 100);
            if (dropPct >= 1) {
              matches.push({
                propertyId: prop[0].id,
                message: `Price dropped ${dropPct}% on ${prop[0].addressLine1}, ${prop[0].city} — was ${prop[0].currency}${oldPrice.toLocaleString()}, now ${prop[0].currency}${Number(prop[0].price).toLocaleString()}`,
                oldValue: String(oldPrice),
                newValue: String(prop[0].price),
              });
            }
          }
          await this.redis.setex(cacheKey, 86400 * 7, String(prop[0].price));
        } else {
          const filters = alert.filters ?? {};
          const params: any[] = [alert.agencyId];
          let where = "WHERE p.status = 'published' AND p.\"agencyId\" = $1";
          if (filters.propertyType) { params.push(filters.propertyType); where += ` AND p."propertyType" = $${params.length}`; }
          if (filters.minBedrooms) { params.push(filters.minBedrooms); where += ` AND p.bedrooms >= $${params.length}`; }
          if (filters.maxPrice) { params.push(filters.maxPrice); where += ` AND p.price <= $${params.length}`; }
          if (filters.postcode) { params.push(filters.postcode); where += ` AND p.postcode LIKE $${params.length}`; }
          const cacheKey = `alert:prices:${alert.id}`;
          const cachedPrices: Record<string, number> = JSON.parse(await this.redis.get(cacheKey) || '{}');
          const properties = await this.ds.query(
            `SELECT id, price, "addressLine1", city, postcode, currency FROM crm.properties ${where}`,
            params,
          ).catch(() => []);
          for (const p of properties) {
            if (cachedPrices[p.id] && cachedPrices[p.id] > Number(p.price)) {
              const dropPct = Math.round((cachedPrices[p.id] - Number(p.price)) / cachedPrices[p.id] * 100);
              if (dropPct >= 1) {
                matches.push({
                  propertyId: p.id,
                  message: `Price dropped ${dropPct}% on ${p.addressLine1}, ${p.city} — was ${p.currency}${cachedPrices[p.id].toLocaleString()}, now ${p.currency}${Number(p.price).toLocaleString()}`,
                  oldValue: String(cachedPrices[p.id]),
                  newValue: String(p.price),
                });
              }
            }
            cachedPrices[p.id] = Number(p.price);
          }
          await this.redis.setex(cacheKey, 86400 * 7, JSON.stringify(cachedPrices));
        }
        break;
      }

      case 'new_listing': {
        const filters = alert.filters ?? {};
        const since = alert.lastTriggeredAt
          ? new Date(alert.lastTriggeredAt).toISOString()
          : new Date(Date.now() - 86400000).toISOString();
        const params: any[] = [alert.agencyId, since];
        let where = "WHERE p.status = 'published' AND p.\"agencyId\" = $1 AND p.\"publishedAt\" > $2::timestamptz";
        if (filters.propertyType) { params.push(filters.propertyType); where += ` AND p."propertyType" = $${params.length}`; }
        if (filters.minBedrooms) { params.push(filters.minBedrooms); where += ` AND p.bedrooms >= $${params.length}`; }
        if (filters.maxPrice) { params.push(filters.maxPrice); where += ` AND p.price <= $${params.length}`; }
        if (filters.minPrice) { params.push(filters.minPrice); where += ` AND p.price >= $${params.length}`; }
        if (filters.postcode) { params.push(filters.postcode); where += ` AND p.postcode LIKE $${params.length}`; }
        const newProps = await this.ds.query(
          `SELECT id, price, "addressLine1", city, postcode, currency, "propertyType", bedrooms
           FROM crm.properties ${where}
           ORDER BY p."publishedAt" DESC LIMIT 50`,
          params,
        ).catch(() => []);
        for (const p of newProps) {
          matches.push({
            propertyId: p.id,
            message: `New ${p.propertyType} listed in ${p.city}: ${p.bedrooms} bed, ${p.currency}${Number(p.price).toLocaleString()} — ${p.addressLine1}`,
            newValue: String(p.price),
          });
        }
        break;
      }

      case 'status_change': {
        if (alert.propertyId) {
          const prop = await this.ds.query(
            `SELECT id, status, "addressLine1", city FROM crm.properties WHERE id = $1`,
            [alert.propertyId],
          ).catch(() => []);
          if (!prop.length) break;
          const cacheKey = `alert:status:${alert.propertyId}`;
          const prevStatus = await this.redis.get(cacheKey);
          if (prevStatus && prevStatus !== prop[0].status) {
            matches.push({
              propertyId: prop[0].id,
              message: `${prop[0].addressLine1}, ${prop[0].city} status changed from "${prevStatus}" to "${prop[0].status}"`,
              oldValue: prevStatus,
              newValue: prop[0].status,
            });
          }
          await this.redis.setex(cacheKey, 86400 * 7, prop[0].status);
        }
        break;
      }

      case 'saved_property_match': {
        if (alert.propertyId) {
          const prop = await this.ds.query(
            `SELECT id, status, price, "addressLine1", city, postcode, currency, "propertyType", bedrooms
             FROM crm.properties WHERE id = $1`,
            [alert.propertyId],
          ).catch(() => []);
          if (prop.length && prop[0].status === 'published') {
            const cacheKey = `alert:saved_check:${alert.id}:${alert.propertyId}`;
            const notified = await this.redis.get(cacheKey);
            if (!notified) {
              matches.push({
                propertyId: prop[0].id,
                message: `Your saved property is now available: ${prop[0].bedrooms} bed ${prop[0].propertyType} in ${prop[0].city} at ${prop[0].currency}${Number(prop[0].price).toLocaleString()}`,
                newValue: prop[0].status,
              });
              await this.redis.setex(cacheKey, 86400 * 30, '1');
            }
          }
        }
        break;
      }
    }

    return matches;
  }

  private async dispatchAlert(alert: any, match: { propertyId: string; message: string; oldValue?: string; newValue?: string }) {
    await this.ds.query(
      `INSERT INTO kiki.property_alert_events ("alertId", "userId", "propertyId", "alertType", message, "oldValue", "newValue")
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [alert.id, alert.userId, match.propertyId, alert.alertType, match.message, match.oldValue ?? null, match.newValue ?? null],
    );

    await this.notifications.send({
      userId: alert.userId,
      type: `property_alert.${alert.alertType}`,
      title: 'Property Alert',
      body: match.message,
      data: { alertId: alert.id, propertyId: match.propertyId, alertType: alert.alertType },
      channels: ['inapp', 'push', 'email'],
    });

    await this.kafka.emit(EVENT_TOPICS.PORTAL_ALERT_TRIGGERED, {
      alertId: alert.id,
      userId: alert.userId,
      propertyId: match.propertyId,
      alertType: alert.alertType,
      message: match.message,
    });

    this.logger.log(`Alert ${alert.id} dispatched to user ${alert.userId}: ${match.message.substring(0, 80)}`);
  }
}
