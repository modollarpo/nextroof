import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';

const TYPE_MAP: Record<string, string> = {
  rent: 'rent_receipt',
  rent_payment: 'rent_receipt',
  open_banking_rent: 'rent_receipt',
  deposit: 'deposit_receipt',
  deposit_payment: 'deposit_receipt',
  invoice: 'invoice',
  maintenance: 'maintenance_invoice',
  maintenance_fee: 'maintenance_invoice',
  statement: 'landlord_statement',
  topup: 'invoice',
};

@Injectable()
export class PaymentsService {
  private readonly log = new Logger(PaymentsService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async listReceipts(userId: string, opts: { search?: string; type?: string; limit?: number } = {}) {
    const { search, type, limit = 100 } = opts;
    const params: any[] = [userId];
    let paramIdx = 2;
    const conds: string[] = ['w."ownerId" = $1'];

    if (type && TYPE_MAP[type]) {
      conds.push(`t.type = $${paramIdx++}`);
      params.push(TYPE_MAP[type]);
    }
    if (search) {
      conds.push(`(t.reference ILIKE $${paramIdx} OR COALESCE(t.description, '') ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const sql = `
      SELECT t.id, t.type, t.direction, t.amount, t.currency, t.status,
             t.reference, t.description, t."settledAt", t."createdAt",
             COALESCE(w."ownerEmail", u.email) AS owner_email
      FROM payments.transactions t
      LEFT JOIN payments.wallets w ON w.id = t."walletId"
      LEFT JOIN auth.users u ON u.id = w."ownerId"
      ${whereClause}
      ORDER BY t."createdAt" DESC
      LIMIT $${paramIdx++}
    `;
    params.push(limit);

    const rows = await this.ds.query(sql, params);
    const results = rows.map((r: any) => ({
      id: r.id,
      type: TYPE_MAP[r.type] ?? r.type,
      reference: r.reference ?? r.id,
      description: r.description ?? '',
      amount: Number(r.amount ?? 0),
      currency: r.currency ?? 'GBP',
      status: r.status ?? 'settled',
      createdAt: r.createdAt ?? r.settledAt,
      settledAt: r.settledAt,
      pdfUrl: null,
    }));

    return { results, total: results.length };
  }
}
