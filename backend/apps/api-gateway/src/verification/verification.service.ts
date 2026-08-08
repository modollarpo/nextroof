import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';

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

  async verifyIdentity(agentId: string, documents: { type: string; url: string }[]): Promise<{ verified: boolean; checks: Record<string, boolean> }> {
    // In production: use identity verification API (Onfido, Jumio, etc.)
    return {
      verified: documents.length > 0,
      checks: {
        photoId: documents.some(d => d.type === 'passport' || d.type === 'driving_licence'),
        proofOfAddress: documents.some(d => d.type === 'utility_bill' || d.type === 'bank_statement'),
      },
    };
  }

  // ── Trust Score ────────────────────────────────────────────
  async calculateTrustScore(agentId: string): Promise<TrustScore> {
    // In production: query database for agent data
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
    const credentials = await this.getPartnerCredentials(partnerId);
    
    return {
      id: partnerId,
      partnerId,
      partnerType,
      status: credentials.length > 0 ? 'verified' : 'pending',
      credentials,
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
    // In production: query database
    return [];
  }

  private async getPartnerCredentials(partnerId: string): Promise<PartnerCredential[]> {
    // In production: query database
    return [];
  }
}
