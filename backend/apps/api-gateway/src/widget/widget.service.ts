import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { randomBytes } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PropertiesService } from '../properties/properties.service';

interface WidgetConfig {
  widgetType: string;
  primaryColor: string;
  borderRadius: number;
  showBranding: boolean;
  display: 'grid' | 'list' | 'map';
  limit: number;
  showSearch: boolean;
  showFilters: boolean;
  sortBy: string;
}

const CONFIG_WHITELIST = [
  'widgetType', 'primaryColor', 'borderRadius', 'showBranding',
  'display', 'limit', 'showSearch', 'showFilters', 'sortBy',
] as const;

const DEFAULTS: WidgetConfig = {
  widgetType: 'listings',
  primaryColor: '#0d9488',
  borderRadius: 12,
  showBranding: true,
  display: 'grid',
  limit: 12,
  showSearch: true,
  showFilters: true,
  sortBy: 'newest',
};

@Injectable()
export class WidgetService {
  private readonly logger = new Logger(WidgetService.name);
  private readonly siteUrl: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly properties: PropertiesService,
  ) {
    this.siteUrl = this.config.get('PUBLIC_APP_URL', 'https://nextroof.co.uk');
  }

  async getListings(
    agencyId: string,
    limit = 12,
    display: 'grid' | 'list' | 'map' = 'grid',
  ): Promise<any[]> {
    try {
      const result: any = await this.properties.search({
        agencyId,
        status: 'published',
        limit,
      } as any);

      const items: any[] = Array.isArray(result)
        ? result
        : (result?.properties ?? result?.results ?? []);

      return items
        .filter((i) => !agencyId || i.agencyId === agencyId)
        .slice(0, limit)
        .map((p) => ({
          id: p.id,
          title: p.title ?? [p.addressLine1, p.city].filter(Boolean).join(', '),
          address: [p.addressLine1, p.city, p.postcode].filter(Boolean).join(', '),
          price: p.price,
          listingType: p.listingType,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          propertyType: p.propertyType,
          imageUrl:
            p.thumbnailUrl ??
            p.imageUrl ??
            (Array.isArray(p.photos) ? p.photos[0] : undefined),
          url: `/properties/${p.id}`,
          display,
        }));
    } catch (e) {
      this.logger.warn(`Widget getListings error: ${e.message}`);
      return [];
    }
  }

  // ── Config (generate embed codes + token) ──────────────────
  async saveConfig(agencyId: string, userId: string | undefined, input: Partial<WidgetConfig>) {
    if (!agencyId) throw new BadRequestException('Agency ID is required');

    const config = this.sanitiseConfig(input);
    const token = randomBytes(24).toString('hex');

    const [existing] = await this.ds.query(
      `SELECT id FROM crm.widget_configs WHERE "agencyId" = $1 LIMIT 1`,
      [agencyId],
    ).catch(() => []);

    let row: any;
    if (existing) {
      [row] = await this.ds.query(
        `UPDATE crm.widget_configs SET config = $2, token = $3, "updatedAt" = NOW() WHERE id = $1 RETURNING *`,
        [existing.id, JSON.stringify(config), token],
      );
    } else {
      [row] = await this.ds.query(
        `INSERT INTO crm.widget_configs ("agencyId", "requestedById", config, token) VALUES ($1,$2,$3,$4) RETURNING *`,
        [agencyId, userId ?? null, JSON.stringify(config), token],
      );
    }

    return this.buildEmbed(row);
  }

  async getConfigForAgency(agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT * FROM crm.widget_configs WHERE "agencyId" = $1 LIMIT 1`,
      [agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('No widget configuration saved for this agency yet');
    return this.buildEmbed(row);
  }

  async getConfigByToken(token: string) {
    const [row] = await this.ds.query(
      `SELECT * FROM crm.widget_configs WHERE token = $1 LIMIT 1`,
      [token],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Widget configuration not found');
    return this.buildEmbed(row);
  }

  private sanitiseConfig(input: Partial<WidgetConfig>): WidgetConfig {
    const raw = { ...DEFAULTS, ...(input ?? {}) };
    const config: WidgetConfig = { ...DEFAULTS };

    for (const key of CONFIG_WHITELIST) {
      const value = raw[key];
      if (value === undefined || value === null) continue;
      switch (key) {
        case 'primaryColor':
          if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value)) config.primaryColor = value;
          break;
        case 'borderRadius': {
          const n = Number(value);
          if (Number.isFinite(n)) config.borderRadius = Math.min(24, Math.max(0, Math.round(n)));
          break;
        }
        case 'limit': {
          const n = Number(value);
          if (Number.isFinite(n)) config.limit = Math.min(100, Math.max(1, Math.round(n)));
          break;
        }
        case 'showBranding':
        case 'showSearch':
        case 'showFilters':
          config[key] = Boolean(value);
          break;
        case 'display':
          if (value === 'list' || value === 'map') config.display = value;
          else config.display = 'grid';
          break;
        case 'widgetType':
          config.widgetType = String(value);
          break;
        case 'sortBy':
          config.sortBy = String(value);
          break;
      }
    }
    return config;
  }

  private buildEmbed(row: any) {
    const config: WidgetConfig = typeof row.config === 'string' ? JSON.parse(row.config) : (row.config ?? {});
    const token = row.token;
    const agencyId = row.agencyId ?? row.agency_id ?? '';
    const origin = this.siteUrl.replace(/\/+$/, '');
    const query = `?limit=${config.limit}&theme=${encodeURIComponent(config.primaryColor)}&widget=${encodeURIComponent(config.widgetType)}&token=${token}`;

    return {
      config,
      token,
      configId: row.id,
      agencyId,
      embed: {
        iframe:
          `<iframe src="${origin}/w/${agencyId}${query}" ` +
          `width="100%" height="600" frameborder="0" ` +
          `style="border:none;border-radius:${config.borderRadius}px;" ` +
          `title="NextRoof Listings"></iframe>`,
        script:
          `<script src="${origin}/widget.js" ` +
          `data-agency="${agencyId}" data-config='${JSON.stringify(config)}' async></script>`,
        react:
          `<NextRoofWidget agencyId="${agencyId}" config={${JSON.stringify(config)}} />`,
        api: `${origin}/api/v1/widget/${agencyId}/listings`,
      },
    };
  }

  // ── Event tracking ──────────────────────────────────────────
  async trackEvent(
    agencyId: string,
    event: { type?: string; propertyId?: string; metadata?: Record<string, unknown> },
    referrer?: string,
    userAgent?: string,
  ) {
    if (!event?.type) throw new BadRequestException('Event type is required');
    const allowed = new Set(['view', 'click', 'share', 'inquiry', 'search']);
    if (!allowed.has(event.type)) {
      throw new BadRequestException(`Unsupported event type: ${event.type}`);
    }

    await this.ds.query(
      `INSERT INTO crm.widget_events ("agencyId", type, "propertyId", metadata, referrer, "userAgent")
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        agencyId ?? null,
        event.type,
        event.propertyId ?? null,
        JSON.stringify(event.metadata ?? {}),
        referrer ? String(referrer).slice(0, 512) : null,
        userAgent ? String(userAgent).slice(0, 512) : null,
      ],
    ).catch((e) => {
      this.logger.warn(`Widget event tracking failed (non-blocking): ${e.message}`);
    });
  }
}