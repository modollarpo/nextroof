import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';

@Injectable()
export class ReferralProgramService {
  private readonly logger = new Logger(ReferralProgramService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  async generateCode(agencyId: string, referrerId: string, dto: {
    referrerType?: string;
    commissionPercent?: number;
    commissionFlat?: number;
    maxUses?: number;
    expiresAt?: string;
  }) {
    const code = crypto.randomBytes(4).toString('hex');
    const [row] = await this.ds.query(
      `INSERT INTO kiki.referral_codes
       ("agencyId", "referrerId", code, "referrerType", "commissionPercent", "commissionFlat", "maxUses", "expiresAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [agencyId, referrerId, code, dto.referrerType ?? null, dto.commissionPercent ?? null, dto.commissionFlat ?? null, dto.maxUses ?? 0, dto.expiresAt ?? null],
    );
    return row;
  }

  async listCodes(agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE rc.agency_id = $1 AND rc.deleted_at IS NULL';
    if (status) { params.push(status); where += ` AND rc.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT rc.*
       FROM kiki.referral_codes rc
       ${where}
       ORDER BY rc."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.referral_codes rc ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getCode(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT * FROM kiki.referral_codes WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Referral code not found');
    return row;
  }

  async deleteCode(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.referral_codes SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Referral code not found');
    return { deleted: true };
  }

  async recordEarning(agencyId: string, code: string, dto: {
    referredTenancyId?: string;
    referredPropertyId?: string;
    amount: number;
    type?: string;
  }) {
    if (typeof dto.amount !== 'number' || dto.amount <= 0) throw new BadRequestException('amount must be a positive number');

    const [referralCode] = await this.ds.query(
      `SELECT * FROM kiki.referral_codes WHERE code = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [code, agencyId],
    );
    if (!referralCode) throw new NotFoundException('Referral code not found');
    if (referralCode.status !== 'active') throw new BadRequestException('Referral code is not active');
    if (referralCode.expires_at && new Date(referralCode.expires_at) < new Date()) throw new BadRequestException('Referral code has expired');
    if (referralCode.max_uses > 0 && referralCode.use_count >= referralCode.max_uses) throw new BadRequestException('Referral code has reached max uses');

    const queryRunner = this.ds.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const [earning] = await queryRunner.query(
        `INSERT INTO kiki.referral_earnings
         ("agencyId", "referralCodeId", "referrerId", "referredTenancyId", "referredPropertyId", amount, type)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [agencyId, referralCode.id, referralCode.referrer_id, dto.referredTenancyId ?? null, dto.referredPropertyId ?? null, dto.amount, dto.type ?? null],
      );

      await queryRunner.query(
        `UPDATE kiki.referral_codes SET "useCount" = "useCount" + 1 WHERE id = $1`,
        [referralCode.id],
      );

      await queryRunner.commitTransaction();
      return earning;
    } catch (e) {
      await queryRunner.rollbackTransaction();
      throw e;
    } finally {
      await queryRunner.release();
    }
  }

  async listEarnings(agencyId: string, q: { page?: number; limit?: number; referrerId?: string }) {
    const { page = 1, limit = 20, referrerId } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE re.agency_id = $1 AND re.deleted_at IS NULL';
    if (referrerId) { params.push(referrerId); where += ` AND re.referrer_id = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT re.*, rc.code AS referral_code
       FROM kiki.referral_earnings re
       LEFT JOIN kiki.referral_codes rc ON rc.id = re."referralCodeId"
       ${where}
       ORDER BY re."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.referral_earnings re ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getEarning(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT re.*, rc.code AS referral_code
       FROM kiki.referral_earnings re
       LEFT JOIN kiki.referral_codes rc ON rc.id = re."referralCodeId"
       WHERE re.id = $1 AND re."agencyId" = $2 AND re.deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Referral earning not found');
    return row;
  }

  async getStats(agencyId: string) {
    const [codeStats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total_codes,
         COUNT(*) FILTER (WHERE status = 'active')::int AS active_codes
       FROM kiki.referral_codes WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );

    const [earningStats] = await this.ds.query(
      `SELECT
         COALESCE(SUM(amount) FILTER (WHERE status IS NULL OR status = 'pending'), 0)::numeric AS pending_earnings,
         COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::numeric AS paid_earnings,
         COALESCE(SUM(amount), 0)::numeric AS total_earnings
       FROM kiki.referral_earnings WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );

    return { ...codeStats, ...earningStats };
  }
}
