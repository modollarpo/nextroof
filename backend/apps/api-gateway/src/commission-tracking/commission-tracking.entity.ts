import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'payments', name: 'commission_structures' })
@Index(['agencyId', 'isActive'])
export class CommissionStructure {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column() type: string;
  @Column() applicability: string;
  @Column({ type: 'jsonb', nullable: true }) tiers: any;
  @Column('decimal', { precision: 10, scale: 4, nullable: true }) flatRate: number;
  @Column('decimal', { precision: 18, scale: 6, nullable: true }) minAmount: number;
  @Column('decimal', { precision: 18, scale: 6, nullable: true }) maxAmount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'commission_records' })
@Index(['agencyId', 'agentId'])
@Index(['status'])
export class CommissionRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column() structureId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() transactionId: string;
  @Column() type: string;
  @Column('decimal', { precision: 18, scale: 6 }) baseAmount: number;
  @Column('decimal', { precision: 18, scale: 6 }) commissionAmount: number;
  @Column({ length: 3 }) currency: string;
  @Column('decimal', { precision: 10, scale: 4 }) commissionRate: number;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) approvedBy: string;
  @Column({ nullable: true }) approvedAt: Date;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) payoutId: string;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'commission_payouts' })
@Index(['agencyId', 'agentId'])
export class CommissionPayout {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column({ type: 'timestamp' }) periodStart: Date;
  @Column({ type: 'timestamp' }) periodEnd: Date;
  @Column('decimal', { precision: 18, scale: 6 }) totalAmount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 0 }) recordCount: number;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) paymentReference: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'payments', name: 'commission_splits' })
@Index(['agencyId', 'agentId'])
export class CommissionSplit {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column() splitType: string;
  @Column('decimal', { precision: 10, scale: 4 }) splitValue: number;
  @Column({ nullable: true }) leadSource: string;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
