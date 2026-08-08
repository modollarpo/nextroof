import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'compliance', name: 'ai_compliance_checks' })
@Index(['agencyId', 'propertyId'])
@Index(['checkType'])
export class AiComplianceCheck {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() checkType: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ type: 'jsonb', nullable: true }) result: any;
  @Column('decimal', { precision: 5, scale: 2, nullable: true }) score: number;
  @Column({ type: 'jsonb', nullable: true }) issues: any;
  @Column({ type: 'jsonb', nullable: true }) recommendations: any;
  @Column({ nullable: true }) checkedAt: Date;
  @Column({ nullable: true }) nextCheckAt: Date;
  @Column({ nullable: true }) modelVersion: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'compliance', name: 'ai_compliance_certificates' })
@Index(['agencyId', 'propertyId'])
export class AiComplianceCertificate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() certificateType: string;
  @Column({ type: 'timestamp' }) validFrom: Date;
  @Column({ type: 'timestamp' }) validUntil: Date;
  @Column('decimal', { precision: 5, scale: 2 }) overallScore: number;
  @Column({ default: 0 }) checksPassed: number;
  @Column({ default: 0 }) checksTotal: number;
  @Column({ nullable: true }) documentUrl: string;
  @Column({ default: 'active' }) status: string;
  @Column({ nullable: true }) issuedAt: Date;
  @Column({ nullable: true }) revokedAt: Date;
  @Column({ nullable: true }) revokedReason: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'compliance', name: 'ai_renewal_schedules' })
@Index(['agencyId', 'propertyId'])
export class AiRenewalSchedule {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() documentType: string;
  @Column({ type: 'timestamp' }) currentExpiryDate: Date;
  @Column({ default: 30 }) renewalLeadTimeDays: number;
  @Column({ type: 'timestamp' }) nextRenewalDate: Date;
  @Column({ default: false }) autoRenew: boolean;
  @Column({ default: 'active' }) status: string;
  @Column({ nullable: true }) lastReminderAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
