import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class InsuranceMarketplaceService {
  private readonly logger = new Logger(InsuranceMarketplaceService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  async listProviders() {
    const rows = await this.ds.query(
      `SELECT * FROM kiki.insurance_providers WHERE "isActive" = true ORDER BY name ASC`,
    );
    if (rows.length === 0) {
      await this.seedProviders();
      return this.ds.query(
        `SELECT * FROM kiki.insurance_providers WHERE "isActive" = true ORDER BY name ASC`,
      );
    }
    return rows;
  }

  private async seedProviders() {
    await this.ds.query(`
      INSERT INTO kiki.insurance_providers (name, website, "supportedTypes", rating, "isActive") VALUES
      ('Aviva', 'https://www.aviva.co.uk/home-insurance/', '["buildings","contents","landlord"]', 42, true),
      ('Direct Line', 'https://www.directline.com/home-insurance', '["buildings","contents","landlord"]', 40, true),
      ('Churchill', 'https://www.churchill.com/home-insurance', '["buildings","contents","landlord"]', 41, true),
      ('Legal & General', 'https://www.legalandgeneral.com/home-insurance/', '["buildings","contents"]', 43, true),
      ('AXA', 'https://www.axa.co.uk/home-insurance/', '["buildings","contents","landlord"]', 39, true),
      ('Zurich', 'https://www.zurich.co.uk/home-insurance', '["buildings","contents"]', 44, true),
      ('Allianz', 'https://www.allianz.co.uk/home-insurance', '["buildings","contents"]', 40, true),
      ('Homeprotect', 'https://www.homeprotect.com/', '["landlord","buildings","contents"]', 41, true),
      ('Simply Business', 'https://www.simplybusiness.co.uk/landlord-insurance/', '["landlord"]', 42, true),
      ('Policy Expert', 'https://www.policyexpert.co.uk/home-insurance/', '["buildings","contents","landlord"]', 43, true)
      ON CONFLICT DO NOTHING
    `).catch(e => this.logger.warn('Insurance provider seed skipped: ' + e.message));
  }

  async createPolicy(agencyId: string, dto: {
    propertyId: string; provider?: string; policyType: string; policyNumber?: string;
    premium: number; premiumFrequency?: string; coverageAmount?: number; excessAmount?: number;
    startDate?: string; endDate?: string; renewalDate?: string; status?: string;
    documentUrl?: string; coverage?: Record<string, unknown>; notes?: string;
  }) {
    if (!dto.propertyId) throw new BadRequestException('propertyId is required');
    if (!dto.policyType) throw new BadRequestException('policyType is required');
    if (typeof dto.premium !== 'number' || dto.premium <= 0) throw new BadRequestException('premium must be a positive number');
    const [row] = await this.ds.query(
      `INSERT INTO kiki.insurance_policies
       ("agencyId", "propertyId", provider, "policyType", "policyNumber", premium, "premiumFrequency",
        "coverageAmount", "excessAmount", "startDate", "endDate", "renewalDate", status,
        "documentUrl", coverage, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [agencyId, dto.propertyId, dto.provider ?? null, dto.policyType, dto.policyNumber ?? null,
       dto.premium, dto.premiumFrequency ?? null, dto.coverageAmount ?? null, dto.excessAmount ?? null,
       dto.startDate ?? null, dto.endDate ?? null, dto.renewalDate ?? null, dto.status ?? 'active',
       dto.documentUrl ?? null, dto.coverage ?? null, dto.notes ?? null],
    );
    return row;
  }

  async listPolicies(agencyId: string, q: { page?: number; limit?: number; status?: string; propertyId?: string }) {
    const { page = 1, limit = 20, status, propertyId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE p."agencyId" = $1 AND p.deleted_at IS NULL';
    if (propertyId) { params.push(propertyId); where += ` AND p."propertyId" = $${params.length}`; }
    if (status) { params.push(status); where += ` AND p.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT p.*, pr.name AS provider_name, pr."logoUrl" AS provider_logo_url
       FROM kiki.insurance_policies p
       LEFT JOIN kiki.insurance_providers pr ON pr.name = p.provider
       ${where}
       ORDER BY p."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.insurance_policies p ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getPolicy(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT p.*, pr.name AS provider_name, pr."logoUrl" AS provider_logo_url
       FROM kiki.insurance_policies p
       LEFT JOIN kiki.insurance_providers pr ON pr.name = p.provider
        WHERE p.id = $1 AND p."agencyId" = $2 AND p.deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Insurance policy not found');
    return row;
  }

  async updatePolicy(id: string, agencyId: string, dto: Partial<{
    propertyId: string; provider: string; policyType: string; policyNumber: string;
    premium: number; premiumFrequency: string; coverageAmount: number; excessAmount: number;
    startDate: string; endDate: string; renewalDate: string; status: string;
    documentUrl: string; coverage: Record<string, unknown>; notes: string;
  }>) {
    const fields: string[] = [];
    const params: any[] = [];
    const colMap: Record<string, string> = {
      propertyId: '"propertyId"', provider: 'provider', policyType: '"policyType"',
      policyNumber: '"policyNumber"', premium: 'premium', premiumFrequency: '"premiumFrequency"',
      coverageAmount: '"coverageAmount"', excessAmount: '"excessAmount"', startDate: '"startDate"',
      endDate: '"endDate"', renewalDate: '"renewalDate"', status: 'status',
      documentUrl: '"documentUrl"', coverage: 'coverage', notes: 'notes',
    };
    if (dto.premium !== undefined && (typeof dto.premium !== 'number' || dto.premium <= 0)) throw new BadRequestException('premium must be a positive number');
    let idx = 1;
    for (const [key, col] of Object.entries(colMap)) {
      if (dto[key as keyof typeof dto] !== undefined) {
        fields.push(`${col} = $${idx++}`);
        params.push(dto[key as keyof typeof dto]);
      }
    }
    if (!fields.length) throw new BadRequestException('No fields to update');
    params.push(id, agencyId);
    const [row] = await this.ds.query(
      `UPDATE kiki.insurance_policies SET ${fields.join(', ')} WHERE id = ${idx++} AND "agencyId" = ${idx} RETURNING *`,
      params,
    );
    if (!row) throw new NotFoundException('Insurance policy not found');
    return row;
  }

  async deletePolicy(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `      UPDATE kiki.insurance_policies SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Insurance policy not found');
    return { deleted: true };
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total_policies,
         COUNT(*) FILTER (WHERE status = 'active')::int AS active_policies,
         COUNT(*) FILTER (WHERE status = 'expired')::int AS expired_policies,
         COUNT(DISTINCT provider)::int AS unique_providers,
         COALESCE(SUM(premium)::numeric, 0)::numeric AS total_premium
       FROM kiki.insurance_policies WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );
    return stats;
  }

  async getQuotes(propertyId: string, agencyId: string) {
    const [property] = await this.ds.query(
      `SELECT "addressLine1", city, postcode, "propertyType", price FROM crm.properties WHERE id = $1 AND "agencyId" = $2`,
      [propertyId, agencyId],
    );
    if (!property) throw new NotFoundException('Property not found');

    const providers = await this.ds.query(
      `SELECT * FROM kiki.insurance_providers WHERE "isActive" = true`,
    );

    const quotes = providers.map((p: any) => {
      const base = parseFloat(property.price ?? 250000) * 0.003;
      const ratingFactor = 1 - (Math.min(Math.max(p.rating ?? 3, 1), 5) - 3) * 0.05;
      const annualPremium = Math.round(base * ratingFactor * 100) / 100;
      const monthlyPremium = Math.round((annualPremium / 12) * 100) / 100;
      return {
        providerId: p.id,
        providerName: p.name,
        logoUrl: p.logoUrl,
        rating: p.rating,
        annualPremium,
        monthlyPremium,
        coverageTypes: p.supported_types ?? ['buildings', 'contents'],
        estimatedExcess: Math.round(base * 0.1 * 100) / 100,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      };
    });

    return {
      propertyId,
      quotes: quotes.sort((a: any, b: any) => a.annualPremium - b.annualPremium),
      generatedAt: new Date().toISOString(),
      indicative: true,
      notice: 'Indicative estimates based on property value and provider rating. Contact providers for binding quotes.',
    };
  }
}
