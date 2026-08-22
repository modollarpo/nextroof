import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'compliance', name: 'mtd_vat_returns' })
@Index(['agencyId', 'periodKey'])
export class MtdVatReturn {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() periodKey: string;
  @Column({ type: 'timestamp' }) periodStart: Date;
  @Column({ type: 'timestamp' }) periodEnd: Date;
  @Column('decimal', { precision: 18, scale: 6 }) totalSales: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalExempt: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalVatDue: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalVatReclaimed: number;
  @Column('decimal', { precision: 18, scale: 6 }) netVatDue: number;
  @Column({ default: 'draft' }) status: string;
  @Column({ nullable: true }) submissionRef: string;
  @Column({ nullable: true }) hmrcRef: string;
  @Column({ nullable: true }) hmrcSubmissionId: string;
  @Column({ nullable: true }) hmrcStatus: string;
  @Column({ type: 'timestamp', nullable: true }) hmrcProcessedAt: Date;
  @Column({ nullable: true }) correlationId: string;
  @Column({ nullable: true }) vrn: string;
  @Column({ type: 'jsonb', nullable: true }) hmrcResponse: any;
  @Column({ type: 'timestamp', nullable: true }) submittedAt: Date;
  @Column({ type: 'timestamp', nullable: true }) acceptedAt: Date;
  @Column({ type: 'timestamp', nullable: true }) dueDate: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'compliance', name: 'mtd_income_tax_estimates' })
@Index(['agencyId', 'userId', 'taxYear'])
export class MtdIncomeTaxEstimate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() userId: string;
  @Column() taxYear: string;
  @Column({ type: 'jsonb', nullable: true }) quarterlyEstimates: any;
  @Column('decimal', { precision: 18, scale: 6 }) totalIncome: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalExpenses: number;
  @Column('decimal', { precision: 18, scale: 6 }) taxableProfit: number;
  @Column('decimal', { precision: 18, scale: 6 }) estimatedTax: number;
  @Column({ default: 'draft' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'compliance', name: 'mtd_submission_logs' })
@Index(['agencyId', 'returnType', 'periodKey'])
export class MtdSubmissionLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() returnType: string;
  @Column() periodKey: string;
  @Column() status: string;
  @Column({ type: 'jsonb', nullable: true }) requestPayload: any;
  @Column({ type: 'jsonb', nullable: true }) responsePayload: any;
  @Column({ nullable: true }) errorMessage: string;
  @Column({ nullable: true }) submittedAt: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'compliance', name: 'digital_records' })
@Index(['agencyId', 'recordType', 'taxYear'])
@Index(['agencyId', 'taxYear', 'quarter'])
export class DigitalRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() userId: string;
  @Column() recordType: string;
  @Column() taxYear: string;
  @Column() quarter: string;
  @Column({ type: 'timestamp' }) transactionDate: Date;
  @Column('decimal', { precision: 18, scale: 2 }) amount: number;
  @Column({ default: 'GBP' }) currency: string;
  @Column() description: string;
  @Column({ nullable: true }) category: string;
  @Column({ nullable: true }) supplier: string;
  @Column({ nullable: true }) reference: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) businessId: string;
  @Column({ type: 'jsonb', nullable: true }) metadata: any;
  @Column({ default: true }) digitalOnly: boolean;
  @Column({ default: false }) excluded: boolean;
  @Column({ nullable: true }) excludedReason: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'compliance', name: 'quarterly_deadlines' })
@Index(['agencyId', 'taxYear'])
@Index(['agencyId', 'status'])
export class QuarterlyDeadline {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() taxYear: string;
  @Column() quarter: string;
  @Column() returnType: string;
  @Column({ type: 'timestamp' }) periodStart: Date;
  @Column({ type: 'timestamp' }) periodEnd: Date;
  @Column({ type: 'timestamp' }) submissionDeadline: Date;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) submissionId: string;
  @Column({ type: 'jsonb', nullable: true }) reminderConfig: any;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
