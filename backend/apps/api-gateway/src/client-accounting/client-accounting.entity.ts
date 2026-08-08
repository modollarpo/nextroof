import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'payments', name: 'client_ledgers' })
@Index(['agencyId', 'clientId'])
export class ClientLedger {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() clientId: string;
  @Column() clientType: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ length: 3 }) currency: string;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) balance: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) frozenAmount: number;
  @Column('decimal', { precision: 18, scale: 6, default: 0 }) availableBalance: number;
  @Column({ nullable: true }) lastTransactionAt: Date;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'client_ledger_entries' })
@Index(['ledgerId', 'createdAt'])
export class ClientLedgerEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() ledgerId: string;
  @Column() type: string;
  @Column() category: string;
  @Column({ nullable: true }) reference: string;
  @Column({ nullable: true }) description: string;
  @Column('decimal', { precision: 18, scale: 6 }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column('decimal', { precision: 18, scale: 6 }) balanceAfter: number;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ nullable: true }) invoiceId: string;
  @Column({ nullable: true }) createdBy: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'payments', name: 'invoices' })
@Index(['agencyId', 'clientId'])
@Index(['invoiceNumber'], { unique: true })
export class Invoice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() clientId: string;
  @Column() ledgerId: string;
  @Column({ unique: true }) invoiceNumber: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ type: 'jsonb', nullable: true }) lineItems: any[];
  @Column('decimal', { precision: 18, scale: 6 }) subtotal: number;
  @Column('decimal', { precision: 18, scale: 6 }) vatAmount: number;
  @Column('decimal', { precision: 10, scale: 4 }) vatRate: number;
  @Column('decimal', { precision: 18, scale: 6 }) total: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'draft' }) status: string;
  @Column({ nullable: true }) issuedAt: Date;
  @Column({ nullable: true }) dueAt: Date;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) paymentReference: string;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'payments', name: 'client_statements' })
@Index(['agencyId', 'clientId'])
export class ClientStatement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() clientId: string;
  @Column() ledgerId: string;
  @Column({ type: 'timestamp' }) periodStart: Date;
  @Column({ type: 'timestamp' }) periodEnd: Date;
  @Column('decimal', { precision: 18, scale: 6 }) openingBalance: number;
  @Column('decimal', { precision: 18, scale: 6 }) closingBalance: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalCredits: number;
  @Column('decimal', { precision: 18, scale: 6 }) totalDebits: number;
  @Column({ default: 0 }) transactionCount: number;
  @Column({ nullable: true }) generatedAt: Date;
  @Column({ nullable: true }) pdfUrl: string;
  @CreateDateColumn() createdAt: Date;
}
