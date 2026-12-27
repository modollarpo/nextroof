import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { DpsClientService } from './dps/dps-client.service';
import { DpsMapper } from './dps/dps-mapper';

interface DepositSchemeClient {
  configured: boolean;
  protectDeposit(dto: { amount: number; tenantName: string; propertyAddress: string; tenancyRef: string }): Promise<{ reference: string; certificateUrl: string }>;
  releaseDeposit(reference: string, amount: number): Promise<{ status: string }>;
  checkStatus(reference: string): Promise<{ status: string; protectedAt: string }>;
}

const PLACEHOLDER_KEY = /^(sandbox_key|your-|changeme|change_me|placeholder|xxx)/i;

function createDpsClient(scheme: string, apiKey: string, apiBase: string): DepositSchemeClient {
  const configured = !!apiKey && !!apiBase && !PLACEHOLDER_KEY.test(apiKey);
  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(scheme === 'dps'
      ? { 'x-api-key': apiKey }
      : { Authorization: `Bearer ${apiKey}` }),
  };
  const ep = (p: string) => `${apiBase.replace(/\/$/, '')}${p}`;

  return {
    configured,
    // Real provider integration (DPS / TDS / MyDeposits REST APIs). The exact
    // resource paths should be confirmed against the scheme's integration docs
    // when credentials are provisioned; until then these calls fail closed
    // instead of fabricating references.
    async protectDeposit(dto) {
      if (!configured) {
        throw new Error(
          `Deposit scheme '${scheme}' not configured — set DEPOSIT_SCHEME_KEY_${scheme.toUpperCase()}` +
          ` and DEPOSIT_SCHEME_${scheme.toUpperCase()}_API_URL. Refusing to fabricate a protection reference.`,
        );
      }
      const res = await fetch(ep('/deposits'), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          amount: dto.amount,
          currency: 'GBP',
          tenantName: dto.tenantName,
          propertyAddress: dto.propertyAddress,
          tenancyRef: dto.tenancyRef,
        }),
      });
      if (!res.ok) throw new Error(`Deposit scheme '${scheme}' protect failed: ${res.status} ${await res.text()}`);
      const data: any = await res.json();
      const reference = data?.reference ?? data?.depositReference ?? data?.id;
      if (!reference) throw new Error(`Deposit scheme '${scheme}' returned no protection reference`);
      return { reference: String(reference), certificateUrl: data?.certificateUrl ?? '' };
    },
    async releaseDeposit(reference, amount) {
      if (!configured) throw new Error(`Deposit scheme '${scheme}' not configured — cannot release deposit`);
      const res = await fetch(ep(`/deposits/${encodeURIComponent(reference)}/${scheme === 'dps' ? 'release' : 'repayment'}`), {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ amount }),
      });
      if (!res.ok) throw new Error(`Deposit scheme '${scheme}' release failed: ${res.status} ${await res.text()}`);
      return { status: 'released' };
    },
    async checkStatus(reference) {
      if (!configured) throw new Error(`Deposit scheme '${scheme}' not configured`);
      const res = await fetch(ep(`/deposits/${encodeURIComponent(reference)}`), { headers: authHeaders });
      if (!res.ok) throw new Error(`Deposit scheme '${scheme}' status failed: ${res.status}`);
      const data: any = await res.json();
      return { status: data?.status ?? 'protected', protectedAt: data?.protectedAt ?? new Date().toISOString() };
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
    private readonly dpsClient: DpsClientService,
  ) {
    for (const scheme of ['dps', 'tds', 'mydeposits']) {
      const apiKey = this.config.get(`DEPOSIT_SCHEME_KEY_${scheme.toUpperCase()}`, '');
      const apiBase = this.config.get(`DEPOSIT_SCHEME_${scheme.toUpperCase()}_API_URL`, '');
      this.clients.set(scheme, createDpsClient(scheme, apiKey, apiBase));
    }
    this.ensureTable().catch(e => this.logger.warn(`deposit_protections table check: ${e.message}`));
  }

  private async ensureTable() {
    try {
      const [res] = await this.ds.query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='compliance' AND table_name='deposit_protections') AS exists`
      );
      if (!res?.exists) {
        this.logger.warn('deposit_protections table missing — creating...');
        await this.ds.query(`
          CREATE TABLE IF NOT EXISTS compliance.deposit_protections (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            "agencyId" UUID NOT NULL,
            "tenancyId" UUID NOT NULL,
            "tenantId" UUID,
            "tenantName" TEXT,
            amount NUMERIC(12,2) NOT NULL,
            scheme TEXT NOT NULL DEFAULT 'dps',
            "depositReference" TEXT,
            "certificateUrl" TEXT,
            "paymentReference" TEXT,
            "allocationReference" TEXT,
            status TEXT NOT NULL DEFAULT 'protected',
            "protectedAt" TIMESTAMPTZ DEFAULT NOW(),
            "repaymentStatus" TEXT,
            "repaymentAmount" NUMERIC(12,2),
            "repaidAt" TIMESTAMPTZ,
            "createdAt" TIMESTAMPTZ DEFAULT NOW(),
            "updatedAt" TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS idx_dp_tenancy ON compliance.deposit_protections ("tenancyId");
          CREATE INDEX IF NOT EXISTS idx_dp_agency ON compliance.deposit_protections ("agencyId");
          CREATE INDEX IF NOT EXISTS idx_dp_reference ON compliance.deposit_protections ("depositReference");
        `);
        this.logger.log('deposit_protections table created');
      } else {
        await this.ds.query(`
          ALTER TABLE compliance.deposit_protections ADD COLUMN IF NOT EXISTS "paymentReference" TEXT;
          ALTER TABLE compliance.deposit_protections ADD COLUMN IF NOT EXISTS "allocationReference" TEXT;
        `).catch(() => {});
      }
    } catch (e) {
      this.logger.error(`ensureTable error: ${e.message}`);
    }
  }

  async protectDeposit(agencyId: string, tenancyId: string, scheme = 'dps') {
    if (!tenancyId) throw new BadRequestException('tenancyId is required');

    const [tenancy] = await this.ds.query(
      `SELECT tn.*, p."addressLine1", p."addressLine2", p.city, p.county, p.postcode, p.type AS property_type, p.furnishing, p.bedrooms,
         (SELECT COALESCE(u."firstName",'') || ' ' || COALESCE(u."lastName",'')
            FROM tenancy.tenants tt JOIN auth.users u ON u.id = tt."userId"
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_name,
         (SELECT u.email FROM tenancy.tenants tt JOIN auth.users u ON u.id = tt."userId"
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_email,
         (SELECT u.phone FROM tenancy.tenants tt JOIN auth.users u ON u.id = tt."userId"
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_phone,
         (SELECT tt."userId" FROM tenancy.tenants tt
            WHERE tt."tenancyId" = tn.id ORDER BY tt."isPrimary" DESC, tt."createdAt" LIMIT 1) AS tenant_id
       FROM tenancy.tenancies tn
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       WHERE tn.id = $1 AND tn."agencyId" = $2`,
      [tenancyId, agencyId],
    );
    if (!tenancy) throw new NotFoundException('Tenancy not found');
    const depositAmt = Number(tenancy.deposit_amount || tenancy.depositAmount);
    if (!depositAmt || depositAmt <= 0) throw new BadRequestException('Tenancy has no deposit amount set');

    const client = this.clients.get(scheme);
    if (!client && scheme !== 'dps') throw new BadRequestException(`Unknown scheme: ${scheme}`);

    const existing = await this.ds.query(
      `SELECT id FROM compliance.deposit_protections WHERE "tenancyId" = $1 AND status IN ('protected', 'awaiting_payment', 'awaiting_bank_transfer')`,
      [tenancyId],
    );
    if (existing.length > 0) throw new BadRequestException('Deposit already protected or registered for this tenancy');

    let depositRef = '';
    let certUrl = '';
    let initialStatus = 'protected';

    if (scheme === 'dps' && this.dpsClient.isConfigured) {
      const dpsPayload = {
        AgentLandlordId: this.dpsClient.defaultAgentId,
        AddressLine1: (tenancy.addressLine1 || 'Property Address').substring(0, 50),
        AddressLine2: tenancy.addressLine2 ? tenancy.addressLine2.substring(0, 50) : undefined,
        Town: (tenancy.city || 'Town').substring(0, 50),
        County: tenancy.county ? tenancy.county.substring(0, 60) : undefined,
        Postcode: (tenancy.postcode || 'SW1A 1AA').trim().toUpperCase(),
        PropertyType: DpsMapper.mapPropertyType(tenancy.property_type),
        FurnishingType: DpsMapper.mapFurnishingType(tenancy.furnishing),
        NumberOfBedrooms: Math.min(Number(tenancy.bedrooms) || 1, 255),
        RentAmount: Number(tenancy.rent_amount || tenancy.rentAmount || 1000).toFixed(2),
        RentFrequency: DpsMapper.mapRentFrequency(tenancy.rent_frequency || tenancy.rentFrequency),
        TenancyStartDate: DpsMapper.formatDate(tenancy.startDate || tenancy.start_date),
        TenancyLength: DpsMapper.calculateLengthMonths(tenancy.startDate || tenancy.start_date, tenancy.endDate || tenancy.end_date),
        DepositAmount: depositAmt.toFixed(2),
        DatePaid: DpsMapper.formatDate(tenancy.depositPaidDate || tenancy.startDate || tenancy.start_date),
        TenancyReference: tenancyId.substring(0, 35),
        Tenants: [
          DpsMapper.mapTenant({
            firstName: tenancy.tenant_name?.split(' ')[0] || 'Tenant',
            lastName: tenancy.tenant_name?.split(' ').slice(1).join(' ') || 'Occupant',
            email: tenancy.tenant_email,
            phone: tenancy.tenant_phone,
          }),
        ],
      };
      const dpsRes = await this.dpsClient.createTenancy(dpsPayload);
      depositRef = dpsRes.depositId;
      initialStatus = 'awaiting_payment';
    } else if (client) {
      const result = await client.protectDeposit({
        amount: depositAmt,
        tenantName: tenancy.tenant_name,
        propertyAddress: `${tenancy.addressLine1}, ${tenancy.city} ${tenancy.postcode}`,
        tenancyRef: tenancyId,
      }).catch(e => { throw new BadRequestException(`Deposit scheme error: ${e.message}`); });
      depositRef = result.reference;
      certUrl = result.certificateUrl;
    }

    const [row] = await this.ds.query(
      `INSERT INTO compliance.deposit_protections
       ("agencyId", "tenancyId", "tenantId", "tenantName", amount, scheme, "depositReference", "certificateUrl", status, "protectedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) RETURNING *`,
      [agencyId, tenancyId, tenancy.tenant_id, tenancy.tenant_name, depositAmt,
       scheme, depositRef, certUrl, initialStatus],
    );

    await this.ds.query(`UPDATE tenancy.tenancies SET "depositRef" = $1, "depositScheme" = $2 WHERE id = $3`,
      [depositRef, scheme, tenancyId]).catch(() => {});

    return row;
  }

  async markForBankTransfer(agencyId: string, id: string, allocationReference?: string) {
    const [deposit] = await this.ds.query(
      `SELECT * FROM compliance.deposit_protections WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    );
    if (!deposit) throw new NotFoundException('Deposit protection record not found');
    if (!deposit.depositReference) throw new BadRequestException('Deposit has no DPS reference ID');

    const batchRef = (allocationReference || `NR-${Date.now().toString(36)}`).substring(0, 18).toUpperCase();
    const res = await this.dpsClient.markForBankTransfer({
      DepositId: deposit.depositReference,
      AllocationReference: batchRef,
    });

    const [updated] = await this.ds.query(
      `UPDATE compliance.deposit_protections
       SET status = 'awaiting_bank_transfer',
           "paymentReference" = $1,
           "allocationReference" = $2,
           "updatedAt" = NOW()
       WHERE id = $3 RETURNING *`,
      [res.paymentReference, batchRef, id],
    );
    return updated;
  }

  async releaseDeposit(id: string, agencyId: string, amount?: number) {
    const [deposit] = await this.ds.query(
      `SELECT * FROM compliance.deposit_protections WHERE id = $1 AND "agencyId" = $2 AND status = 'protected'`,
      [id, agencyId],
    );
    if (!deposit) throw new NotFoundException('Protected deposit not found');

    if (deposit.scheme === 'dps' && this.dpsClient.isConfigured) {
      throw new BadRequestException(
        'DPS custodial deposit release/repayment must be initiated via the DPS Landlord/Agent portal or once the DPS Repayment API spec is enabled.',
      );
    }

    const client = this.clients.get(deposit.scheme);
    if (!client) throw new BadRequestException(`Unknown scheme: ${deposit.scheme}`);

    const releaseAmount = amount || Number(deposit.amount);
    if (releaseAmount <= 0) throw new BadRequestException('Release amount must be positive');

    await client.releaseDeposit(deposit.depositReference, Number(releaseAmount)).catch((e: Error) => {
      throw new BadRequestException(`Deposit scheme error: ${e.message}`);
    });

    const [row] = await this.ds.query(
      `UPDATE compliance.deposit_protections
       SET status = 'released', "repaymentStatus" = 'completed', "repaymentAmount" = $1, "repaidAt" = NOW()
       WHERE id = $2 RETURNING *`,
      [releaseAmount, id],
    );
    return row;
  }

  async list(agencyId: string, q: { page?: number; limit?: number; status?: string; tenancyId?: string }) {
    const { page = 1, limit = 20, status, tenancyId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE d."agencyId" = $1';
    if (status) { params.push(status); where += ` AND d.status = $${params.length}`; }
    if (tenancyId) { params.push(tenancyId); where += ` AND d."tenancyId" = $${params.length}`; }
    params.push(limit, offset);
    let rows: any[] = [];
    let total = 0;
    try {
      rows = await this.ds.query(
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
      total = parseInt(count);
    } catch (e) {
      this.logger.warn(`list query error: ${e.message}`);
    }
    return { results: rows, total, page: +page, limit: +limit };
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
    ).catch(() => [{ total: 0, protected: 0, released: 0, disputed: 0, total_protected_amount: 0, total_released_amount: 0 }]);
    return stats;
  }
}
