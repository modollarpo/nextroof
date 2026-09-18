import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { RightToRentCheck } from '../common/entities/entities';
import { AiIdentityService } from '../verification/ai-identity.service';

@Injectable()
export class RightToRentService {
  private readonly logger = new Logger(RightToRentService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRepository(RightToRentCheck) private rtrRepo: Repository<RightToRentCheck>,
    private readonly aiIdentity: AiIdentityService,
    private readonly config: ConfigService,
  ) {}

  async create(
    agencyId: string,
    userId: string,
    dto: {
      tenantId: string;
      documentUrl?: string;
      documentType?: string;
      shareCode?: string;
      selfieUrl?: string;
    },
  ) {
    if (!dto.documentUrl && !dto.shareCode) {
      throw new BadRequestException('Either document URL or share code is required');
    }

    // Try to find tenant name from our DB (best effort)
    let tenantName = dto.tenantId;
    try {
      const [tenant] = await this.ds.query(
        `SELECT name FROM crm.contacts WHERE id = $1 LIMIT 1`,
        [dto.tenantId],
      );
      if (tenant?.name) tenantName = tenant.name;
    } catch { /* non-fatal */ }

    const check = this.rtrRepo.create({
      agencyId,
      tenantId: dto.tenantId,
      tenantName,
      documentUrl: dto.documentUrl,
      documentType: dto.documentType,
      shareCode: dto.shareCode,
      checkType: dto.documentUrl ? 'document' : 'share_code',
      status: 'pending',
    });

    const saved = await this.rtrRepo.save(check);

    // Fire-and-forget — selfieUrl intentionally NOT persisted (GDPR)
    this.processCheck(saved, userId, dto.selfieUrl).catch(e =>
      this.logger.error(`R2R check ${saved.id} processing failed: ${e.message}`),
    );
    return saved;
  }

  private async processCheck(
    check: RightToRentCheck,
    userId: string,
    selfieUrl?: string,
  ) {
    try {
      let result: {
        verified: boolean;
        name?: string;
        confidence?: number;
        expiryDate?: string;
        notes?: string;
        faceMatch?: boolean;
        documentAnalysis?: Record<string, unknown>;
      };

      if (check.documentUrl && check.documentType) {
        // Delegate entirely to shared AiIdentityService (Azure Doc Intelligence + Face v1.2)
        result = await this.aiIdentity.verifyIdentity(
          check.documentUrl,
          check.documentType,
          selfieUrl,
          'tenant', // tenant threshold = 0.85
        );
      } else if (check.shareCode) {
        result = await this.verifyShareCode(check.shareCode);
      } else {
        throw new Error('No document URL or share code on check record');
      }

      check.status = result.verified ? 'pass' : 'fail';
      check.result = result.verified ? 'Passed' : 'Failed';
      check.expiryDate = result.expiryDate ? new Date(result.expiryDate) : null;
      check.checkedAt = new Date();
      check.checkedById = userId;
      check.notes = result.notes ?? null;
      // Store only metadata (no raw biometrics) — GDPR safe
      check.documentAnalysis = result.documentAnalysis ?? null;

      if (result.name?.trim() && result.name !== check.tenantName) {
        check.tenantName = result.name;
      }

      await this.rtrRepo.save(check);
    } catch (e) {
      this.logger.error(`R2R check ${check.id} processing error: ${e.message}`);
      check.status = 'error';
      check.notes = e.message;
      await this.rtrRepo.save(check);
    }
  }

  private async verifyShareCode(shareCode: string) {
    const code = shareCode.trim().toUpperCase();
    const validFormat = /^[A-Z0-9]{9,12}$/.test(code);
    if (!validFormat) {
      return {
        verified: false,
        notes: 'Invalid share code format (must be 9–12 alphanumeric characters)',
      };
    }

    // Fail closed: a share code may only be marked verified after a live UKVI
    // / Home Office check. Without configured credentials the tenant stays
    // unverified — no format-only pass.
    const ukviUrl = this.config.get('UKVI_API_URL', '');
    const ukviKey = this.config.get('UKVI_API_KEY', '');
    if (!ukviUrl || !ukviKey || /^(your-|changeme|change_me|placeholder|xxx)/i.test(ukviKey)) {
      return {
        verified: false,
        notes: 'Live UKVI share-code check unavailable — set UKVI_API_URL and UKVI_API_KEY. Tenant remains unverified until a live check completes.',
      };
    }

    // Live UKVI check (create → poll)
    const base = ukviUrl.replace(/\/$/, '');
    const create = await fetch(`${base}/checks`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ukviKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareCode: code }),
    });
    if (!create.ok) {
      return { verified: false, notes: `UKVI share-code check failed: ${create.status}` };
    }
    const created: any = await create.json();
    const checkId: string = created?.checkId ?? created?.id ?? '';
    if (!checkId) return { verified: false, notes: 'UKVI returned no check ID — tenant remains unverified' };

    const poll = await fetch(`${base}/checks/${encodeURIComponent(checkId)}/poll`, {
      headers: { Authorization: `Bearer ${ukviKey}` },
    });
    const detail: any = await poll.json();
    const shareCodeValid = detail?.valid ?? detail?.matches ?? false;

    if (shareCodeValid) {
      return {
        verified: true,
        name: 'Share Code Verified',
        expiryDate: detail?.expiryDate
          ? new Date(detail.expiryDate).toISOString()
          : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        notes: 'Share code verified against the live UKVI service.',
      };
    }
    return { verified: false, notes: 'UKVI share code could not be verified against the live service.' };
  }

  async list(_agencyId: string, q: { page?: number; limit?: number; status?: string }) {
    const { page = 1, limit = 20, status } = q;
    const qb = this.rtrRepo.createQueryBuilder('check');
    if (status) qb.andWhere('check.status = :status', { status });
    const [results, total] = await qb
      .orderBy('check.createdAt', 'DESC')
      .skip((+page - 1) * +limit)
      .take(+limit)
      .getManyAndCount();
    return { results, total, page: +page, limit: +limit };
  }

  async getOne(id: string, _agencyId: string) {
    const row = await this.rtrRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Right to Rent check not found');
    return row;
  }

  async delete(id: string, _agencyId: string) {
    const row = await this.rtrRepo.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Right to Rent check not found');
    await this.rtrRepo.remove(row);
  }

  async getStats(_agencyId: string) {
    const checks = await this.rtrRepo.find({ select: ['status'] });
    return {
      total: checks.length,
      passed: checks.filter(c => c.status === 'pass').length,
      failed: checks.filter(c => c.status === 'fail').length,
      pending: checks.filter(c => c.status === 'pending').length,
      errors: checks.filter(c => c.status === 'error').length,
    };
  }
}
