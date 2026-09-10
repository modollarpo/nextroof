// ============================================================
// NextRoof — Public Directory Service
// Public agency + agent directory, mirroring the Houzez model:
//   - every property belongs to an agency (crm.properties.agency_id)
//   - each listing is additionally assigned to an agent (agent_id)
//   - agencies own the brand + team; leads route to the assigned agent
//   - personal auto-created accounts are excluded from the public
//     agency directory and surface agents as "Independent"
// ============================================================
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { MARKET_CONTEXTS, getMarketContext, MarketContext } from './market-context';

export interface DirectoryFilters {
  region?: string;
  name?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class DirectoryService {
  constructor(private readonly dataSource: DataSource) {}

  // ═══════════════════════════════════════════════════════════
  // AGENTS
  // ═══════════════════════════════════════════════════════════

  async getAgents(filters: DirectoryFilters = {}): Promise<{ results: any[]; total: number }> {
    const { region, name } = filters;
    const page = Math.max(1, +(filters.page ?? 1));
    const limit = Math.min(50, Math.max(1, +(filters.limit ?? 12)));

    const conditions = ["u.role = 'agent'", "u.status = 'active'", "(a.status IS NULL OR a.status <> 'suspended')"];
    const params: any[] = [];
    let idx = 1;

    if (region) { conditions.push(`u."regionCode" = $${idx++}`); params.push(region.toUpperCase()); }
    if (name) {
      conditions.push(`(u."firstName" ILIKE $${idx} OR u."lastName" ILIKE $${idx} OR u.email ILIKE $${idx})`);
      params.push(`%${name}%`);
      idx++;
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const totalRes = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total
         FROM auth.users u
         LEFT JOIN auth.agencies a ON a.id = u."agencyId"
         ${where}`,
      params,
    );
    const total = totalRes[0]?.total ?? 0;

    const rows = await this.dataSource.query(
      `SELECT u.id, u."firstName", u."lastName", u.email, u.phone, u."avatarUrl",
              u."regionCode", u."createdAt",
              u."agencyId",
              a.name AS agency_name, a.slug AS agency_slug, a."logoUrl" AS agency_logo_url,
              a.status AS agency_status,
              COALESCE(a.settings->>'autoCreated','false') = 'true' AS agency_auto_created,
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agentId" = u.id AND p.status = 'published') AS listing_count,
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agentId" = u.id) AS total_listings
         FROM auth.users u
         LEFT JOIN auth.agencies a ON a.id = u."agencyId"
         ${where}
         ORDER BY listing_count DESC NULLS LAST, u."createdAt" ASC
         LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, limit, (page - 1) * limit],
    );

    return {
      results: rows.map((r) => this.mapAgent(r)),
      total,
    };
  }

  async getAgentDetail(id: string): Promise<any> {
    const rows = await this.dataSource.query(
      `SELECT u.id, u."firstName", u."lastName", u.email, u.phone, u."avatarUrl",
              u."regionCode", u.preferences, u."createdAt",
              u."agencyId",
              a.name AS agency_name, a.slug AS agency_slug, a."logoUrl" AS agency_logo_url,
              a.website AS agency_website, a.phone AS agency_phone, a.status AS agency_status,
              COALESCE(a.settings->>'autoCreated','false') = 'true' AS agency_auto_created,
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agentId" = u.id AND p.status = 'published') AS listing_count,
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agentId" = u.id) AS total_listings
         FROM auth.users u
         LEFT JOIN auth.agencies a ON a.id = u."agencyId"
         WHERE u.id = $1 AND u.role = 'agent' AND u.status = 'active'`,
      [id],
    );

    const row = rows[0];
    if (!row) throw new NotFoundException('Agent not found');

    const agent = this.mapAgent(row);
    const market = getMarketContext(agent.regionCode ?? 'GB');

    const reviews = await this.getAgencyReviews(row.agencyId);
    const listings = await this.getAgentListings(id);

    return {
      ...agent,
      bio: row.preferences?.bio ?? null,
      marketContext: market ? this.marketSummary(market) : null,
      rating: reviews.rating,
      reviewCount: reviews.count,
      reviews: reviews.items,
      listings,
    };
  }

  private async getAgentListings(agentId: string): Promise<any[]> {
    const rows = await this.dataSource.query(
      `SELECT p.id, p."addressLine1", p."addressLine2", p.city, p.postcode,
              p.price, p.currency, p.bedrooms, p.bathrooms,
              p."propertyType", p."listingType", p.sqm, p."epcRating",
              p.status, p."publishedAt", p."agencyId",
              (SELECT m.url FROM crm.media m
                WHERE m."propertyId" = p.id AND m."mediaType" = 'image'
                ORDER BY m."isPrimary" DESC, m."sortOrder" ASC, m."createdAt" ASC LIMIT 1)
              AS thumbnail_url
         FROM crm.properties p
         WHERE p."agentId" = $1 AND p.status = 'published'
         ORDER BY p."publishedAt" DESC NULLS LAST
         LIMIT 24`,
      [agentId],
    );
    return rows.map((p: any) => ({
      id: p.id,
      addressLine1: p.addressLine1,
      addressLine2: p.addressLine2,
      city: p.city,
      postcode: p.postcode,
      price: Number(p.price),
      currency: p.currency,
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      sqm: p.sqm ? Number(p.sqm) : null,
      propertyType: p.propertyType,
      listingType: p.listingType,
      status: p.status,
      publishedAt: p.publishedAt,
      epcRating: p.epcRating,
      thumbnailUrl: p.thumbnail_url,
      media: p.thumbnail_url ? [{ url: p.thumbnail_url, isPrimary: true }] : [],
    }));
  }

  // ═══════════════════════════════════════════════════════════
  // AGENCIES
  // ═══════════════════════════════════════════════════════════

  async getAgencies(filters: DirectoryFilters = {}): Promise<{ results: any[]; total: number }> {
    const { region, name } = filters;
    const page = Math.max(1, +(filters.page ?? 1));
    const limit = Math.min(50, Math.max(1, +(filters.limit ?? 12)));

    const conditions = [
      "a.status = 'active'",
      "COALESCE(a.settings->>'autoCreated','false') <> 'true'",
    ];
    const params: any[] = [];
    let idx = 1;

    if (region) {
      conditions.push(`EXISTS (
        SELECT 1 FROM auth.users u WHERE u."agencyId" = a.id AND u."regionCode" = $${idx}
      )`);
      params.push(region.toUpperCase());
      idx++;
    }
    if (name) {
      conditions.push(`(a.name ILIKE $${idx} OR a.slug ILIKE $${idx})`);
      params.push(`%${name}%`);
      idx++;
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const totalRes = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM auth.agencies a ${where}`,
      params,
    );
    const total = totalRes[0]?.total ?? 0;

    const rows = await this.dataSource.query(
      `SELECT a.id, a.name, a.slug, a."logoUrl", a.website, a.phone, a.plan,
              a.status, a."createdAt",
              (SELECT COUNT(*)::int FROM auth.users u
                WHERE u."agencyId" = a.id AND u.role = 'agent' AND u.status = 'active') AS agent_count,
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agencyId" = a.id AND p.status = 'published') AS listing_count,
              (SELECT u."regionCode" FROM auth.users u
                WHERE u."agencyId" = a.id AND u.status = 'active'
                GROUP BY u."regionCode" ORDER BY COUNT(*) DESC LIMIT 1) AS region_code
         FROM auth.agencies a
         ${where}
         ORDER BY listing_count DESC NULLS LAST, a."createdAt" ASC
         LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, limit, (page - 1) * limit],
    );

    return {
      results: this.deduplicateAgencies(rows).map((r) => this.mapAgency(r)),
      total,
    };
  }

  async getAgencyDetail(id: string): Promise<any> {
    const rows = await this.dataSource.query(
      `SELECT a.id, a.name, a.slug, a."logoUrl", a.website, a.phone, a.plan,
              a.status, a.settings, a."createdAt",
              (SELECT u."regionCode" FROM auth.users u
                WHERE u."agencyId" = a.id AND u.status = 'active'
                GROUP BY u."regionCode" ORDER BY COUNT(*) DESC LIMIT 1) AS region_code
         FROM auth.agencies a
         WHERE a.id = $1 AND a.status = 'active'
           AND COALESCE(a.settings->>'autoCreated','false') <> 'true'`,
      [id],
    );

    const row = rows[0];
    if (!row) throw new NotFoundException('Agency not found');

    const regionCode = row.region_code ?? row.settings?.regionCode ?? 'GB';
    const market = getMarketContext(regionCode);

    const agents = await this.dataSource.query(
      `SELECT u.id, u."firstName", u."lastName", u.email, u.phone, u."avatarUrl",
              u."regionCode",
              (SELECT COUNT(*)::int FROM crm.properties p
                WHERE p."agentId" = u.id AND p.status = 'published') AS listing_count
         FROM auth.users u
         WHERE u."agencyId" = $1 AND u.role = 'agent' AND u.status = 'active'
         ORDER BY listing_count DESC NULLS LAST, u."createdAt" ASC
         LIMIT 100`,
      [id],
    );

    const listings = await this.dataSource.query(
      `SELECT p.id, p."addressLine1", p."addressLine2", p.city, p.postcode,
              p.price, p.currency, p.bedrooms, p.bathrooms,
              p."propertyType", p."listingType", p.sqm, p."epcRating",
              p.status, p."publishedAt", p."agentId",
              u."firstName" AS agent_first, u."lastName" AS agent_last,
              (SELECT m.url FROM crm.media m
                WHERE m."propertyId" = p.id AND m."mediaType" = 'image'
                ORDER BY m."isPrimary" DESC, m."sortOrder" ASC, m."createdAt" ASC LIMIT 1)
              AS thumbnail_url
         FROM crm.properties p
         LEFT JOIN auth.users u ON u.id = p."agentId"
         WHERE p."agencyId" = $1 AND p.status = 'published'
         ORDER BY p."publishedAt" DESC NULLS LAST
         LIMIT 60`,
      [id],
    );

    const reviews = await this.getAgencyReviews(id);

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      logoUrl: row.logoUrl,
      website: row.website,
      phone: row.phone,
      plan: row.plan,
      status: row.status,
      regionCode,
      createdAt: row.createdAt,
      marketContext: market ? this.marketSummary(market) : null,
      stats: {
        agentCount: agents.length,
        listingCount: listings.length,
        rating: reviews.rating,
        reviewCount: reviews.count,
      },
      agents: agents.map((a: any) => ({
        id: a.id,
        firstName: a.firstName,
        lastName: a.lastName,
        email: a.email,
        phone: a.phone,
        avatarUrl: a.avatarUrl,
        regionCode: a.regionCode,
        listingCount: a.listing_count ?? 0,
      })),
      listings: listings.map((p: any) => ({
        id: p.id,
        addressLine1: p.addressLine1,
        addressLine2: p.addressLine2,
        city: p.city,
        postcode: p.postcode,
        price: Number(p.price),
        currency: p.currency,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        sqm: p.sqm ? Number(p.sqm) : null,
        propertyType: p.propertyType,
        listingType: p.listingType,
        status: p.status,
        publishedAt: p.publishedAt,
        epcRating: p.epcRating,
        thumbnailUrl: p.thumbnail_url,
        media: p.thumbnail_url ? [{ url: p.thumbnail_url, isPrimary: true }] : [],
        agent: p.agentId
          ? { id: p.agentId, firstName: p.agent_first, lastName: p.agent_last }
          : null,
      })),
      reviews: reviews.items,
    };
  }

  // ═══════════════════════════════════════════════════════════
  // MARKET CONTEXT
  // ═══════════════════════════════════════════════════════════

  listMarkets(): MarketContext[] {
    return Object.values(MARKET_CONTEXTS);
  }

  getMarket(code: string): MarketContext {
    const market = getMarketContext(code);
    if (!market) throw new NotFoundException(`No market context for region: ${code}`);
    return market;
  }

  // ═══════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════

  private mapAgent(r: any) {
    const autoCreated = r.agency_auto_created === true || r.agency_auto_created === 'true';
    const hasAgency = !!r.agencyId && !autoCreated;
    const listingCount = Number(r.listing_count ?? 0);
    const verified = (hasAgency && r.agency_status === 'active') || listingCount > 0;
    const market = getMarketContext(r.regionCode ?? 'GB');
    return {
      id: r.id,
      firstName: r.firstName,
      lastName: r.lastName,
      email: r.email,
      phone: r.phone,
      avatarUrl: r.avatarUrl,
      regionCode: r.regionCode,
      role: 'agent',
      agencyId: hasAgency ? r.agencyId : null,
      agencyName: hasAgency ? r.agency_name : null,
      agencySlug: hasAgency ? r.agency_slug : null,
      agencyLogoUrl: hasAgency ? r.agency_logo_url : null,
      agencyWebsite: hasAgency ? r.agency_website ?? null : null,
      agencyPhone: hasAgency ? r.agency_phone ?? null : null,
      independent: !hasAgency,
      verified,
      listingCount,
      totalListings: Number(r.total_listings ?? 0),
      agentModel: market?.allowsIndependentAgents ? 'independent_allowed' : 'agency_required',
      createdAt: r.createdAt,
    };
  }

  /**
   * Collapse a brand name to its core key so that "Your Move" and
   * "Your Move Bedforth" both key to "your move". Same algorithm used
   * by the properties import upsertBrandAgency — keep the two-significant-
   * token brand core and strip common legal suffixes.
   */
  private normaliseAgencyName(name: string): string {
    const cleaned = String(name || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\b(ltd|limited|llp|llc|plc|inc|incorporated|pty|associates?|estates?|auctioneers|uk)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return '';
    const tokens = cleaned.split(' ');
    return tokens.slice(0, Math.min(2, tokens.length)).join(' ');
  }

  /** De-duplicate agencies that normalise to the same brand key. Keeps the
   *  oldest agency per group (lowest createdAt) and sums listing counts. */
  private deduplicateAgencies(rows: any[]): any[] {
    const groups = new Map<string, { agency: any; listingCount: number }>();
    for (const r of rows) {
      const key = this.normaliseAgencyName(r.name);
      const existing = groups.get(key);
      if (existing) {
        existing.listingCount += Number(r.listing_count ?? 0);
      } else {
        groups.set(key, { agency: r, listingCount: Number(r.listing_count ?? 0) });
      }
    }
    return Array.from(groups.values()).map(g => {
      g.agency.listing_count = g.listingCount;
      return g.agency;
    });
  }

  private mapAgency(r: any) {
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      logoUrl: r.logoUrl,
      website: r.website,
      phone: r.phone,
      plan: r.plan,
      status: r.status,
      regionCode: r.region_code ?? null,
      agentCount: Number(r.agent_count ?? 0),
      listingCount: Number(r.listing_count ?? 0),
      createdAt: r.createdAt,
    };
  }

  private marketSummary(m: MarketContext) {
    return {
      code: m.code,
      country: m.country,
      regulator: m.regulator,
      agentModel: m.agentModel,
      summary: m.summary,
      keyStatutes: m.keyStatutes,
      depositRule: m.depositRule,
      allowsIndependentAgents: m.allowsIndependentAgents,
      notes: m.notes,
    };
  }

  private async getAgencyReviews(agencyId: string): Promise<{
    rating: number | null;
    count: number;
    items: any[];
  }> {
    const rows = await this.dataSource.query(
      `SELECT r.id, r.rating, r."reviewText", r.category, r."createdAt",
              u."firstName" AS reviewer_first, u."lastName" AS reviewer_last
         FROM kiki.tenant_reviews r
         LEFT JOIN auth.users u ON u.id::text = r."tenantId"
         WHERE r."agencyId"::uuid = $1
           AND COALESCE(r."isPublished", false) = true
         ORDER BY r."createdAt" DESC
         LIMIT 20`,
      [agencyId],
    );
    const count = rows.length;
    const sum = rows.reduce((acc, r) => acc + Number(r.rating ?? 0), 0);
    return {
      rating: count > 0 ? Math.round((sum / count) * 10) / 10 : null,
      count,
      items: rows.map((r: any) => ({
        id: r.id,
        rating: Number(r.rating),
        comment: r.reviewText,
        category: r.category,
        createdAt: r.createdAt,
        reviewerName: [r.reviewer_first, r.reviewer_last].filter(Boolean).join(' ') || 'Verified tenant',
      })),
    };
  }
}
