import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';

interface GoCardlessApiClient {
  post(path: string, body: any): Promise<any>;
  get(path: string): Promise<any>;
}

function createGoCardlessClient(accessToken: string, env: string): GoCardlessApiClient {
  const base = env === 'live' ? 'https://api.gocardless.com' : 'https://api-sandbox.gocardless.com';
  return {
    async post(path: string, body: any) {
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${accessToken}`, 'GoCardless-Version': '2015-07-06' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `GoCardless error ${res.status}`);
      return data;
    },
    async get(path: string) {
      const res = await fetch(`${base}${path}`, {
        headers: { 'Authorization': `Bearer ${accessToken}`, 'GoCardless-Version': '2015-07-06' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `GoCardless error ${res.status}`);
      return data;
    },
  };
}

@Injectable()
export class RentCollectionService {
  private readonly logger = new Logger(RentCollectionService.name);
  private readonly gc: GoCardlessApiClient;
  private readonly redirectBase: string;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly config: ConfigService,
  ) {
    const token = this.config.get('GOCARDLESS_ACCESS_TOKEN', 'sandbox_xxx');
    const env = this.config.get('GOCARDLESS_ENVIRONMENT', 'sandbox');
    this.gc = createGoCardlessClient(token, env);
    this.redirectBase = this.config.get('APP_URL', 'http://localhost:3000');
  }

  createMandate(agencyId: string, tenancyId: string) { return this.createBillingRequest(agencyId, tenancyId); }

  async createBillingRequest(agencyId: string, tenancyId: string) {
    const [tenancy] = await this.ds.query(
      `SELECT tn.*, t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
       FROM crm.tenancies tn
       JOIN crm.tenants t ON t.id = tn.tenant_id
       WHERE tn.id = $1 AND tn."agencyId" = $2`,
      [tenancyId, agencyId],
    ).catch(() => []);
    if (!tenancy) throw new NotFoundException('Tenancy not found');
    if (!tenancy.tenant_email) throw new BadRequestException('Tenant must have an email address');

    const br = await this.gc.post('/billing_requests', {
      billing_requests: {
        mandate_request: { scheme: tenancy.rent_frequency === 'weekly' ? 'bacs' : 'autogiro' },
        description: `Rent collection for ${tenancy.tenant_name}`,
        metadata: { agency_id: agencyId, tenancy_id: tenancyId },
      },
    }).catch(e => { throw new BadRequestException(`GoCardless error: ${e.message}`); });

    const brId = br?.billing_requests?.id;
    if (!brId) throw new BadRequestException('Failed to create billing request');

    const flow = await this.gc.post('/billing_request_flows', {
      billing_request_flows: {
        redirect_uri: `${this.redirectBase}/dashboard/rent-collection/mandate-complete?billing_request_id=${brId}`,
        links: { billing_request: brId },
      },
    }).catch(e => { throw new BadRequestException(`GoCardless flow error: ${e.message}`); });

    const flowId = flow?.billing_request_flows?.id;
    const authUrl = flow?.billing_request_flows?.authorisation_url;
    if (!flowId || !authUrl) throw new BadRequestException('Failed to create billing request flow');

    await this.ds.query(
      `INSERT INTO kiki.rent_mandates ("agencyId", "tenancyId", "tenantId", "tenantName", "tenantEmail", status, "redirectUrl", reference, "maxAmount")
       VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8)
       ON CONFLICT DO NOTHING`,
      [agencyId, tenancyId, tenancy.tenant_id, tenancy.tenant_name, tenancy.tenant_email, authUrl, brId, tenancy.rent_amount || 0],
    );

    return { authorisationUrl: authUrl, billingRequestId: brId, flowId };
  }

  async completeMandate(billingRequestId: string, agencyId: string) {
    const br = await this.gc.get(`/billing_requests/${billingRequestId}`).catch(() => null);
    if (!br?.billing_requests) throw new BadRequestException('Billing request not found');

    const mandateId = br.billing_requests.links?.mandate;
    if (!mandateId) throw new BadRequestException('Mandate not yet authorised');

    const status = br.billing_requests.status === 'fulfilled' ? 'active' : 'pending';
    const mandate = await this.gc.get(`/mandates/${mandateId}`).catch(() => null);

    const nextDate = mandate?.mandates?.next_possible_charge_date || null;

    await this.ds.query(
      `UPDATE kiki.rent_mandates
       SET "mandateId" = $1, status = $2, scheme = $3, "nextCollectionDate" = $4, "updatedAt" = NOW()
       WHERE reference = $5 AND "agencyId" = $6`,
      [mandateId, status, mandate?.mandates?.scheme || null, nextDate, billingRequestId, agencyId],
    );

    return { mandateId, status, nextCollectionDate: nextDate };
  }

  async listMandates(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE m.agency_id = $1';
    if (status) { params.push(status); where += ` AND m.status = $${params.length}`; }

    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT m.*, tn."rentAmount", tn."rentFrequency",
              p."addressLine1", p.city, p.postcode,
              COALESCE(col.total_collected, 0) AS total_collected,
              COALESCE(col.failed_count, 0) AS failed_count
       FROM kiki.rent_mandates m
       LEFT JOIN crm.tenancies tn ON tn.id = m."tenancyId"
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       LEFT JOIN (
         SELECT "mandateId", SUM(amount) FILTER (WHERE status = 'collected') AS total_collected,
                COUNT(*) FILTER (WHERE status = 'failed') AS failed_count
         FROM kiki.rent_collections GROUP BY "mandateId"
       ) col ON col."mandateId" = m.id
       ${where}
       ORDER BY m."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.rent_mandates m ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getMandate(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT m.*, tn."rentAmount", tn."rentFrequency",
              p."addressLine1", p.city, p.postcode,
              t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
       FROM kiki.rent_mandates m
       LEFT JOIN crm.tenancies tn ON tn.id = m."tenancyId"
       LEFT JOIN crm.properties p ON p.id = tn."propertyId"
       LEFT JOIN crm.tenants t ON t.id = m."tenantId"
       WHERE m.id = $1 AND m."agencyId" = $2`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Mandate not found');
    return row;
  }

  async cancelMandate(id: string, agencyId: string) {
    const [mandate] = await this.ds.query(
      `SELECT * FROM kiki.rent_mandates WHERE id = $1 AND "agencyId" = $2`,
      [id, agencyId],
    );
    if (!mandate) throw new NotFoundException('Mandate not found');
    if (!mandate.mandate_id) throw new BadRequestException('No GoCardless mandate to cancel');

    try {
      await this.gc.post(`/mandates/${mandate.mandate_id}/actions/cancel`, {});
      await this.ds.query(
        `UPDATE kiki.rent_mandates SET status = 'cancelled', "cancelledAt" = NOW() WHERE id = $1`,
        [id],
      );
      return { status: 'cancelled' };
    } catch (e: any) {
      throw new BadRequestException(`Failed to cancel mandate: ${e.message}`);
    }
  }

  async collectPayment(mandateId: string, agencyId: string, amount?: number) {
    const [mandate] = await this.ds.query(
      `SELECT * FROM kiki.rent_mandates WHERE id = $1 AND "agencyId" = $2 AND status = 'active'`,
      [mandateId, agencyId],
    );
    if (!mandate) throw new NotFoundException('Active mandate not found');

    const collectAmount = amount || mandate.max_amount;

    const payment = await this.gc.post('/payments', {
      payments: {
        amount: Math.round(collectAmount * 100).toString(),
        currency: 'GBP',
        metadata: { agency_id: agencyId, mandate_id: mandateId, tenancy_id: mandate.tenancy_id },
        links: { mandate: mandate.mandate_id },
      },
    }).catch(e => { throw new BadRequestException(`GoCardless payment error: ${e.message}`); });

    const paymentId = payment?.payments?.id;
    const chargeDate = payment?.payments?.charge_date || null;

    const [row] = await this.ds.query(
      `INSERT INTO kiki.rent_collections ("agencyId", "mandateId", "tenancyId", "paymentId", amount, "dueDate", "chargeDate", status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending') RETURNING *`,
      [agencyId, mandateId, mandate.tenancy_id, paymentId, collectAmount, new Date(), chargeDate],
    );

    return row;
  }

  async listPayments(agencyId: string, q: { page?: number; limit?: number; mandateId?: string; status?: string }) {
    const { page = 1, limit = 20, mandateId, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE p.agency_id = $1';
    if (mandateId) { params.push(mandateId); where += ` AND p.mandate_id = $${params.length}`; }
    if (status) { params.push(status); where += ` AND p.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT p.*, m."tenantName", m."tenantEmail", m.scheme
       FROM kiki.rent_collections p
       LEFT JOIN kiki.rent_mandates m ON m.id = p."mandateId"
       ${where}
       ORDER BY p."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.rent_collections p ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async syncPaymentStatus(paymentId: string, agencyId: string) {
    const [payment] = await this.ds.query(
      `SELECT * FROM kiki.rent_collections WHERE id = $1 AND "agencyId" = $2 AND "paymentId" IS NOT NULL`,
      [paymentId, agencyId],
    );
    if (!payment) throw new NotFoundException('Payment not found');

    const gcPayment = await this.gc.get(`/payments/${payment.payment_id}`).catch(() => null);
    if (!gcPayment?.payments) throw new BadRequestException('Payment not found in GoCardless');

    const status = gcPayment.payments.status;
    const failReason = gcPayment.payments.links?.creditor_bank_refund_return_mandate
      ? gcPayment.payments.links.creditor_bank_refund_return_mandate
      : null;

    await this.ds.query(
      `UPDATE kiki.rent_collections
       SET status = $1, "collectedAt" = CASE WHEN $1 = 'paid' THEN NOW() ELSE "collectedAt" END,
           "failureReason" = $2, "updatedAt" = NOW()
       WHERE id = $3`,
      [status === 'paid_out' ? 'collected' : status, failReason, paymentId],
    );

    return { status: status === 'paid_out' ? 'collected' : status, failureReason: failReason };
  }

  async getStats(agencyId: string) {
    const [mandateStats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total_mandates,
         COUNT(*) FILTER (WHERE status = 'active')::int AS active_mandates,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_mandates,
         COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_mandates
       FROM kiki.rent_mandates WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total_mandates: 0, active_mandates: 0, pending_mandates: 0, cancelled_mandates: 0 }]);

    const [paymentStats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total_payments,
         COUNT(*) FILTER (WHERE status = 'collected')::int AS collected,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_payments,
         COUNT(*) FILTER (WHERE status IN ('failed','cancelled'))::int AS failed_payments,
         COALESCE(SUM(amount) FILTER (WHERE status = 'collected'), 0)::numeric(10,2) AS total_collected_amount
       FROM kiki.rent_collections WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total_payments: 0, collected: 0, pending_payments: 0, failed_payments: 0, total_collected_amount: 0 }]);

    return { ...mandateStats, ...paymentStats };
  }
}
