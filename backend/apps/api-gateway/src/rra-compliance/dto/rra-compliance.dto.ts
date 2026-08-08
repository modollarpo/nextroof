import {
  IsString, IsOptional, IsEnum, IsBoolean, IsNumber,
  IsArray, ValidateNested, IsDateString, Min, Max,
} from 'class-validator';
import { Type } from 'class-transformer';

// ── Section 8 Notice DTOs ─────────────────────────────────────

export class ServeSection8NoticeDto {
  @IsString() propertyId: string;
  @IsString() tenancyId: string;
  @IsString() tenantId: string;
  @IsString() landlordId: string;
  @IsEnum(['section_8', 'section_8_ground', 'section_13_rent_increase', 'tenant_notice'])
  noticeType: string;
  @IsOptional() @IsString() groundNumber?: string;
  @IsOptional() @IsDateString() servedAt?: string;
  @IsOptional() @IsString() solicitorRef?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsNumber() noticePeriodDays?: number;
  @IsOptional() metadata?: Record<string, any>;
}

export class ChallengeNoticeDto {
  @IsString() grounds: string;
  @IsOptional() @IsString() solicitorRef?: string;
  @IsOptional() @IsArray()
  @IsString({ each: true })
  evidenceUrls?: string[];
  @IsOptional() @IsString() additionalNotes?: string;
}

// ── Portability DTOs ──────────────────────────────────────────

export class CheckPortabilityDto {
  @IsString() tenantId: string;
  @IsOptional() @IsString() currentTenancyId?: string;
  @IsOptional() @IsString() targetPropertyId?: string;
}

// ── Ombudsman Enrollment DTO ──────────────────────────────────

export class EnrollOmbudsmanDto {
  @IsOptional() @IsString() schemeName?: string;
  @IsOptional() @IsString() schemeReference?: string;
  @IsOptional() @IsDateString() enrolledAt?: string;
  @IsOptional() metadata?: Record<string, any>;
}

// ── Tenant Notice Document DTO ────────────────────────────────

export class GenerateTenantNoticeDto {
  @IsString() tenantId: string;
  @IsEnum(['section_8', 'section_8_ground', 'section_13_rent_increase', 'tenant_notice'])
  noticeType: string;
  @IsOptional() @IsString() additionalContext?: string;
}

// ── Compliance Report DTOs ────────────────────────────────────

export class PropertyCheckResultDto {
  propertyId: string;
  overallStatus: string;
  checks: Record<string, any>;
  decentHomesStandard: boolean;
  awaabsLaw: boolean;
  smokeAlarms: boolean;
  coAlarms: boolean;
  epcMinRating: string;
  gasSafetyValid: boolean;
  eicrValid: boolean;
  electricalSafetyValid: boolean;
  propertyOmbudsman: boolean;
  depositProtected: boolean;
  howToRentGuideProvided: boolean;
  rightToRentChecked: boolean;
  hmoLicenceValid: boolean | null;
  nextReviewDate: Date | null;
  checkedAt: Date;
}

export class ComplianceReportDto {
  propertyId: string;
  reportGeneratedAt: Date;
  overallStatus: string;
  summary: string;
  findings: Array<{
    category: string;
    status: 'pass' | 'fail' | 'warning';
    detail: string;
    recommendation?: string;
  }>;
  riskScore: number;
  nextActions: string[];
  legalReferences: string[];
}

export class AgencyDashboardDto {
  agencyId: string;
  totalProperties: number;
  compliant: number;
  nonCompliant: number;
  partiallyCompliant: number;
  pendingReview: number;
  upcomingReviews: Array<{
    propertyId: string;
    nextReviewDate: Date;
    overallStatus: string;
  }>;
  evictionNotices: number;
  ombudsmanEnrolled: number;
}

export class EvictionTimelineDto {
  noticeId: string;
  noticeType: string;
  groundNumber: string | null;
  servedAt: Date | null;
  validUntil: Date | null;
  noticePeriodDays: number | null;
  status: string;
  challengeGrounds: string | null;
  courtOutcome: string | null;
  daysRemaining: number | null;
  milestones: Array<{
    label: string;
    date: Date;
    status: 'completed' | 'upcoming' | 'overdue';
  }>;
}
