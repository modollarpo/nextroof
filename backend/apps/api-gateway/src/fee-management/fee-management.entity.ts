import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'payments', name: 'fee_structures' })
@Index(['agencyId', 'isActive'])
export class FeeStructure {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column({ nullable: true }) description: string;
  @Column() feeType: string;
  @Column() calculationType: string;
  @Column('decimal', { precision: 10, scale: 4 }) baseRate: number;
  @Column({ type: 'jsonb', nullable: true }) tiers: any;
  @Column({ length: 3 }) currency: string;
  @Column({ default: true }) vatApplicable: boolean;
  @Column('decimal', { precision: 10, scale: 4, default: 0 }) vatRate: number;
  @Column() frequency: string;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'fee_agreements' })
@Index(['agencyId', 'clientId'])
export class FeeAgreement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() clientId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() feeStructureId: string;
  @Column('decimal', { precision: 10, scale: 4 }) agreedRate: number;
  @Column('decimal', { precision: 18, scale: 6 }) agreedAmount: number;
  @Column({ length: 3 }) currency: string;
  @Column('decimal', { precision: 10, scale: 4, default: 0 }) discountPercent: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) discountAmount: number;
  @Column({ type: 'timestamp' }) startDate: Date;
  @Column({ nullable: true }) endDate: Date;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'fee_invoices' })
@Index(['agencyId', 'clientId'])
export class FeeInvoice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() clientId: string;
  @Column() feeAgreementId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) invoiceId: string;
  @Column({ type: 'timestamp' }) periodStart: Date;
  @Column({ type: 'timestamp' }) periodEnd: Date;
  @Column({ nullable: true }) description: string;
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column('decimal', { precision: 18, scale: 6 }) vatAmount: number;
  @Column('decimal', { precision: 18, scale: 6 }) total: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'draft' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'fee_discounts' })
@Index(['agencyId', 'code'], { unique: true })
export class FeeDiscount {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column() discountType: string;
  @Column('decimal', { precision: 10, scale: 4 }) value: number;
  @Column({ type: 'timestamp' }) validFrom: Date;
  @Column({ type: 'timestamp' }) validUntil: Date;
  @Column({ nullable: true }) maxUses: number;
  @Column({ default: 0 }) usedCount: number;
  @Column({ type: 'jsonb', nullable: true }) applicableFeeTypes: string[];
  @Column({ default: true }) isActive: boolean;
  @Column({ unique: true, nullable: true }) code: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
