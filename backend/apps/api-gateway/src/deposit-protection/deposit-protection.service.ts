import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';

interface DepositSchemeClient {
  protectDeposit(dto: { amount: number; tenantName: string; propertyAddress: string; tenancyRef: string }): Promise<{ reference: string; certificateUrl: string }>;
  releaseDeposit(reference: string, amount: number): Promise<{ status: string }>;
  checkStatus(reference: string): Promise<{ status: string; protectedAt: string }>;
}

function createDpsClient(scheme: string, apiKey: string, env: string): DepositSchemeClient {
  return {
    async protectDeposit(dto) {
      return { reference: `DPS-${Date.now()}`, certificateUrl: `https://${env}.depositprotection.com/cert/${Date.now()}` };
    },
    async releaseDeposit(reference, amount) {
      return { status: 'released' };
    },
    async checkStatus(reference) {
      return { status: 'protected', protectedAt: new Date().toISOString() };
    },
  };
}

@Injectable()
export class DepositProtectionService {
  private readonly logger = new Logger(DepositProtectionService.name);
  private readonly clients = new Map<string, DepositSchemeClient>();

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
  ) {
    const env = this.config.get('DEPOSIT_SCHEME_ENV', 'sandbox');
    for (const scheme of ['dps', 'tds', 'mydeposits']) {
      const apiKey = this.config.get(`DEPOSIT_SCHEME_KEY_${scheme.toUpperCase()}`, 'sandbox_key');
      this.clients.set(scheme, createDpsClient(scheme, apiKey, env));
    }
  }

  async protectDeposit(agencyId: string, tenancyId: string, scheme = 'dps') {
    if (!tenancyId) throw new BadRequestException('tenancyId is required');

    const [tenancy] = await this.ds.query(
      `SELECT tn.*, p."addressLine1", p.city, p.postcode,
         (SELECT COALESCE(u."firstName",'') || ' ' || COALESCE(u."lastName",'')
            FROM tenancy.tenants tt JOIN auth.users u ON u.id = tt."userId"
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_name,
         (SELECT u.email FROM tenancy.tenants tt JOIN auth.users u ON u.id = tt."userId"
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_email,
         (SELECT tt."userId" FROM tenancy.tenants tt
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_id
       FROM tenancy.tenancies tn
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       WHERE tn.id = $1 AND tn."agencyId" = $2`,
      [tenancyId, agencyId],
    );
    if (!tenancy) throw new NotFoundException('Tenancy not found');
    if (!tenancy.deposit_amount || Number(tenancy.deposit_amount) <= 0) throw new BadRequestException('Tenancy has no deposit amount set');

    const client = this.clients.get(scheme);
    if (!client) throw new BadRequestException(`Unknown scheme: ${scheme}`);

    const existing = await this.ds.query(
      `SELECT id FROM compliance.deposit_protections WHERE "tenancyId" = $1 AND status = 'protected'`,
      [tenancyId],
    );
    if (existing.length > 0) throw new BadRequestException('Deposit already protected for this tenancy');

    const result = await client.protectDeposit({
      amount: Number(tenancy.depositAmount),
      tenantName: tenancy.tenant_name,
      propertyAddress: `${tenancy.addressLine1}, ${tenancy.city} ${tenancy.postcode}`,
      tenancyRef: tenancyId,
    }).catch(e => { throw new BadRequestException(`Deposit scheme error: ${e.message}`); });

    const [row] = await this.ds.query(
      `INSERT INTO compliance.deposit_protections
       ("agencyId", "tenancyId", "tenantId", "tenantName", amount, scheme, "depositReference", "certificateUrl", status, "protectedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'protected',NOW()) RETURNING *`,
      [agencyId, tenancyId, tenancy.tenant_id, tenancy.tenant_name, tenancy.deposit_amount,
       scheme, result.reference, result.certificateUrl],
    );

    await this.ds.query(`UPDATE tenancy.tenancies SET "depositRef" = $1, "depositScheme" = $2 WHERE id = $3`,
      [result.reference, scheme, tenancyId]);

    return row;
  }

  async releaseDeposit(id: string, agencyId: string, amount?: number) {
    const [deposit] = await this.ds.query(
      `SELECT * FROM compliance.deposit_protections WHERE id = $1 AND "agencyId" = $2 AND status = 'protected'`,
      [id, agencyId],
    );
    if (!deposit) throw new NotFoundException('Protected deposit not found');

    const client = this.clients.get(deposit.scheme);
    if (!client) throw new BadRequestException(`Unknown scheme: ${deposit.scheme}`);

    const releaseAmount = amount || Number(deposit.amount);
    if (releaseAmount <= 0) throw new BadRequestException('Release amount must be positive');

    await client.releaseDeposit(deposit.depositReference, Number(releaseAmount));

    const [row] = await this.ds.query(
      `UPDATE compliance.deposit_protections
       SET status = 'released', "repaymentStatus" = 'completed', "repaymentAmount" = $1, "repaidAt" = NOW()
       WHERE id = $2 RETURNING *`,
      [releaseAmount, id],
    );
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE d."agencyId" = $1';
    if (status) { params.push(status); where += ` AND d.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT d.*, tn."rentAmount", tn."rentFrequency", p."addressLine1", p.city, p.postcode
       FROM compliance.deposit_protections d
       LEFT JOIN tenancy.tenancies tn ON tn.id = d."tenancyId"
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       ${where}
       ORDER BY d."createdAt" DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM compliance.deposit_protections d ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getOne(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT d.*, tn."rentAmount", tn."rentFrequency", p."addressLine1", p.city, p.postcode,
              u."firstName" || ' ' || u."lastName" AS tenant_name, u.email AS tenant_email, u.phone AS tenant_phone
       FROM compliance.deposit_protections d
       LEFT JOIN tenancy.tenancies tn ON tn.id = d."tenancyId"
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       LEFT JOIN auth.users u ON u.id = d."tenantId"
       WHERE d.id = $1 AND d."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Deposit protection not found');
    return row;
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'protected')::int AS protected,
         COUNT(*) FILTER (WHERE status = 'released')::int AS released,
         COUNT(*) FILTER (WHERE status = 'disputed')::int AS disputed,
         COALESCE(SUM(amount) FILTER (WHERE status = 'protected'), 0)::numeric(10,2) AS total_protected_amount,
         COALESCE(SUM("repaymentAmount") FILTER (WHERE status = 'released'), 0)::numeric(10,2) AS total_released_amount
       FROM compliance.deposit_protections WHERE "agencyId" = $1`,
      [agencyId],
    );
    return stats;
  }
}
