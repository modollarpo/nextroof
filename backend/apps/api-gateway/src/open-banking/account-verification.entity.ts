import {
  Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn,
} from 'typeorm';

/**
 * Result of confirming that a connected bank account belongs to the person
 * who onboarded it (Plaid Auth + Identity). For landlords this is the
 * verified receiving account used for Payment Initiation recipients; for
 * tenants it is the account used for income verification / rent payments.
 */
@Entity({ name: 'account_verifications' })
@Index(['userId', 'verifiedAt'])
export class AccountVerification {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() provider: string;
  @Column() accountHolderName: string;
  @Column({ nullable: true }) sortCode: string;
  @Column({ nullable: true }) accountNumber: string;
  @Column({ nullable: true }) iban: string;
  @Column({ nullable: true }) mask: string;
  @Column({ type: 'jsonb', default: '[]' }) emails: string[];
  @Column({ nullable: true }) institutionName: string;
  @Column({ default: true }) verified: boolean;
  @Column({ type: 'jsonb', default: '{}' }) raw: any;
  @CreateDateColumn() verifiedAt: Date;
}