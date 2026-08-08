import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── RraPropertyCheck ──────────────────────────────────────────
@Entity({ name: 'rra_property_checks' })
@Index(['propertyId', 'agencyId'])
@Index(['overallStatus'])
export class RraPropertyCheck {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column({ length: 2, default: 'GB' }) regionCode: string;
  @Column({ type: 'timestamptz', nullable: true }) checkedAt: Date;
  @Column({
    type: 'enum',
    enum: ['compliant', 'non_compliant', 'partially_compliant', 'pending_review'],
    default: 'pending_review',
  })
  overallStatus: string;

  @Column({ type: 'jsonb', default: '{}' }) checks: Record<string, any>;

  @Column({ default: false }) decentHomesStandard: boolean;
  @Column({ default: false }) awaabsLaw: boolean;
  @Column({ default: false }) smokeAlarms: boolean;
  @Column({ default: false }) coAlarms: boolean;
  @Column({ length: 2, default: 'E' }) epcMinRating: string;
  @Column({ default: false }) gasSafetyValid: boolean;
  @Column({ default: false }) eicrValid: boolean;
  @Column({ default: false }) electricalSafetyValid: boolean;
  @Column({ default: false }) propertyOmbudsman: boolean;
  @Column({ default: false }) depositProtected: boolean;
  @Column({ default: false }) howToRentGuideProvided: boolean;
  @Column({ default: false }) rightToRentChecked: boolean;
  @Column({ type: 'boolean', nullable: true }) hmoLicenceValid: boolean | null;
  @Column({ type: 'timestamptz', nullable: true }) nextReviewDate: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── RraEvictionNotice ─────────────────────────────────────────
@Entity({ name: 'rra_eviction_notices' })
@Index(['propertyId'])
@Index(['tenancyId'])
@Index(['status'])
export class RraEvictionNotice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() tenancyId: string;
  @Column({
    type: 'enum',
    enum: ['section_8', 'section_8_ground', 'section_13_rent_increase', 'tenant_notice'],
  })
  noticeType: string;
  @Column({ type: 'varchar', nullable: true }) groundNumber: string | null;
  @Column({ nullable: true }) servedBy: string;
  @Column({ type: 'timestamptz', nullable: true }) servedAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) validUntil: Date;
  @Column({ type: 'int', nullable: true }) noticePeriodDays: number;
  @Column({ nullable: true }) tenantId: string;
  @Column({ nullable: true }) landlordId: string;
  @Column({
    type: 'enum',
    enum: ['draft', 'served', 'valid', 'invalid', 'challenged', 'expired', 'court_submitted', 'court_order'],
    default: 'draft',
  })
  status: string;
  @Column({ type: 'text', nullable: true }) challengeGrounds: string | null;
  @Column({ type: 'text', nullable: true }) courtOutcome: string | null;
  @Column({ type: 'varchar', nullable: true }) solicitorRef: string | null;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── RraTenantRight ────────────────────────────────────────────
@Entity({ name: 'rra_tenant_rights' })
@Index(['tenantId'])
@Index(['tenancyId'])
export class RraTenantRight {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenantId: string;
  @Column() tenancyId: string;
  @Column() propertyId: string;
  @Column({ default: true }) rightToDepositProtection: boolean;
  @Column({ default: true }) rightToPetRequest: boolean;
  @Column({ default: true }) rightToChallengeEviction: boolean;
  @Column({ default: true }) rightToNoticeBoard: boolean;
  @Column({ default: true }) rightToPortableDeposit: boolean;
  @Column({ default: false }) depositTransferred: boolean;
  @Column({ type: 'int', nullable: true }) portabilityScore: number | null;
  @Column({ default: false }) ombudsmanEnrolled: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── RraComplianceAudit ────────────────────────────────────────
@Entity({ name: 'rra_compliance_audits' })
@Index(['propertyId'])
@Index(['action'])
export class RraComplianceAudit {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() action: string;
  @Column({ nullable: true }) checkType: string;
  @Column({ nullable: true }) previousStatus: string;
  @Column({ nullable: true }) newStatus: string;
  @Column({ nullable: true }) performedBy: string;
  @Column({ type: 'timestamptz', default: () => 'NOW()' }) performedAt: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
  @Column({ type: 'jsonb', default: '{}' }) evidence: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}
