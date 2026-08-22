import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'insurance', name: 'root_policyholders' })
@Index(['agencyId', 'userId'])
@Index(['rootPolicyholderId'], { unique: true })
export class RootPolicyholder {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() userId: string;
  @Column() rootPolicyholderId: string;
  @Column({ default: 'individual' }) type: string;
  @Column() firstName: string;
  @Column({ nullable: true }) middleName: string;
  @Column() lastName: string;
  @Column({ nullable: true }) email: string;
  @Column({ nullable: true }) phone: string;
  @Column({ nullable: true }) phoneOther: string;
  @Column({ nullable: true }) dateOfBirth: string;
  @Column({ nullable: true }) gender: string;
  @Column({ nullable: true }) title: string;
  @Column({ nullable: true }) idType: string;
  @Column({ nullable: true }) idNumber: string;
  @Column({ nullable: true }) idCountry: string;
  @Column({ type: 'jsonb', nullable: true }) address: any;
  @Column({ type: 'jsonb', nullable: true }) appData: any;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'insurance', name: 'root_quotes' })
@Index(['agencyId', 'productType'])
export class RootQuote {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() rootQuotePackageId: string;
  @Column() productType: string;
  @Column() rootProductModuleDefinitionId: string;
  @Column({ nullable: true }) packageName: string;
  @Column('bigint', { nullable: true }) sumAssured: number;
  @Column('bigint', { nullable: true }) basePremium: number;
  @Column('bigint', { nullable: true }) suggestedPremium: number;
  @Column({ default: 'GBP' }) currency: string;
  @Column({ default: 'monthly' }) billingFrequency: string;
  @Column({ type: 'jsonb', nullable: true }) moduleData: any;
  @Column({ type: 'jsonb', nullable: true }) inputData: any;
  @Column({ type: 'timestamp', nullable: true }) expiresAt: Date;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'insurance', name: 'root_policies' })
@Index(['agencyId', 'rootPolicyId'], { unique: true })
@Index(['agencyId', 'tenancyId'])
@Index(['agencyId', 'status'])
export class RootPolicy {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() rootPolicyId: string;
  @Column() rootPolicyholderId: string;
  @Column({ nullable: true }) rootApplicationId: string;
  @Column({ nullable: true }) rootQuoteId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column() productType: string;
  @Column({ nullable: true }) packageName: string;
  @Column({ nullable: true }) policyNumber: string;
  @Column({ default: 'pending' }) status: string;
  @Column('bigint', { nullable: true }) monthlyPremium: number;
  @Column('bigint', { nullable: true }) basePremium: number;
  @Column('bigint', { nullable: true }) sumAssured: number;
  @Column('bigint', { nullable: true }) billingAmount: number;
  @Column({ default: 'GBP' }) currency: string;
  @Column({ nullable: true }) billingDay: number;
  @Column({ default: 'monthly' }) billingFrequency: string;
  @Column({ type: 'timestamp', nullable: true }) startDate: Date;
  @Column({ type: 'timestamp', nullable: true }) endDate: Date;
  @Column({ type: 'timestamp', nullable: true }) nextBillingDate: Date;
  @Column({ nullable: true }) scheduleUri: string;
  @Column({ nullable: true }) termsUri: string;
  @Column({ nullable: true }) welcomeLetterUri: string;
  @Column({ type: 'jsonb', nullable: true }) moduleData: any;
  @Column({ type: 'jsonb', nullable: true }) appData: any;
  @Column({ type: 'jsonb', nullable: true }) charges: any;
  @Column({ default: false }) synced: boolean;
  @Column({ type: 'timestamp', nullable: true }) lastSyncedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'insurance', name: 'root_claims' })
@Index(['agencyId', 'rootClaimId'], { unique: true })
@Index(['agencyId', 'rootPolicyId'])
export class RootClaim {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() rootClaimId: string;
  @Column() rootPolicyId: string;
  @Column({ default: 'open' }) status: string;
  @Column({ type: 'timestamp', nullable: true }) incidentDate: Date;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column('bigint', { nullable: true }) amount: number;
  @Column({ type: 'jsonb', nullable: true }) moduleData: any;
  @Column({ type: 'jsonb', nullable: true }) claimantData: any;
  @Column({ default: 'GBP' }) currency: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'insurance', name: 'root_webhook_events' })
export class RootWebhookEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() eventType: string;
  @Column({ nullable: true }) rootEventId: string;
  @Column({ type: 'jsonb' }) payload: any;
  @Column({ default: false }) processed: boolean;
  @Column({ type: 'text', nullable: true }) error: string;
  @CreateDateColumn() createdAt: Date;
}
