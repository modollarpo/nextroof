import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import PDFDocument from 'pdfkit';
import { PaymentsApi } from './payments.api';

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
      pdfUrl: '/api/v1/payments/receipts/' + r.id + '/pdf',
    }));

    return { results, total: results.length };
  }

  /** Branded NextRoof receipt/invoice PDF (same template as the tenancies PDF passport). */
  async getReceiptPdf(userId: string, receiptId: string): Promise<Buffer> {
    const rows: any[] = await this.ds.query(
      `SELECT t.id, t.type, t.direction, t.amount, t.currency, t.status,
              t.reference, t.description, t."settledAt", t."createdAt",
              COALESCE(w."ownerEmail", u.email) AS owner_email
       FROM payments.transactions t
       LEFT JOIN payments.wallets w ON w.id = t."walletId"
       LEFT JOIN auth.users u ON u.id = w."ownerId"
       WHERE w."ownerId" = $1 AND t.id = $2
       LIMIT 1`,
      [userId, receiptId],
    );
    if (!rows.length) throw new NotFoundException('Receipt not found');

    const r = rows[0];
    const label = TYPE_MAP[r.type] ?? r.type ?? 'rent_receipt';
    const title = label === 'rent_receipt' ? 'Rent Receipt' : label === 'deposit_receipt' ? 'Deposit Receipt' : label === 'invoice' ? 'Invoice' : 'Receipt';

    // ---- Branded PDF (NEXTROOF teal/dark, mirroring the Backend Brand palette) ----
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const buffers: Buffer[] = [];
    doc.on('data', (b: Buffer) => buffers.push(b));
    const done = new Promise<void>((res) => doc.on('end', () => res()));

    // Header band
    doc.rect(0, 0, doc.page.width, 110).fill('#0f172a');
    doc.fillColor('#14b8a6').font('Helvetica-Bold').fontSize(22).text('NEXTROOF', 48, 50);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(11).text(title, 48, 78apse;

    // Body
    doc.y = 150;
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12).text(title, 48, doc.y);

    const field = (t: string, v: string) => {
      doc.fillColor('#64748b').font('Helvetica').fontSize(10).text(t, 48, doc.y);
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(v || '—', 210, doc.y - 13);
      doc.moveDown(0.85);
    };

    field('Reference', r.reference ?? r.id);
    field('Status', r.status ?? 'settled');
    field('Date', r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-GB') : '—');
    field('Amount', `${r.currency ?? 'GBP'} ${Number(r.amount ?? 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`);
    field('Description', r.description ?? r.type ?? '');
    field('Owner', r.owner_email ?? '');

    doc.moveDown(1.5);
    doc.font('Helvetica').fontSize(8.5).fillColor('#94a3b8').text(
      'This is a NextRoof branded document. Generated automatically by NextRoof, your AI-powered tenancy management platform.',
      { align: 'center' },
    );

    doc.end();
    await done;
    return Buffer.concat(buffers);
  }
}
