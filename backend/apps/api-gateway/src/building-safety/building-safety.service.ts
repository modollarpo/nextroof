import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class BuildingSafetyService {
  private readonly logger = new Logger(BuildingSafetyService.name);
  private tableReady = false;

  constructor(@InjectDataSource() private readonly ds: DataSource) {
    this.ensureTable().catch(e => this.logger.warn(`Building safety table check: ${e.message}`));
  }

  private async ensureTable() {
    try {
      const [res] = await this.ds.query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='compliance' AND table_name='building_safety_registrations') AS exists`
      );
      if (res?.exists) {
        this.tableReady = true;
      } else {
        this.logger.warn('building_safety_registrations table missing — creating...');
        await this.ds.query(`
          CREATE TABLE IF NOT EXISTS compliance.building_safety_registrations (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            "agencyId" UUID NOT NULL,
            "propertyId" UUID NOT NULL,
            "buildingName" TEXT NOT NULL,
            "buildingAddress" TEXT,
            "buildingHeight" TEXT,
            "buildingStories" INT,
            "buildingUse" TEXT,
            "registrationNumber" TEXT,
            "registrationStatus" TEXT DEFAULT 'pending',
            "registeredAt" TIMESTAMPTZ,
            "nextAssessmentDate" TIMESTAMPTZ,
            "safetyAssessments" JSONB DEFAULT '{}',
            "fireRiskAssessment" JSONB DEFAULT '{}',
            "complianceDocuments" JSONB DEFAULT '{}',
            "responsiblePerson" TEXT,
            "responsiblePersonEmail" TEXT,
            "accountablePerson" TEXT,
            "principalContractor" TEXT,
            "completionCertificate" TEXT,
            notes TEXT,
            "createdAt" TIMESTAMPTZ DEFAULT NOW(),
            "updatedAt" TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS idx_bsr_agency ON compliance.building_safety_registrations ("agencyId");
          CREATE INDEX IF NOT EXISTS idx_bsr_property ON compliance.building_safety_registrations ("propertyId");
        `);
        this.tableReady = true;
        this.logger.log('building_safety_registrations table created');
      }
    } catch (e) {
      this.logger.error(`ensureTable error: ${e.message}`);
    }
  }

  async register(agencyId: string, dto: {
    propertyId: string; buildingName: string; buildingAddress?: string;
    buildingHeight?: string; buildingStories?: number; buildingUse?: string;
    responsiblePerson?: string; responsiblePersonEmail?: string;
    accountablePerson?: string; principalContractor?: string;
  }) {
    const [existing] = await this.ds.query(
      `SELECT id FROM compliance.building_safety_registrations WHERE "propertyId" = $1 AND "agencyId" = $2`,
      [dto.propertyId, agencyId],
    );
    if (existing) throw new BadRequestException('Property already registered');

    const [row] = await this.ds.query(
      `INSERT INTO compliance.building_safety_registrations
       ("agencyId", "propertyId", "buildingName", "buildingAddress", "buildingHeight", "buildingStories", "buildingUse",
        "responsiblePerson", "responsiblePersonEmail", "accountablePerson", "principalContractor", "registrationStatus")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'pending') RETURNING *`,
      [agencyId, dto.propertyId, dto.buildingName, dto.buildingAddress || null,
       dto.buildingHeight || null, dto.buildingStories || null, dto.buildingUse || null,
       dto.responsiblePerson || null, dto.responsiblePersonEmail || null,
       dto.accountablePerson || null, dto.principalContractor || null],
    );
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE b."agencyId" = $1';
    if (status) { params.push(status); where += ` AND b."registrationStatus" = $${params.length}`; }
    params.push(limit, offset);
    let rows: any[] = [];
    let total = 0;
    try {
      rows = await this.ds.query(
        `SELECT b.*, p."addressLine1", p.city, p.postcode, p.price
         FROM compliance.building_safety_registrations b
         LEFT JOIN crm.properties p ON p.id = b."propertyId"
         ${where}
         ORDER BY b."updatedAt" DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );
      const [{ count }] = await this.ds.query(
        `SELECT COUNT(*) FROM compliance.building_safety_registrations b ${where}`,
        params.slice(0, params.length - 2),
      );
      total = parseInt(count);
    } catch (e) {
      this.logger.warn(`list query error: ${e.message}`);
    }
    return { results: rows, total, page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT b.*, p."addressLine1", p.city, p.postcode, p.price, p."propertyType", p.bedrooms
       FROM compliance.building_safety_registrations b
       LEFT JOIN crm.properties p ON p.id = b."propertyId"
       WHERE b.id = $1 AND b."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Building safety registration not found');
    return row;
  }

  async update(id: string, agencyId: string, dto: any) {
    const [existing] = await this.ds.query(
      `SELECT id FROM compliance.building_safety_registrations WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    );
    if (!existing) throw new NotFoundException('Registration not found');

    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;
    for (const [key, value] of Object.entries(dto)) {
      sets.push(`"${key}" = $${idx}`);
      params.push(value);
      idx++;
    }
    if (sets.length === 0) throw new BadRequestException('No fields to update');
    params.push(id);
    const [row] = await this.ds.query(
      `UPDATE compliance.building_safety_registrations SET ${sets.join(', ')}, "updatedAt" = NOW() WHERE id = $${params.length} RETURNING *`,
      params,
    );
    return row;
  }

  async delete(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `DELETE FROM compliance.building_safety_registrations WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Registration not found');
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE "registrationStatus" = 'registered')::int AS registered,
         COUNT(*) FILTER (WHERE "registrationStatus" = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE "registrationStatus" = 'in_review')::int AS in_review,
         COUNT(*) FILTER (WHERE "registrationStatus" = 'action_required')::int AS action_required,
         COUNT(*) FILTER (WHERE "registrationStatus" = 'exempt')::int AS exempt,
         COUNT(*) FILTER (WHERE "registrationStatus" IS NULL)::int AS not_started,
         COUNT(DISTINCT "responsiblePerson")::int AS responsible_persons
       FROM compliance.building_safety_registrations WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, registered: 0, pending: 0, in_review: 0, action_required: 0, exempt: 0, not_started: 0, responsible_persons: 0 }]);
    return stats;
  }

  async getDashboard(agencyId: string) {
    const registrations = await this.ds.query(
      `SELECT b.*, p."addressLine1", p.city, p.postcode, p.price
       FROM compliance.building_safety_registrations b
       LEFT JOIN crm.properties p ON p.id = b."propertyId"
       WHERE b."agencyId" = $1
       ORDER BY
         CASE WHEN b."nextAssessmentDate" IS NOT NULL AND b."nextAssessmentDate" < NOW() THEN 0 ELSE 1 END,
         b."nextAssessmentDate" ASC NULLS LAST,
         b."updatedAt" DESC
       LIMIT 50`,
      [agencyId],
    ).catch(() => []);

    const stats = await this.getStats(agencyId);
    const overdue = registrations.filter((r: any) => r.nextAssessmentDate && new Date(r.nextAssessmentDate) < new Date()).length;

    return { stats, overdue, registrations };
  }
}
