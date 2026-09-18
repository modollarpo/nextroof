import {
  Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn,
} from 'typeorm';

export type ObUsageProduct =
  | 'income'
  | 'auth_identity'
  | 'payment_initiation'
  | 'identity_verification';

@Entity({ schema: 'billing', name: 'ob_usage_logs' })
@Index(['agencyId', 'createdAt'])
@Index(['product', 'createdAt'])
export class ObUsageLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ nullable: true }) userId: string;
  @Column({ nullable: true }) agencyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() provider: string;
  @Column() product: ObUsageProduct | string;
  @Column({ nullable: true }) reference: string;
  @Column({ default: 'GBP' }) currency: string;
  @Column({ type: 'numeric', precision: 12, scale: 4, nullable: true }) costApplied: number;
  @Column({ type: 'numeric', precision: 12, scale: 4, nullable: true }) priceApplied: number;
  @Column({ type: 'jsonb', default: '{}' }) metadata: any;
  @CreateDateColumn() createdAt: Date;
}