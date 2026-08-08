import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── ConversionBatch ──────────────────────────────────────────
@Entity({ schema: 'tenancy', name: 'conversion_batches' })
@Index(['agencyId', 'status'])
@Index(['agencyId', 'conversionType'])
export class ConversionBatch {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column({ type: 'int', default: 0 }) totalTenancies: number;
  @Column({ type: 'int', default: 0 }) convertedCount: number;
  @Column({ type: 'int', default: 0 }) failedCount: number;
  @Column({ type: 'int', default: 0 }) pendingCount: number;
  @Column({
    type: 'enum',
    enum: ['ast_to_periodic', 'periodic_to_fixed', 'custom'],
  })
  conversionType: string;
  @Column({
    type: 'enum',
    enum: ['draft', 'processing', 'completed', 'failed'],
    default: 'draft',
  })
  status: string;
  @Column({ type: 'timestamptz', nullable: true }) scheduledDate: Date;
  @Column({ type: 'timestamptz', nullable: true }) completedDate: Date;
  @Column({ nullable: true }) createdBy: string;
  @Column({ type: 'text', nullable: true }) notes: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── ConversionRecord ─────────────────────────────────────────
@Entity({ schema: 'tenancy', name: 'conversion_records' })
@Index(['batchId', 'status'])
@Index(['tenancyId'])
@Index(['propertyId'])
export class ConversionRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() batchId: string;
  @Column() tenancyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) landlordId: string;
  @Column({ type: 'jsonb', default: '[]' }) tenantIds: string[];
  @Column({ nullable: true }) previousType: string;
  @Column({ nullable: true }) newType: string;
  @Column({ type: 'jsonb', default: '{}' }) previousTerms: Record<string, any>;
  @Column({ type: 'jsonb', default: '{}' }) newTerms: Record<string, any>;
  @Column({
    type: 'enum',
    enum: ['pending', 'processing', 'completed', 'failed', 'skipped'],
    default: 'pending',
  })
  status: string;
  @Column({ type: 'timestamptz', nullable: true }) convertedAt: Date;
  @Column({ type: 'text', nullable: true }) error: string;
  @Column({ type: 'timestamptz', nullable: true }) noticeGivenAt: Date;
  @Column({ type: 'int', nullable: true }) noticePeriodDays: number;
  @Column({ default: false }) rraCompliant: boolean;
  @Column({ type: 'jsonb', default: '{}' }) complianceChecks: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}

// ── ConversionTemplate ───────────────────────────────────────
@Entity({ schema: 'tenancy', name: 'conversion_templates' })
@Index(['agencyId', 'conversionType'])
export class ConversionTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column() conversionType: string;
  @Column({ type: 'text' }) templateContent: string;
  @Column({ type: 'jsonb', default: '[]' }) variables: string[];
  @Column({ default: false }) isDefault: boolean;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
