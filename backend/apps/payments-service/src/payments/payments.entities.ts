import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn, OneToMany } from 'typeorm';

@Entity({ schema: 'payments', name: 'wallets' })
@Index(['ownerId', 'ownerType'])
export class Wallet {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() ownerId: string;
  @Column() ownerType: string; // user | agency | platform | contractor | landlord | tenant
  @Column({ nullable: true }) ownerEmail: string;
  @Column({ nullable: true }) agencyId: string;
  @Column({ length: 3 }) currency: string;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) balance: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) pendingIn: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) pendingOut: number;
  @Column({ default: 'active' }) status: string; // active | frozen | closed
  @Column({ nullable: true }) frozenReason: string;
  @Column({ nullable: true }) frozenAt: Date;
  @Column({ nullable: true }) dailyLimit: number;
  @Column({ length: 10, default: 'GB' }) regionCode: string;
  @Column({ nullable: true, unique: true }) ledgerRef: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;

  @OneToMany(() => Transaction, t => t.wallet)
  transactions: Transaction[];
}

@Entity({ schema: 'payments', name: 'transactions' })
@Index(['walletId', 'createdAt'])
@Index(['reference'], { unique: true })
export class Transaction {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) walletId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() type: string; // topup | withdrawal | transfer | rent | escrow_hold | escrow_release | fee
  @Column({ default: 'debit' }) direction: string; // credit | debit
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column({ default: 'pending' }) status: string; // pending | settled | failed | reversed
  @Column({ nullable: true }) psp: string;
  @Column({ nullable: true }) pspRef: string;
  @Column({ unique: true, nullable: true }) reference: string;
  @Column({ nullable: true }) description: string;
  @Column({ type: 'jsonb', default: {} }) metadata: Record<string, any>;
  @Column({ nullable: true }) settledAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;

  @ManyToOne(() => Wallet, w => w.transactions)
  @JoinColumn({ name: 'walletId' })
  wallet: Wallet;
}

@Entity({ schema: 'payments', name: 'ledger_entries' })
@Index(['walletId', 'postedAt'])
export class LedgerEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() walletId: string;
  @Column() transactionId: string;
  @Column() entryType: string; // debit | credit
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column('decimal', { precision: 18, scale: 6 }) balanceAfter: number;
  @Column({ length: 3 }) currency: string;
  @Column({ nullable: true }) description: string;
  @Column() postedAt: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'payments', name: 'escrow_accounts' })
@Index(['tenancyId'])
export class EscrowAccount {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column() type: string;
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'held' }) status: string; // held | released | disputed | refunded
  @Column() smartReleaseTrigger: string;
  @Column() releaseToWalletId: string;
  @Column({ nullable: true }) releasedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'virtual_cards' })
@Index(['walletId'])
export class VirtualCard {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() walletId: string;
  @Column() ownerId: string;
  @Column() type: string; // debit | credit
  @Column({ length: 4 }) lastFour: string;
  @Column() expiryMonth: number;
  @Column() expiryYear: number;
  @Column({ select: false }) encryptedPan: string;
  @Column({ select: false }) encryptedCvv: string;
  @Column({ default: 'active' }) status: string;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) dailyLimit: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) monthlyLimit: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) spentToday: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) spentMonth: number;
  @Column({ type: 'jsonb', nullable: true }) mccWhitelist: string[];
  @Column({ default: false }) isCampaignCard: boolean;
  @Column({ nullable: true }) campaignRef: string;
  @Column({ nullable: true }) expiresAt: Date;
  @Column({ nullable: true }) frozenAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'card_transactions' })
@Index(['cardId', 'createdAt'])
export class CardTransaction {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() cardId: string;
  @Column() merchantName: string;
  @Column() merchantId: string;
  @Column() mcc: string;
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'approved' }) status: string;
  @Column({ type: 'float', nullable: true }) fraudScore: number;
  @Column({ nullable: true }) declineReason: string;
  @CreateDateColumn() createdAt: Date;
}
