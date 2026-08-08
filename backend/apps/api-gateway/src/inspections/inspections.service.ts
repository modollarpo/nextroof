import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class InspectionsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  private mapRow(row: any) {
    if (!row) return row;
    return {
      id: row.id,
      agencyId: row.agency_id,
      propertyId: row.property_id,
      tenancyId: row.tenancy_id,
      inspectionType: row.inspection_type,
      status: row.status,
      scheduledAt: row.scheduled_at,
      inspector: row.inspector,
      notes: row.notes,
      reportUrl: row.report_url,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      property: row.address_line1 ? {
        id: row.property_id,
        addressLine1: row.address_line1,
        postcode: row.postcode,
      } : undefined,
    };
  }

  private firstRow(result: any) {
    if (Array.isArray(result) && result.length) {
      const inner = result[0];
      if (Array.isArray(inner)) return inner[0] ?? null;
      return inner ?? null;
    }
    return null;
  }

  async list(agencyId: string, q: any) {
    const { page = 1, limit = 20, status, propertyId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE i.agency_id = $1';
    if (status)     { params.push(status);     where += ` AND i.status = $${params.length}`; }
    if (propertyId) { params.push(propertyId); where += ` AND i.property_id = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT i.*, p."addressLine1" AS address_line1, p.postcode
       FROM crm.inspections i
       JOIN crm.properties p ON p.id = i.property_id
       ${where}
       ORDER BY i.scheduled_at ASC NULLS LAST
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*)::int AS count FROM crm.inspections i ${where}`,
      params.slice(0, params.length - 2)
    );
    return { results: rows.map((r: any) => this.mapRow(r)), total: count, page: +page, limit: +limit };
  }

  async create(dto: any) {
    const row = this.firstRow(await this.ds.query(
      `INSERT INTO crm.inspections
        (agency_id, property_id, tenancy_id, inspection_type, scheduled_at, inspector, notes, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'scheduled') RETURNING *`,
      [dto.agencyId, dto.propertyId, dto.tenancyId ?? null,
       dto.inspectionType ?? 'periodic', dto.scheduledAt ?? dto.scheduledDate ?? null,
       dto.assigneeId ?? dto.inspector ?? null, dto.notes ?? null]
    ));
    return this.mapRow(row);
  }

  async getOne(id: string) {
    const [row] = await this.ds.query(
      `SELECT i.*, p."addressLine1" AS address_line1, p.postcode
       FROM crm.inspections i
       JOIN crm.properties p ON p.id = i.property_id
       WHERE i.id = $1`, [id]
    );
    if (!row) throw new NotFoundException('Inspection not found');
    return this.mapRow(row);
  }

  async update(id: string, dto: any) {
    const row = this.firstRow(await this.ds.query(
      `UPDATE crm.inspections
       SET status = COALESCE($2, status),
           notes = COALESCE($3, notes),
           report_url = COALESCE($4, report_url),
           inspector = COALESCE($5, inspector),
           completed_at = COALESCE($6, completed_at),
           updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id,
       dto.status ?? null,
       dto.notes ?? null,
       dto.reportUrl ?? null,
       dto.assigneeId ?? dto.inspector ?? null,
       dto.completedAt ?? (dto.status === 'completed' ? new Date() : null)]
    ));
    if (!row) throw new NotFoundException('Inspection not found');
    return this.mapRow(row);
  }

  async complete(id: string, dto: any) {
    const row = this.firstRow(await this.ds.query(
      `UPDATE crm.inspections
       SET status = 'completed', notes = COALESCE($2, notes),
           report_url = COALESCE($3, report_url), completed_at = NOW(), updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id, dto.summary ?? dto.notes ?? null, dto.reportUrl ?? null]
    ));
    if (!row) throw new NotFoundException('Inspection not found');
    return this.mapRow(row);
  }

  async byProperty(propertyId: string) {
    const rows = await this.ds.query(
      `SELECT * FROM crm.inspections WHERE property_id = $1 ORDER BY scheduled_at DESC NULLS LAST LIMIT 20`,
      [propertyId]
    );
    return rows.map((r: any) => this.mapRow(r));
  }

  async upcoming(agencyId: string) {
    const rows = await this.ds.query(
      `SELECT i.*, p."addressLine1" AS address_line1, p.postcode
       FROM crm.inspections i
       JOIN crm.properties p ON p.id = i.property_id
       WHERE i.agency_id = $1 AND i.status = 'scheduled'
         AND i.scheduled_at BETWEEN NOW() AND NOW() + INTERVAL '30 days'
       ORDER BY i.scheduled_at ASC`,
      [agencyId]
    );
    return rows.map((r: any) => this.mapRow(r));
  }
}
