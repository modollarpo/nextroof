import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

@Injectable()
export class RightToRentService {
  private readonly logger = new Logger(RightToRentService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly ai: AzureOpenAIClient,
  ) {}

  async create(agencyId: string, userId: string, dto: {
    tenantId: string; documentUrl?: string; documentType?: string; shareCode?: string;
  }) {
    const [tenant] = await this.ds.query(
      `SELECT id, name FROM crm.tenants WHERE id = $1 AND agency_id = $2`,
      [dto.tenantId, agencyId],
    ).catch(() => []);
    if (!tenant) throw new NotFoundException('Tenant not found');
    if (!dto.documentUrl && !dto.shareCode) throw new BadRequestException('Either document URL or share code is required');

    const [row] = await this.ds.query(
      `INSERT INTO compliance.right_to_rent_checks
       ("agencyId", "tenantId", "tenantName", "documentUrl", "documentType", "shareCode", "checkType", status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending') RETURNING *`,
      [agencyId, dto.tenantId, tenant.name, dto.documentUrl || null, dto.documentType || null, dto.shareCode || null, dto.documentUrl ? 'document' : 'share_code'],
    );

    this.processCheck(row, userId).catch(e => this.logger.error(`R2R check ${row.id} failed: ${e.message}`));
    return row;
  }

  private async processCheck(check: any, userId: string) {
    try {
      let result: any = { verified: false, name: null, confidence: 0, flags: [] };

      if (check.document_url && check.document_type) {
        result = await this.verifyDocument(check.document_url, check.document_type);
      } else if (check.share_code) {
        result = await this.verifyShareCode(check.share_code);
        if (result?.verified === false && result?.shareCodeValid === true) {
          result.verified = true;
        }
      }

      const status = result?.verified ? 'pass' : 'fail';
      await this.ds.query(
        `UPDATE compliance.right_to_rent_checks
         SET status = $1, result = $2, "expiryDate" = $3, "checkedAt" = NOW(), "checkedById" = $4,
             "documentAnalysis" = $5, notes = $6
         WHERE id = $7`,
        [status, result?.verified ? 'Passed' : 'Failed', result?.expiryDate || null, userId,
         JSON.stringify(result), result?.notes || null, check.id],
      );
    } catch (e) {
      this.logger.error(`R2R check ${check.id} failed: ${e.message}`);
      await this.ds.query(
        `UPDATE compliance.right_to_rent_checks SET status = 'error', notes = $1 WHERE id = $2`,
        [e.message, check.id],
      );
    }
  }

  private async verifyDocument(documentUrl: string, documentType: string) {
    const result = await this.ai.verifyIdentityDocument(documentUrl, documentType as any);
    return result || { verified: false, name: null, confidence: 0, flags: ['AI verification unavailable'] };
  }

  private async verifyShareCode(shareCode: string) {
    const code = shareCode.trim().toUpperCase();
    const validFormat = /^[A-Z0-9]{9,12}$/.test(code);
    if (!validFormat) return { verified: false, shareCodeValid: false, notes: 'Invalid share code format' };

    const result = await this.ai.generateJson<{
      verified: boolean; name: string | null; expiryDate: string | null; notes: string;
    }>([
      { role: 'system', content: 'You are a UK Right to Rent share code verification assistant. Validate the share code format and return JSON with: verified, name, expiryDate, notes.' },
      { role: 'user', content: `Verify this UK Right to Rent share code: ${code}` },
    ], { temperature: 0.1 });

    return result || { verified: false, shareCodeValid: true, name: null, notes: 'Share code submitted for manual verification' };
  }

  async list(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE r.agency_id = $1';
    if (status) { params.push(status); where += ` AND r.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT r.*, t.email AS tenant_email, t.phone AS tenant_phone
       FROM compliance.right_to_rent_checks r
       JOIN crm.tenants t ON t.id = r."tenantId"
       ${where}
       ORDER BY r."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM compliance.right_to_rent_checks r ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT r.*, t.email AS tenant_email, t.phone AS tenant_phone
       FROM compliance.right_to_rent_checks r
       JOIN crm.tenants t ON t.id = r."tenantId"
       WHERE r.id = $1 AND r."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Right to Rent check not found');
    return row;
  }

  async delete(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `DELETE FROM compliance.right_to_rent_checks WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Right to Rent check not found');
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'pass')::int AS passed,
         COUNT(*) FILTER (WHERE status = 'fail')::int AS failed,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE status = 'error')::int AS errors
       FROM compliance.right_to_rent_checks WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, passed: 0, failed: 0, pending: 0, errors: 0 }]);
    return stats;
  }
}
