// backend/src/auth/gdpr.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';

@Injectable()
export class GdprService {
  private readonly log = new Logger(GdprService.name);
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async exportUserData(userId: string) {
    const r = this.ds.createQueryRunner();
    await r.connect();
    try {
      const [profile] = await r.query(
        `SELECT id, email, "firstName", "lastName", phone, role, "createdAt"
         FROM auth.users WHERE id = $1`, [userId]);
      const txns = await r.query(
        `SELECT t.id, t.type, t.direction, t.amount, t.currency, t.status,
                t.reference, t.description, t."createdAt"
         FROM payments.transactions t
         JOIN payments.wallets w ON w.id = t."walletId"
         WHERE w."ownerId" = $1
         ORDER BY t."createdAt" DESC LIMIT 200`, [userId]);
      const interactions = await r.query(
        `SELECT v.id, v."propertyId", v."viewingType" AS type, v.status, v."createdAt"
         FROM crm.viewings v
         JOIN crm.clients c ON c.id = v."clientId"
         WHERE c."userId" = $1 LIMIT 200`, [userId]);
      const messages = await r.query(
        `SELECT id, subject, body, channel, "sentAt"
         FROM crm.communications WHERE "senderId" = $1 LIMIT 500`, [userId]);
      return {
        exportedAt: new Date().toISOString(),
        dataController: 'nextroof Limited',
        legalBasis: 'GDPR Article 15 — Right of Access',
        contact: 'privacy@nextroof.co.uk',
        profile: profile ?? {},
        transactions: txns,
        propertyInteractions: interactions,
        messages,
      };
    } finally { await r.release(); }
  }

  async exportPortableData(userId: string) {
    const r = this.ds.createQueryRunner();
    await r.connect();
    try {
      const [profile] = await r.query(
        `SELECT email, "firstName", "lastName", phone, "createdAt"
         FROM auth.users WHERE id = $1`, [userId]);
      const txns = await r.query(
        `SELECT t.type, t.direction, t.amount, t.currency, t.status, t."createdAt"
         FROM payments.transactions t
         JOIN payments.wallets w ON w.id = t."walletId"
         WHERE w."ownerId" = $1
         ORDER BY t."createdAt" DESC`, [userId]);
      return { schema: 'nextroof-portability-v1', exportedAt: new Date().toISOString(), profile, transactions: txns };
    } finally { await r.release(); }
  }

  async checkErasureBlockers(userId: string): Promise<string[]> {
    const r = this.ds.createQueryRunner();
    await r.connect();
    const blockers: string[] = [];
    try {
      const [at] = await r.query(
        `SELECT t.id
         FROM tenancy.tenancies t
         LEFT JOIN tenancy.tenancy_tenants tt ON tt."tenancyId" = t.id
         WHERE (tt."userId" = $1 OR t."landlordId" = $1) AND t.status = 'active'
         LIMIT 1`, [userId]);
      if (at) blockers.push('Active tenancy exists. End the tenancy before requesting deletion.');
      const [pp] = await r.query(
        `SELECT t.id
         FROM payments.transactions t
         JOIN payments.wallets w ON w.id = t."walletId"
         WHERE w."ownerId" = $1 AND t.status IN ('pending','processing')
         LIMIT 1`, [userId]);
      if (pp) blockers.push('Pending transactions. Wait for them to complete.');
      const [oa] = await r.query(
        `SELECT id FROM arrears.risk_assessments
         WHERE "tenantUserId" = $1 AND resolved = false LIMIT 1`, [userId]);
      if (oa) blockers.push('Outstanding arrears balance. Clear balance before deleting account.');
    } finally { await r.release(); }
    return blockers;
  }

  async queueErasure(userId: string, reason: string): Promise<string> {
    const requestId = `gdpr-${userId}-${Date.now()}`;
    await this.ds.query(
      `UPDATE auth.users
       SET "deletion_requested_at" = NOW(), "deletion_reason" = $2, "deletion_request_id" = $3
       WHERE id = $1`,
      [userId, reason, requestId]
    );
    return requestId;
  }
}
