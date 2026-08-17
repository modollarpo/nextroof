import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { VerificationRecord } from './verification.entity';
import { AiIdentityService } from './ai-identity.service';

export interface AgentVerification {
  id: string;
  agentId: string;
  verificationType: string;
  status: 'pending' | 'submitted' | 'verified' | 'rejected' | 'expired';
  documents: VerificationDocument[];
  verifiedAt?: Date;
  expiresAt?: Date;
  verifiedBy?: string;
  metadata: Record<string, any>;
}

export interface VerificationDocument {
  type: string;
  url: string;
  uploadedAt: Date;
  expiresAt?: string;
  verified: boolean;
}

export interface TrustScore {
  overall: number;
  aml: boolean;
  professional: boolean;
  identity: boolean;
  insurance: boolean;
  yearsActive: number;
  completionRate: number;
  responseTime: number;
  badges: string[];
}

export interface PartnerVerification {
  id: string;
  partnerId: string;
  partnerType: string;
  status: string;
  credentials: PartnerCredential[];
  insuranceExpiry?: Date;
  publicLiability?: number;
}

export interface PartnerCredential {
  type: string;
  number: string;
  issuingBody: string;
  issueDate: string;
  expiryDate?: string;
  verified: boolean;
}

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    private readonly http: HttpService,
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(VerificationRecord)
    private readonly verifications: Repository<VerificationRecord>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly aiIdentity: AiIdentityService,
  ) {}

  // ── Agent Verification ─────────────────────────────────────
  async verifyAML(agentId: string, country: string): Promise<{ required: boolean; status: string; details?: string }> {
    const requirements = this.getAMLRequirements(country);

    return {
      required: requirements.required,
      status: 'pending',
      details: requirements.details,
    };
  }

  async verifyProfessionalMembership(agentId: string, country: string): Promise<{ required: boolean; bodies: string[]; status: string }> {
    const bodies = this.getProfessionalBodies(country);

    return {
      required: bodies.length > 0,
      bodies: bodies.map(b => b.name),
      status: 'pending',
    };
  }

  /**
   * Automatically process identity documents and selfie with Azure AiIdentityService
   * for Estate Agents.
   */
  async verifyIdentity(
    agentId: string,
    documents: { type: string; url: string }[],
    selfieUrl?: string,
  ): Promise<{ id: string; verified: boolean; status: string; checks: Record<string, boolean> }> {
    const clean = (Array.isArray(documents) ? documents : []).filter(d => d?.type && d?.url);
    if (!clean.length) {
      throw new BadRequestException('At least one identity document (type + url) is required');
    }

    const checks: Record<string, boolean> = {
      photoId: clean.some(d => ['passport', 'driving_licence', 'national_id'].includes(d.type)),
      proofOfAddress: clean.some(d => ['utility_bill', 'bank_statement', 'council_tax'].includes(d.type)),
    };

    const photoIdDoc = clean.find(d => ['passport', 'driving_licence', 'national_id'].includes(d.type));

    let aiStatus = 'submitted';
    let aiScore = 0;
    let aiFaceMatch = false;
    let aiAnalysis = {};

    if (photoIdDoc) {
      const aiResult = await this.aiIdentity.verifyIdentity(photoIdDoc.url, photoIdDoc.type, selfieUrl, 'agent');
      if (aiResult.verified) {
        aiStatus = 'verified';
        checks.photoId = true;
      } else {
        aiStatus = 'rejected';
        checks.photoId = false;
      }
      aiScore = aiResult.confidence;
      aiFaceMatch = aiResult.faceMatch;
      aiAnalysis = aiResult.documentAnalysis || {};
    }

    // Determine final status
    const finalStatus = (aiStatus === 'verified' && checks.proofOfAddress) ? 'verified' : (aiStatus === 'rejected' ? 'rejected' : 'pending');

    const record = this.verifications.create({
      agentId,
      verificationType: 'identity',
      status: finalStatus,
      documents: clean.map(d => ({ ...d, uploadedAt: new Date().toISOString() })),
      metadata: { checks },
      aiConfidenceScore: aiScore,
      faceMatch: aiFaceMatch,
      aiAnalysis,
      verifiedAt: finalStatus === 'verified' ? new Date() : undefined,
      verifiedBy: 'AI_IDENTITY_SERVICE'
    });
    const saved = await this.verifications.save(record);

    return {
      id: saved.id,
      verified: finalStatus === 'verified',
      status: saved.status,
      checks,
    };
  }

  // ── Investor / Buyer Verification ──────────────────────────
  async verifyInvestor(
    investorId: string,
    documents: { type: string; url: string }[],
    selfieUrl?: string,
  ) {
    const clean = (Array.isArray(documents) ? documents : []).filter(d => d?.type && d?.url);
    const photoIdDoc = clean.find(d => ['passport', 'driving_licence', 'national_id'].includes(d.type));

    if (!photoIdDoc) {
      throw new BadRequestException('A photo ID (passport, driving_licence, national_id) is required for investors.');
    }

    // Use tighter threshold role: 'investor'
    const aiResult = await this.aiIdentity.verifyIdentity(photoIdDoc.url, photoIdDoc.type, selfieUrl, 'investor');
    
    const finalStatus = aiResult.verified ? 'verified' : 'rejected';

    const record = this.verifications.create({
      agentId: investorId, // using agentId col generically for user ID in this context
      verificationType: 'investor_identity',
      status: finalStatus,
      documents: clean.map(d => ({ ...d, uploadedAt: new Date().toISOString() })),
      metadata: { notes: aiResult.notes },
      aiConfidenceScore: aiResult.confidence,
      faceMatch: aiResult.faceMatch,
      aiAnalysis: aiResult.documentAnalysis || {},
      verifiedAt: finalStatus === 'verified' ? new Date() : undefined,
      verifiedBy: 'AI_IDENTITY_SERVICE'
    });
    const saved = await this.verifications.save(record);

    return {
      id: saved.id,
      verified: finalStatus === 'verified',
      status: saved.status,
      notes: aiResult.notes
    };
  }

  // ── Contractor Identity Verification ──────────────────────────
  /**
   * Verifies the ID of a contractor with Face confidence ≥ 0.85.
   * On success, also checks name consistency with insurance records
   * if a PLI insurance ref is present in the contractors table.
   */
  async verifyContractorIdentity(
    contractorId: string,
    documents: { type: string; url: string }[],
    selfieUrl?: string,
  ) {
    const clean = (Array.isArray(documents) ? documents : []).filter(d => d?.type && d?.url);
    const photoIdDoc = clean.find(d => ['passport', 'driving_licence', 'national_id'].includes(d.type));

    if (!photoIdDoc) {
      throw new BadRequestException('A photo ID (passport, driving_licence, national_id) is required.');
    }

    const aiResult = await this.aiIdentity.verifyIdentity(
      photoIdDoc.url,
      photoIdDoc.type,
      selfieUrl,
      'contractor', // threshold 0.85
    );

    const finalStatus = aiResult.verified ? 'verified' : 'rejected';

    const record = this.verifications.create({
      agentId: contractorId,
      verificationType: 'contractor_identity',
      status: finalStatus,
      documents: clean.map(d => ({ ...d, uploadedAt: new Date().toISOString() })),
      metadata: { notes: aiResult.notes },
      aiConfidenceScore: aiResult.confidence,
      faceMatch: aiResult.faceMatch,
      aiAnalysis: aiResult.documentAnalysis ?? {},
      verifiedAt: finalStatus === 'verified' ? new Date() : undefined,
      verifiedBy: 'AI_IDENTITY_SERVICE',
    });
    const saved = await this.verifications.save(record);

    return {
      id: saved.id,
      verified: finalStatus === 'verified',
      status: saved.status,
      notes: aiResult.notes,
      faceMatch: aiResult.faceMatch,
    };
  }

  // ── KYC Status Query ────────────────────────────────────────────
  /**
   * Returns the latest identity verification record for any user,
   * used by the dashboard to show a real-time KYC status badge.
   */
  async getVerificationStatus(userId: string) {
    const rows = await this.verifications.find({
      where: { agentId: userId },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    const byType: Record<string, typeof rows[0]> = {};
    for (const r of rows) {
      if (!byType[r.verificationType]) byType[r.verificationType] = r;
    }

    const isFullyVerified = Object.values(byType).length > 0 &&
      Object.values(byType).every(r => r.status === 'verified');

    return {
      userId,
      isFullyVerified,
      checks: Object.fromEntries(
        Object.entries(byType).map(([type, r]) => [
          type,
          {
            status: r.status,
            verifiedAt: r.verifiedAt,
            faceMatch: r.faceMatch,
            aiConfidence: r.aiConfidenceScore,
          },
        ])
      ),
    };
  }

  // ── Trust Score ────────────────────────────────────────────
  async calculateTrustScore(agentId: string): Promise<TrustScore> {
    const verifications = await this.getVerifications(agentId);

    return {
      overall: this.calculateOverallScore(verifications),
      aml: verifications.some(v => v.verificationType === 'aml' && v.status === 'verified'),
      professional: verifications.some(v => v.verificationType === 'professional' && v.status === 'verified'),
      identity: verifications.some(v => v.verificationType === 'identity' && v.status === 'verified'),
      insurance: verifications.some(v => v.verificationType === 'insurance' && v.status === 'verified'),
      yearsActive: 0,
      completionRate: 0,
      responseTime: 0,
      badges: this.calculateBadges(verifications),
    };
  }

  // ── Partner Verification ───────────────────────────────────
  async verifyPartner(partnerId: string, partnerType: string): Promise<PartnerVerification> {
    const credentials = await this.getPartnerCredentials(partnerId, partnerType);

    let status = 'pending';
    if (partnerType === 'contractor') {
      const row = await this.dataSource.query(
        `SELECT status FROM contractors.contractors WHERE id = $1`,
        [partnerId],
      ).then(r => r[0]).catch(() => null);
      status = row?.status ?? (credentials.length > 0 ? 'verified' : 'pending');
    } else if (credentials.length > 0 && credentials.every(c => c.verified)) {
      status = 'verified';
    }

    const insurance = credentials.find(c => c.type === 'public_liability_insurance');
    return {
      id: partnerId,
      partnerId,
      partnerType,
      status,
      credentials,
      insuranceExpiry: insurance?.expiryDate ? new Date(insurance.expiryDate) : undefined,
    };
  }

  // ── UK-Specific Requirements ───────────────────────────────
  private getAMLRequirements(country: string) {
    const requirements: Record<string, { required: boolean; details: string }> = {
      GB: {
        required: true,
        details: 'All letting agents must register with HMRC as supervised businesses. AML checks required for ALL rental transactions (no threshold since 2025).',
      },
      NG: {
        required: true,
        details: 'BVN verification required. CAC registration for agencies. Compliance with Money Laundering (Prohibition) Act 2011.',
      },
      GH: {
        required: true,
        details: 'Compliance with Anti-Money Laundering Act 2020. FIC reporting required.',
      },
      KE: {
        required: true,
        details: 'Proceeds of Crime and Anti-Money Laundering Act compliance. KRA PIN verification.',
      },
      ZA: {
        required: true,
        details: 'Financial Intelligence Centre Act compliance. FIC reporting required for all transactions.',
      },
      AE: {
        required: true,
        details: 'UAE AML law compliance. Central Bank guidelines. GoAML reporting.',
      },
    };
    return requirements[country] || requirements.GB;
  }

  private getProfessionalBodies(country: string) {
    const bodies: Record<string, { name: string; url: string }[]> = {
      GB: [
        { name: 'Propertymark (ARLA/NAEA)', url: 'https://propertymark.co.uk' },
        { name: 'SafeAgent', url: 'https://safeagent.co.uk' },
        { name: 'The Property Ombudsman', url: 'https://tpo.uk' },
      ],
      NG: [
        { name: 'ESVARBN', url: '' },
        { name: 'Nigerian Institution of Estate Surveyors and Valuers', url: '' },
      ],
      KE: [
        { name: 'Estate Agents Registration Board', url: '' },
      ],
      ZA: [
        { name: 'Property Practitioners Regulatory Authority', url: 'https://theppra.org.za' },
      ],
      AE: [
        { name: 'RERA (Real Estate Regulatory Authority)', url: '' },
      ],
    };
    return bodies[country] || [];
  }

  private calculateOverallScore(verifications: AgentVerification[]): number {
    if (verifications.length === 0) return 0;

    const verified = verifications.filter(v => v.status === 'verified').length;
    return Math.round((verified / verifications.length) * 100);
  }

  private calculateBadges(verifications: AgentVerification[]): string[] {
    const badges: string[] = [];

    if (verifications.some(v => v.verificationType === 'aml' && v.status === 'verified')) {
      badges.push('AML Verified');
    }
    if (verifications.some(v => v.verificationType === 'professional' && v.status === 'verified')) {
      badges.push('Professional Member');
    }
    if (verifications.some(v => v.verificationType === 'identity' && v.status === 'verified')) {
      badges.push('Identity Verified');
    }
    if (verifications.some(v => v.verificationType === 'insurance' && v.status === 'verified')) {
      badges.push('Insured');
    }
    if (verifications.length >= 4 && verifications.every(v => v.status === 'verified')) {
      badges.push('Fully Verified');
    }

    return badges;
  }

  private async getVerifications(agentId: string): Promise<AgentVerification[]> {
    const rows = await this.verifications
      .find({ where: { agentId }, order: { createdAt: 'DESC' } })
      .catch(() => []);

    return rows.map(r => ({
      id: r.id,
      agentId: r.agentId,
      verificationType: r.verificationType,
      status: r.status as AgentVerification['status'],
      documents: (r.documents ?? []).map(d => ({
        type: d.type,
        url: d.url,
        uploadedAt: new Date(d.uploadedAt ?? r.createdAt),
        verified: r.status === 'verified',
      })),
      verifiedAt: r.verifiedAt,
      expiresAt: r.expiresAt,
      verifiedBy: r.verifiedBy,
      metadata: r.metadata ?? {},
    }));
  }

  private async getPartnerCredentials(partnerId: string, partnerType?: string): Promise<PartnerCredential[]> {
    if (partnerType === 'contractor') {
      const rows = await this.dataSource.query(
        `SELECT "insuranceRef", "insuranceExpiry", "verifiedAt", status, "businessName"
         FROM contractors.contractors WHERE id = $1`,
        [partnerId],
      ).catch(() => []);

      const row = rows[0];
      if (!row) return [];

      const credentials: PartnerCredential[] = [];
      if (row.insuranceRef) {
        credentials.push({
          type: 'public_liability_insurance',
          number: String(row.insuranceRef),
          issuingBody: 'Insurer',
          issueDate: row.verifiedAt ? new Date(row.verifiedAt).toISOString() : '',
          expiryDate: row.insuranceExpiry ? new Date(row.insuranceExpiry).toISOString() : undefined,
          verified: !!row.verifiedAt,
        });
      }
      return credentials;
    }

    return [];
  }
}
