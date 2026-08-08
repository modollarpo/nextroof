import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { StorageService } from '../common/storage/storage.interface';
import { v4 as uuid } from 'uuid';

@Injectable()
export class LeaseParserService {
  private readonly logger = new Logger(LeaseParserService.name);
  private readonly bucket: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
    private readonly ai: AzureOpenAIClient,
    private readonly storage: StorageService,
  ) {
    this.bucket = this.config.get('STORAGE_LEASE_BUCKET', 'leases');
  }

  async parse(agencyId: string, userId: string, propertyId: string, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Lease document file is required');
    const maxSize = 20 * 1024 * 1024;
    if (file.size > maxSize) throw new BadRequestException('File exceeds 20 MB limit');

    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/tiff', 'image/webp'];
    const normalizedType = file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype;
    if (!allowedTypes.includes(normalizedType)) {
      throw new BadRequestException('Only PDF, PNG, JPEG, TIFF, and WebP documents are supported');
    }

    const fileKey = `${agencyId}/${propertyId}/${uuid()}_${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

    const stored = await this.storage.upload(this.bucket, fileKey, file.buffer, {
      contentType: normalizedType,
      metadata: { agencyId, propertyId, uploadedBy: userId },
    });

    let parsed;
    try {
      parsed = await this.ai.parseLeaseDocument(stored.url);
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Unknown AI parsing error';
      this.logger.error(`Lease parse failed for ${stored.url}: ${errMsg}`);
      const [row] = await this.ds.query(
        `INSERT INTO compliance.parsed_leases
         ("agencyId", "propertyId", "fileUrl", "fileName", "fileSizeBytes", status, "errorMessage", "uploadedById")
         VALUES ($1,$2,$3,$4,$5,'failed',$6,$7) RETURNING *`,
        [agencyId, propertyId, stored.url, file.originalname, file.size, errMsg, userId],
      );
      return row;
    }

    const [row] = await this.ds.query(
      `INSERT INTO compliance.parsed_leases
       ("agencyId", "propertyId", "fileUrl", "fileName", "fileSizeBytes",
        "rentAmount", "rentFrequency", "depositAmount", "depositScheme",
        "termMonths", "startDate", "endDate", "breakClauseDate", "breakClauseNoticeMonths",
        "landlordName", "tenantNames", "specialClauses", "keyClausesSummary", "rawExtraction",
        confidence, status, "uploadedById", "parsedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'completed',$21,NOW())
       RETURNING *`,
      [agencyId, propertyId, stored.url, file.originalname, file.size,
       parsed?.rentAmount ?? null, parsed?.rentFrequency ?? null,
       parsed?.depositAmount ?? null, null,
       null, parsed?.startDate ?? null, parsed?.endDate ?? null,
       parsed?.breakClause ?? null, null,
       parsed?.landlord ?? null,
       parsed?.tenant ? JSON.stringify([parsed.tenant]) : null,
       parsed?.specialClauses ? JSON.stringify(parsed.specialClauses) : null,
       null, JSON.stringify(parsed),
       parsed ? 0.85 : 0, userId],
    );

    this.logger.log(`Lease parsed: ${row.id} for property ${propertyId}`);
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; propertyId?: string; status?: string }) {
    const { page = 1, limit = 20, propertyId, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE l.agency_id = $1';
    if (propertyId) { params.push(propertyId); where += ` AND l.property_id = $${params.length}`; }
    if (status) { params.push(status); where += ` AND l.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT l.*, p."addressLine1", p.city, p.postcode
       FROM compliance.parsed_leases l
       LEFT JOIN crm.properties p ON p.id = l."propertyId"
       ${where}
       ORDER BY l."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM compliance.parsed_leases l ${where}`,
      params.slice(0, params.length - 2),
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT l.*, p."addressLine1", p.city, p.postcode, p.price
       FROM compliance.parsed_leases l
       LEFT JOIN crm.properties p ON p.id = l."propertyId"
       WHERE l.id = $1 AND l."agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Parsed lease not found');
    return row;
  }

  async delete(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `DELETE FROM compliance.parsed_leases WHERE id = $1 AND "agencyId" = $2 RETURNING "fileUrl"`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Parsed lease not found');
    try {
      const key = row.file_url.split('/').slice(-2).join('/');
      await this.storage.delete(this.bucket, key);
    } catch { /* orphan file acceptable */ }
  }

  async reparse(id: string, agencyId: string) {
    const [lease] = await this.ds.query(
      `SELECT * FROM compliance.parsed_leases WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!lease) throw new NotFoundException('Parsed lease not found');

    let parsed;
    try {
      parsed = await this.ai.parseLeaseDocument(lease.file_url);
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : 'Unknown AI parsing error';
      await this.ds.query(
        `UPDATE compliance.parsed_leases SET status = 'failed', "errorMessage" = $1 WHERE id = $2`,
        [errMsg, id],
      );
      throw new BadRequestException(`Reparse failed: ${errMsg}`);
    }

    const [updated] = await this.ds.query(
      `UPDATE compliance.parsed_leases
       SET "rentAmount" = $1, "rentFrequency" = $2, "depositAmount" = $3,
           "startDate" = $4, "endDate" = $5, "breakClauseDate" = $6,
           "landlordName" = $7, "tenantNames" = $8, "specialClauses" = $9,
           "rawExtraction" = $10, confidence = 0.85, status = 'completed',
           "errorMessage" = NULL, "parsedAt" = NOW()
       WHERE id = $11 RETURNING *`,
      [parsed?.rentAmount ?? null, parsed?.rentFrequency ?? null,
       parsed?.depositAmount ?? null,
       parsed?.startDate ?? null, parsed?.endDate ?? null,
       parsed?.breakClause ?? null,
       parsed?.landlord ?? null,
       parsed?.tenant ? JSON.stringify([parsed.tenant]) : null,
       parsed?.specialClauses ? JSON.stringify(parsed.specialClauses) : null,
       JSON.stringify(parsed), id],
    );

    return updated;
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
         COUNT(*) FILTER (WHERE status = 'failed')::int AS failed,
         ROUND(AVG(confidence)::numeric, 4)::float AS avg_confidence,
         COUNT(DISTINCT "propertyId")::int AS unique_properties
       FROM compliance.parsed_leases WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, completed: 0, failed: 0, avg_confidence: 0, unique_properties: 0 }]);
    return stats;
  }
}
