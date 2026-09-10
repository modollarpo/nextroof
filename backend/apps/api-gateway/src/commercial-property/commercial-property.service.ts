import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class CommercialPropertyService {
  private readonly logger = new Logger(CommercialPropertyService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async create(agencyId: string, dto: any) {
    const [existing] = await this.ds.query(
      `SELECT id FROM crm.commercial_properties WHERE "propertyId" = $1 AND "agencyId" = $2`,
      [dto.propertyId, agencyId],
    );
    if (existing) throw new BadRequestException('Property already registered as commercial');

    const [row] = await this.ds.query(
      `INSERT INTO crm.commercial_properties
       ("agencyId", "propertyId", "propertyType", "useClass", "floorArea", "parkingSpaces",
        "epcRating", "epcExpiry", "serviceCharge", "serviceChargePeriod", "insuranceCost", "businessRates",
        "energyPerformance", amenities, certifications)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
      [agencyId, dto.propertyId, dto.propertyType, dto.useClass, dto.floorArea, dto.parkingSpaces,
       dto.epcRating, dto.epcExpiry, dto.serviceCharge, dto.serviceChargePeriod, dto.insuranceCost, dto.businessRates,
       dto.energyPerformance, dto.amenities || null, dto.certifications || null],
    );
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; }) {
    const { page = 1, limit = 20 } = q;
    const rows = await this.ds.query(
      `SELECT c.*, p."addressLine1", p.city, p.postcode, p.price, p."propertyType" AS base_type
       FROM crm.commercial_properties c
       LEFT JOIN crm.properties p ON p.id::text = c."propertyId"
       WHERE c."agencyId" = $1
       ORDER BY c."createdAt" DESC LIMIT $2 OFFSET $3`,
      [agencyId, limit, (page - 1) * limit],
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM crm.commercial_properties WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page, limit };
  }

  async listPublic(q: { page?: number; limit?: number; type?: string; q?: string }) {
    const { page = 1, limit = 12, type, q: search } = q;
    const params: any[] = [limit, (page - 1) * limit];
    let where = 'WHERE p."deletedAt" IS NULL';
    let idx = 3;

    if (type) { params.push(type); where += ` AND c."propertyType" = $${idx++}`; }
    if (search) { params.push(`%${search}%`, `%${search}%`); where += ` AND (p."addressLine1" ILIKE $${idx++} OR p.city ILIKE $${idx++})`; }

    const rows = await this.ds.query(
      `SELECT c.*, p."addressLine1", p.city, p.postcode, p.price, p."propertyType" AS base_type
       FROM crm.commercial_properties c
       LEFT JOIN properties.properties p ON p.id::text = c."propertyId"
       ${where}
       ORDER BY c."createdAt" DESC LIMIT $1 OFFSET $2`,
      params,
    ).catch(() => []);
    
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM crm.commercial_properties c LEFT JOIN properties.properties p ON p.id::text = c."propertyId" ${where}`,
      params.slice(2),
    ).catch(() => [{ count: 0 }]);
    
    return { results: rows, total: parseInt(count), page, limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT c.*, p."addressLine1", p.city, p.postcode, p.price, p."propertyType" AS base_type, p.bedrooms, p.bathrooms
       FROM crm.commercial_properties c LEFT JOIN crm.properties p ON p.id::text = c."propertyId"
       WHERE c.id = $1 AND c."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Commercial property not found');
    return row;
  }

  async update(id: string, agencyId: string, dto: any) {
    const [existing] = await this.ds.query(
      `SELECT id FROM crm.commercial_properties WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    );
    if (!existing) throw new NotFoundException('Commercial property not found');
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    for (const [key, value] of Object.entries(dto)) {
      const col = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      sets.push(`${col} = $${idx}`); params.push(value); idx++;
    }
    if (!sets.length) throw new BadRequestException('No fields to update');
    params.push(id);
    const [row] = await this.ds.query(`UPDATE crm.commercial_properties SET ${sets.join(',')}, "updatedAt" = NOW() WHERE id = ${idx} RETURNING *`, params);
    return row;
  }

  async delete(id: string, agencyId: string) {
    const [row] = await this.ds.query(`DELETE FROM crm.commercial_properties WHERE id = $1 AND "agencyId" = $2 RETURNING id`, [id, agencyId]);
    if (!row) throw new NotFoundException('Commercial property not found');
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE "propertyType" IS NOT NULL)::int AS typed,
              SUM("serviceCharge")::numeric(12,2) AS total_service_charges
       FROM crm.commercial_properties WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, typed: 0, total_service_charges: 0 }]);
    return stats;
  }

  async createLease(agencyId: string, dto: any) {
    const [row] = await this.ds.query(
      `INSERT INTO crm.commercial_leases
       ("agencyId", "propertyId", "tenantName", "tenantId", "leaseType", "rentAmount", "rentFrequency",
        "rentReviewType", "rentReviewPeriod", "termYears", "startDate", "endDate", "breakDate",
        "breakNoticeMonths", status, "securityOfTenure", "permittedUse",
        "serviceChargeIncluded", "insuranceIncluded", "depositAmount", "depositScheme")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING *`,
      [agencyId, dto.propertyId, dto.tenantName, dto.tenantId, dto.leaseType, dto.rentAmount, dto.rentFrequency,
       dto.rentReviewType, dto.rentReviewPeriod, dto.termYears, dto.startDate, dto.endDate, dto.breakDate,
       dto.breakNoticeMonths, dto.status || 'active', dto.securityOfTenure, dto.permittedUse,
       dto.serviceChargeIncluded, dto.insuranceIncluded, dto.depositAmount, dto.depositScheme],
    );
    return row;
  }

  async listLeases(agencyId: string, q: { page?: number; limit?: number; status?: string; propertyId?: string }) {
    const { page = 1, limit = 20, status, propertyId } = q;
    const params: any[] = [agencyId]; let where = 'WHERE l.agency_id = $1'; let idx = 2;
    if (status) { params.push(status); where += ` AND l.status = $${idx++}`; }
    if (propertyId) { params.push(propertyId); where += ` AND l.property_id = $${idx++}`; }
    params.push(limit, (page - 1) * limit);
    const rows = await this.ds.query(
      `SELECT l.*, p."addressLine1", p.city, p.postcode FROM crm.commercial_leases l LEFT JOIN crm.properties p ON p.id = l."propertyId" ${where} ORDER BY l."createdAt" DESC LIMIT ${idx} OFFSET ${idx + 1}`, params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(`SELECT COUNT(*) FROM crm.commercial_leases l ${where}`, params.slice(0, -2)).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page, limit };
  }

  async getLease(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT l.*, p."addressLine1", p.city, p.postcode FROM crm.commercial_leases l LEFT JOIN crm.properties p ON p.id = l."propertyId" WHERE l.id = $1 AND l."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Commercial lease not found');
    return row;
  }
}
