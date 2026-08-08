import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class TenantExperienceService {
  private readonly logger = new Logger(TenantExperienceService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  private static readonly MR_COL_MAP: Record<string, string> = {
    category: 'category',
    priority: 'priority',
    title: 'title',
    description: 'description',
    status: 'status',
    scheduledAt: 'scheduled_at',
    assignedTo: 'assigned_to',
    estimatedCost: 'estimated_cost',
    notes: 'notes',
  };

  // ── Maintenance Requests ──────────────────────────────────────

  async listMaintenanceRequests(
    agencyId: string,
    q: { page?: number; limit?: number; status?: string; priority?: string; propertyId?: string; tenantId?: string },
  ) {
    const { page = 1, limit = 20, status, priority, propertyId, tenantId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE r.agency_id = $1 AND r.deleted_at IS NULL';
    if (status) { params.push(status); where += ` AND r.status = $${params.length}`; }
    if (priority) { params.push(priority); where += ` AND r.priority = $${params.length}`; }
    if (propertyId) { params.push(propertyId); where += ` AND r.property_id = $${params.length}`; }
    if (tenantId) { params.push(tenantId); where += ` AND r.tenant_id = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT r.*, p."addressLine1", p.city, p.postcode, t.name AS tenant_name, t.email AS tenant_email
       FROM kiki.maintenance_requests r
       LEFT JOIN crm.properties p ON p.id = r."propertyId"
       LEFT JOIN crm.tenants t ON t.id = r."tenantId"
       ${where}
       ORDER BY r."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.maintenance_requests r ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async createMaintenanceRequest(
    agencyId: string,
    dto: { tenantId: string; propertyId: string; category: string; priority: string; title: string; description: string },
  ) {
    if (!dto.tenantId) throw new BadRequestException('tenantId is required');
    if (!dto.propertyId) throw new BadRequestException('propertyId is required');
    if (!dto.category) throw new BadRequestException('category is required');
    if (!dto.title?.trim()) throw new BadRequestException('title is required');
    const [row] = await this.ds.query(
      `INSERT INTO kiki.maintenance_requests
       ("agencyId", "tenantId", "propertyId", category, priority, title, description, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'open') RETURNING *`,
      [agencyId, dto.tenantId, dto.propertyId, dto.category, dto.priority, dto.title, dto.description],
    );
    return row;
  }

  async getMaintenanceRequest(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT r.*, p."addressLine1", p.city, p.postcode, t.name AS tenant_name, t.email AS tenant_email
       FROM kiki.maintenance_requests r
       LEFT JOIN crm.properties p ON p.id = r."propertyId"
       LEFT JOIN crm.tenants t ON t.id = r."tenantId"
       WHERE r.id = $1 AND r."agencyId" = $2 AND r.deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  async updateMaintenanceRequest(id: string, agencyId: string, dto: any) {
    const fields: string[] = [];
    const params: any[] = [];
    let idx = 1;
    for (const [key, value] of Object.entries(dto)) {
      if (value === undefined) continue;
      const col = TenantExperienceService.MR_COL_MAP[key];
      if (!col) continue;
      fields.push(`${col} = $${idx++}`);
      params.push(value);
    }
    if (!fields.length) throw new BadRequestException('No valid fields to update');
    params.push(id, agencyId);
    const [row] = await this.ds.query(
      `UPDATE kiki.maintenance_requests SET ${fields.join(', ')} WHERE id = ${idx++} AND "agencyId" = ${idx} AND deleted_at IS NULL RETURNING *`,
      params,
    );
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  async deleteMaintenanceRequest(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.maintenance_requests SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Maintenance request not found');
    return { deleted: true };
  }

  async completeMaintenanceRequest(id: string, agencyId: string, dto: { actualCost?: number; resolutionNotes?: string }) {
    const [row] = await this.ds.query(
      `UPDATE kiki.maintenance_requests
       SET status = 'completed', "completedAt" = NOW(), "actualCost" = COALESCE($1, "actualCost"), "resolutionNotes" = COALESCE($2, "resolutionNotes")
       WHERE id = $3 AND "agencyId" = $4 AND deleted_at IS NULL RETURNING *`,
      [dto.actualCost ?? null, dto.resolutionNotes ?? null, id, agencyId],
    );
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  async rateMaintenanceRequest(id: string, agencyId: string, dto: { rating: number; feedback?: string }) {
    const rating = Number(dto.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new BadRequestException('rating must be an integer between 1 and 5');
    const [row] = await this.ds.query(
      `UPDATE kiki.maintenance_requests
       SET "tenantRating" = $1, "tenantFeedback" = $2
       WHERE id = $3 AND "agencyId" = $4 AND deleted_at IS NULL RETURNING *`,
      [rating, dto.feedback ?? null, id, agencyId],
    );
    if (!row) throw new NotFoundException('Maintenance request not found');
    return row;
  }

  // ── Tenant Documents ──────────────────────────────────────────

  async listTenantDocuments(
    agencyId: string,
    q: { page?: number; limit?: number; tenantId?: string; type?: string },
  ) {
    const { page = 1, limit = 20, tenantId, type } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE d.agency_id = $1 AND d.deleted_at IS NULL';
    if (tenantId) { params.push(tenantId); where += ` AND d.tenant_id = $${params.length}`; }
    if (type) { params.push(type); where += ` AND d.type = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT d.*, t.name AS tenant_name
       FROM kiki.tenant_documents d
       LEFT JOIN crm.tenants t ON t.id = d."tenantId"
       ${where}
       ORDER BY d."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.tenant_documents d ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async uploadTenantDocument(
    agencyId: string,
    dto: { tenantId: string; name: string; type: string; url: string; fileSize?: number; sharedWithTenant?: boolean },
  ) {
    if (!dto.tenantId) throw new BadRequestException('tenantId is required');
    if (!dto.name?.trim()) throw new BadRequestException('name is required');
    if (!dto.url) throw new BadRequestException('url is required');
    const [row] = await this.ds.query(
      `INSERT INTO kiki.tenant_documents
       ("agencyId", "tenantId", name, type, url, "fileSize", "uploadedBy", "sharedWithTenant")
       VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8, false)) RETURNING *`,
      [agencyId, dto.tenantId, dto.name, dto.type, dto.url, dto.fileSize ?? null, null, dto.sharedWithTenant ?? false],
    );
    return row;
  }

  async shareDocumentWithTenant(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.tenant_documents SET "sharedWithTenant" = true WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL RETURNING *`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Tenant document not found');
    return row;
  }

  async deleteTenantDocument(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.tenant_documents SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Tenant document not found');
    return { deleted: true };
  }

  // ── Tenant Reviews ────────────────────────────────────────────

  async createTenantReview(
    agencyId: string,
    dto: { tenantId: string; propertyId: string; tenancyId?: string; rating: number; reviewText?: string; category?: string },
  ) {
    if (!dto.tenantId) throw new BadRequestException('tenantId is required');
    if (!dto.propertyId) throw new BadRequestException('propertyId is required');
    const rating = Number(dto.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new BadRequestException('rating must be an integer between 1 and 5');
    const [row] = await this.ds.query(
      `INSERT INTO kiki.tenant_reviews
       ("agencyId", "tenantId", "propertyId", "tenancyId", rating, "reviewText", category, "isPublished")
       VALUES ($1,$2,$3,$4,$5,$6,$7,false) RETURNING *`,
      [agencyId, dto.tenantId, dto.propertyId, dto.tenancyId ?? null, rating, dto.reviewText ?? null, dto.category ?? null],
    );
    return row;
  }

  async listTenantReviews(
    agencyId: string,
    q: { page?: number; limit?: number; propertyId?: string; tenantId?: string },
  ) {
    const { page = 1, limit = 20, propertyId, tenantId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE r.agency_id = $1 AND r.deleted_at IS NULL';
    if (propertyId) { params.push(propertyId); where += ` AND r.property_id = $${params.length}`; }
    if (tenantId) { params.push(tenantId); where += ` AND r.tenant_id = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT r.*, p."addressLine1", p.city, p.postcode, t.name AS tenant_name
       FROM kiki.tenant_reviews r
       LEFT JOIN crm.properties p ON p.id = r."propertyId"
       LEFT JOIN crm.tenants t ON t.id = r."tenantId"
       ${where}
       ORDER BY r."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.tenant_reviews r ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async publishReview(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.tenant_reviews SET "isPublished" = true WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL RETURNING *`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Tenant review not found');
    return row;
  }

  async deleteReview(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.tenant_reviews SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Tenant review not found');
    return { deleted: true };
  }

  // ── Dashboard ─────────────────────────────────────────────────

  async getTenantDashboard(agencyId: string, tenantId: string) {
    const [openMaintenance] = await this.ds.query(
      `SELECT COUNT(*)::int AS count FROM kiki.maintenance_requests
       WHERE "agencyId" = $1 AND "tenantId" = $2 AND status NOT IN ('completed','cancelled') AND deleted_at IS NULL`,
      [agencyId, tenantId],
    );

    const upcomingAppointments = await this.ds.query(
      `SELECT r.id, r.title, r."scheduledAt", r.status, r.priority
       FROM kiki.maintenance_requests r
       WHERE r."agencyId" = $1 AND r."tenantId" = $2 AND r."scheduledAt" IS NOT NULL AND r."scheduledAt" > NOW() AND r.deleted_at IS NULL
       ORDER BY r."scheduledAt" ASC LIMIT 5`,
      [agencyId, tenantId],
    );

    const recentDocuments = await this.ds.query(
      `SELECT id, name, type, url, "sharedWithTenant", "createdAt"
       FROM kiki.tenant_documents
       WHERE "agencyId" = $1 AND "tenantId" = $2 AND deleted_at IS NULL
       ORDER BY "createdAt" DESC LIMIT 5`,
      [agencyId, tenantId],
    );

    const [unreadActivity] = await this.ds.query(
      `SELECT COUNT(*)::int AS count FROM kiki.tenant_portal_activity
       WHERE "agencyId" = $1 AND "tenantId" = $2 AND deleted_at IS NULL`,
      [agencyId, tenantId],
    );

    const [property] = await this.ds.query(
      `SELECT p.id, p."addressLine1", p.city, p.postcode, p.price, p."propertyType"
       FROM kiki.maintenance_requests r
       JOIN crm.properties p ON p.id = r."propertyId"
       WHERE r."agencyId" = $1 AND r."tenantId" = $2 AND r.deleted_at IS NULL
       LIMIT 1`,
      [agencyId, tenantId],
    );

    return {
      openMaintenanceCount: openMaintenance.count,
      upcomingAppointments,
      recentDocuments,
      unreadActivityCount: unreadActivity.count,
      propertyInfo: property ?? null,
    };
  }

  async logActivity(
    agencyId: string,
    tenantId: string,
    activityType: string,
    description: string,
    referenceType?: string,
    referenceId?: string,
  ) {
    const [row] = await this.ds.query(
      `INSERT INTO kiki.tenant_portal_activity
       ("agencyId", "tenantId", "activityType", description, "referenceType", "referenceId")
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [agencyId, tenantId, activityType, description, referenceType ?? null, referenceId ?? null],
    );
    return row;
  }
}
