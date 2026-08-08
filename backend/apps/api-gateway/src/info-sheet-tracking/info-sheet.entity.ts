import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── InfoSheetType ────────────────────────────────────────────
@Entity({ schema: 'compliance', name: 'info_sheet_types' })
@Index(['regionCode', 'category'])
@Index(['mandatory'])
export class InfoSheetType {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ length: 2, default: 'GB' }) regionCode: string;
  @Column({
    type: 'enum',
    enum: ['tenancy_start', 'rent_increase', 'annual', 'end_of_tenancy', 'complaint', 'safety'],
  })
  category: string;
  @Column({ default: true }) mandatory: boolean;
  @Column({ type: 'text', nullable: true }) legalReference: string;
  @Column({
    type: 'enum',
    enum: ['once_at_start', 'annual', 'on_change', 'on_request'],
    default: 'once_at_start',
  })
  frequency: string;
  @Column({
    type: 'enum',
    enum: ['email', 'post', 'hand_delivered', 'portal'],
    default: 'email',
  })
  deliveryMethod: string;
  @Column({ type: 'int', default: 24 }) retentionMonths: number;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
}

// ── InfoSheetRecord ──────────────────────────────────────────
@Entity({ schema: 'compliance', name: 'info_sheet_records' })
@Index(['tenancyId', 'infoSheetTypeId'])
@Index(['propertyId'])
@Index(['agencyId', 'status'])
@Index(['tenantId'])
export class InfoSheetRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column() infoSheetTypeId: string;
  @Column({ nullable: true }) tenantId: string;
  @Column({ type: 'timestamptz', nullable: true }) deliveredAt: Date;
  @Column({ nullable: true }) deliveryMethod: string;
  @Column({ type: 'jsonb', default: '{}' }) deliveryProof: Record<string, any>;
  @Column({ type: 'timestamptz', nullable: true }) acknowledgedAt: Date;
  @Column({ nullable: true }) acknowledgedBy: string;
  @Column({ type: 'text', nullable: true }) documentUrl: string;
  @Column({ type: 'int', default: 1 }) version: number;
  @Column({ nullable: true }) sentBy: string;
  @Column({ type: 'text', nullable: true }) notes: string;
  @Column({
    type: 'enum',
    enum: ['pending', 'sent', 'acknowledged', 'overdue', 'failed'],
    default: 'pending',
  })
  status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── InfoSheetTemplate ────────────────────────────────────────
@Entity({ schema: 'compliance', name: 'info_sheet_templates' })
@Index(['agencyId', 'infoSheetTypeId'])
export class InfoSheetTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() infoSheetTypeId: string;
  @Column() name: string;
  @Column({ type: 'text' }) contentHtml: string;
  @Column({ type: 'text', nullable: true }) contentText: string;
  @Column({ type: 'jsonb', default: '[]' }) variables: string[];
  @Column({ type: 'int', default: 1 }) version: number;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── InfoSheetAudit ───────────────────────────────────────────
@Entity({ schema: 'compliance', name: 'info_sheet_audits' })
@Index(['tenancyId'])
@Index(['propertyId'])
@Index(['agencyId'])
export class InfoSheetAudit {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column({ type: 'int', default: 0 }) totalRequired: number;
  @Column({ type: 'int', default: 0 }) totalDelivered: number;
  @Column({ type: 'int', default: 0 }) totalPending: number;
  @Column({ type: 'int', default: 0 }) totalOverdue: number;
  @Column({ type: 'timestamptz', nullable: true }) lastAuditAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) nextAuditAt: Date;
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 }) complianceScore: number;
  @Column({ type: 'jsonb', default: '[]' }) issues: string[];
  @CreateDateColumn() createdAt: Date;
}
