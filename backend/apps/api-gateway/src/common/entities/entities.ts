import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';

export * from '../../payments/payments.entities';

// ════════════════════════════════════════════════════════════════
// AUTH SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'auth', name: 'agencies' })
export class Agency {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) slug: string;
  @Column({ nullable: true }) logoUrl: string;
  @Column({ default: 'active' }) status: string;
  @Column({ default: 'starter' }) plan: string;
  @Column({ nullable: true }) website: string;
  @Column({ nullable: true }) phone: string;
  @Column({ type: 'jsonb', default: '{}' }) settings: Record<string, any>;
  @Column({ nullable: true }) suspendedAt: Date;
  @Column({ nullable: true }) suspendedBy: string;
  @Column({ nullable: true }) suspendReason: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// INSURANCE MARKETPLACE SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'insurance_policies' })
@Index(['agencyId'])
@Index(['propertyId'])
export class InsurancePolicy {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) provider: string;
  @Column() policyType: string;
  @Column({ nullable: true }) policyNumber: string;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) premium: number;
  @Column({ nullable: true }) premiumFrequency: string;
  @Column({ nullable: true }) coverageAmount: number;
  @Column({ nullable: true }) excessAmount: number;
  @Column({ nullable: true }) startDate: Date;
  @Column({ nullable: true }) endDate: Date;
  @Column({ nullable: true }) renewalDate: Date;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) documentUrl: string;
  @Column({ type: 'jsonb', nullable: true }) coverage: Record<string, unknown>;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'insurance_providers' })
export class InsuranceProvider {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ nullable: true }) logoUrl: string;
  @Column({ nullable: true }) website: string;
  @Column({ type: 'jsonb', nullable: true }) supportedTypes: string[];
  @Column({ nullable: true }) apiEndpoint: string;
  @Column({ nullable: true }) rating: number;
  @Column({ nullable: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// REFERRAL PROGRAM SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'referral_codes' })
@Index(['agencyId'])
@Index(['code'])
export class ReferralCode {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() referrerId: string;
  @Column() code: string;
  @Column({ nullable: true }) referrerType: string;
  @Column({ nullable: true }) commissionPercent: number;
  @Column({ nullable: true }) commissionFlat: number;
  @Column({ type: 'int', default: 0 }) maxUses: number;
  @Column({ type: 'int', default: 0 }) useCount: number;
  @Column({ nullable: true }) expiresAt: Date;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'referral_earnings' })
@Index(['agencyId'])
@Index(['referralCodeId'])
@Index(['referredTenancyId'])
export class ReferralEarning {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() referralCodeId: string;
  @Column() referrerId: string;
  @Column({ nullable: true }) referredTenancyId: string;
  @Column({ nullable: true }) referredPropertyId: string;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) amount: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column({ nullable: true }) type: string;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

// ════════════════════════════════════════════════════════════════
// PUBLIC API SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'api_keys' })
@Index(['agencyId'])
export class ApiKey {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column() key: string;
  @Column({ default: 'active' }) status: string;
  @Column({ type: 'jsonb', nullable: true }) scopes: string[];
  @Column({ nullable: true }) lastUsedAt: Date;
  @Column({ nullable: true }) expiresAt: Date;
  @Column({ nullable: true }) rateLimit: number;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'auth', name: 'users' })
@Index(['email'], { unique: true })
@Index(['agencyId'])
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() email: string;
  @Column({ select: false }) passwordHash: string;
  @Column() role: string;
  @Column({ nullable: true }) firstName: string;
  @Column({ nullable: true }) lastName: string;
  @Column({ nullable: true }) phone: string;
  @Column({ nullable: true }) googleId: string;
  @Column({ nullable: true }) linkedinId: string;
  @Column({ nullable: true }) facebookId: string;
  @Column({ nullable: true, type: 'text' }) linkedinAccessToken: string;
  @Column({ nullable: true, type: 'text' }) linkedinRefreshToken: string;
  @Column({ nullable: true }) avatarUrl: string;
  @Column({ default: 'active' }) status: string;
  @Column({ default: true }) isActive: boolean;
  @Column({ default: false }) mfaEnabled: boolean;
  @Column({ nullable: true, select: false }) mfaSecret: string;
  @Column({ nullable: true }) walletId: string;
  @Column({ nullable: true }) regionCode: string;
  @Column({ nullable: true }) lastLoginAt: Date;
  @Column({ nullable: true }) lastLoginIp: string;
  @Column({ default: 0 }) loginCount: number;
  @Column({ type: 'text', array: true, default: '{}' }) fcmTokens: string[];
  @Column({ type: 'jsonb', default: '{}' }) preferences: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @DeleteDateColumn({ nullable: true }) deletedAt: Date;
  @ManyToOne(() => Agency) @JoinColumn({ name: 'agencyId' }) agency: Agency;
}

@Entity({ schema: 'auth', name: 'refresh_tokens' })
@Index(['userId'])
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column({ nullable: true }) sessionId: string;
  @Column({ select: false }) tokenHash: string;
  @Column({ default: false }) isUsed: boolean;
  @Column() expiresAt: Date;
  @Column({ nullable: true }) replacedBy: string;
  @Column({ nullable: true }) userAgent: string;
  @Column({ nullable: true }) ipAddress: string;
  @Column({ nullable: true }) revokedAt: Date;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'properties' })
@Index(['agencyId', 'status'])
@Index(['postcode'])
export class Property {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column({ nullable: true }) landlordId: string;
  @Column() externalRef: string;
  @Column() listingType: string;
  @Column() propertyType: string;
  @Column() bedrooms: number;
  @Column({ type: 'float' }) bathrooms: number;
  @Column({ type: 'bigint' }) price: number;
  @Column({ length: 3 }) currency: string;
  @Column() addressLine1: string;
  @Column({ nullable: true }) addressLine2: string;
  @Column() city: string;
  @Column() postcode: string;
  @Column({ length: 2 }) countryCode: string;
  @Column() regionCode: string;
  @Column({ type: 'geometry', spatialFeatureType: 'Point', srid: 4326, nullable: true }) geoPoint: any;
  @Column({ type: 'float', nullable: true }) sqm: number;
  @Column({ type: 'int', nullable: true }) yearBuilt: number;
  @Column({ nullable: true }) epcRating: string;
  @Column({ type: 'text', array: true, default: '{}' }) features: string[];
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ type: 'text', nullable: true }) aiDescription: string;
  @Column({ type: 'int', default: 0 }) complianceScore: number;
  @Column({ nullable: true }) landlordWalletId: string;
  @Column({ nullable: true }) tenantWalletId: string;
  @Column({ default: 'draft' }) status: string;
  @Column({ nullable: true }) publishedAt: Date;
  @Column({ default: 0 }) viewCount: number;
  @Column({ nullable: true }) virtualTourUrl: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @DeleteDateColumn({ nullable: true }) deletedAt: Date;
  @OneToMany(() => Media, m => m.property) media: Media[];
}

@Entity({ schema: 'crm', name: 'clients' })
@Index(['agencyId', 'email'])
export class Client {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) userId: string;
  @Column() firstName: string;
  @Column() lastName: string;
  @Column() email: string;
  @Column({ nullable: true }) phone: string;
  @Column({ default: 'pending' }) kycStatus: string;
  @Column({ default: 0 }) kycTier: number;
  @Column({ nullable: true }) kycApprovedAt: Date;
  @Column({ type: 'jsonb', default: '{}' }) kycData: Record<string, any>;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'crm', name: 'leads' })
@Index(['agencyId', 'stage'])
@Index(['agencyId', 'agentId'])
@Index(['score'])
export class Lead {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) agentId: string;
  @Column({ nullable: true }) clientId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ default: 'new' }) stage: string;
  @Column({ default: 'new' }) status: string;
  @Column({ default: 'normal' }) priority: string;
  @Column({ default: 0 }) score: number;
  @Column({ nullable: true }) scoredAt: Date;
  @Column() source: string;
  @Column({ nullable: true, type: 'bigint' }) budget: number;
  @Column({ nullable: true, length: 3 }) budgetCurrency: string;
  @Column({ nullable: true }) currency: string;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @Column({ type: 'text', array: true, default: '{}' }) tags: string[];
  @Column({ nullable: true }) email: string;
  @Column({ nullable: true }) phone: string;
  @Column({ nullable: true }) firstName: string;
  @Column({ nullable: true }) lastName: string;
  @Column({ nullable: true }) propertyRef: string;
  @Column({ nullable: true }) firstContactAt: Date;
  @Column({ nullable: true }) lastContactAt: Date;
  @Column({ nullable: true }) wonAt: Date;
  @Column({ nullable: true }) lostAt: Date;
  @Column({ nullable: true }) lostReason: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'crm', name: 'viewings' })
@Index(['agencyId', 'agentId', 'scheduledAt'])
export class Viewing {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() leadId: string;
  @Column() propertyId: string;
  @Column() agentId: string;
  @Column() clientId: string;
  @Column() scheduledAt: Date;
  @Column({ default: 'inPerson' }) viewingType: string;
  @Column({ default: 'scheduled' }) status: string;
  @Column({ nullable: true }) notes: string;
  @Column({ nullable: true }) virtualUrl: string;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ default: false }) reminderSent: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'crm', name: 'offers' })
@Index(['agencyId', 'propertyId', 'status'])
export class Offer {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() leadId: string;
  @Column() propertyId: string;
  @Column() clientId: string;
  @Column({ type: 'bigint' }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ nullable: true, type: 'bigint' }) depositAmount: number;
  @Column({ default: 'submitted' }) status: string;
  @Column({ nullable: true, type: 'text', array: true }) conditions: string[];
  @Column({ nullable: true }) expiresAt: Date;
  @Column({ nullable: true }) respondedAt: Date;
  @Column({ nullable: true }) respondedBy: string;
  @Column({ nullable: true, type: 'bigint' }) counterAmount: number;
  @Column({ nullable: true }) financingType: string;
  @CreateDateColumn() submittedAt: Date;
}

@Entity({ schema: 'crm', name: 'communications' })
@Index(['agencyId', 'threadId'])
@Index(['leadId'])
export class Communication {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() senderId: string;
  @Column({ nullable: true }) leadId: string;
  @Column({ nullable: true }) clientId: string;
  @Column() channel: string;
  @Column() direction: string;
  @Column({ nullable: true }) subject: string;
  @Column({ type: 'text' }) body: string;
  @Column() threadId: string;
  @Column({ type: 'text', array: true, default: '{}' }) attachments: string[];
  @Column({ default: false }) aiDrafted: boolean;
  @CreateDateColumn() sentAt: Date;
}

@Entity({ schema: 'crm', name: 'media' })
@Index(['propertyId', 'mediaType'])
export class Media {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column() mediaType: string;
  @Column() url: string;
  @Column({ nullable: true }) thumbnailUrl: string;
  @Column({ nullable: true }) filename: string;
  @Column({ nullable: true, type: 'int' }) sizeBytes: number;
  @Column({ nullable: true, type: 'int' }) sortOrder: number;
  @Column({ nullable: true }) caption: string;
  @Column({ default: false }) isPrimary: boolean;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => Property, p => p.media) @JoinColumn({ name: 'propertyId' }) property: Property;
}

@Entity({ schema: 'crm', name: 'sale_progressions' })
export class SaleProgression {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() offerId: string;
  @Column() propertyId: string;
  @Column() buyerId: string;
  @Column({ default: 'memorandum_of_sale' }) stage: string;
  @Column({ type: 'jsonb', default: '{}' }) checks: Record<string, boolean>;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @Column({ nullable: true }) completedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// PORTAL SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'portal', name: 'saved_properties' })
@Index(['userId', 'propertyId'], { unique: true })
export class SavedProperty {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() propertyId: string;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => Property) @JoinColumn({ name: 'propertyId' }) property: Property;
}

@Entity({ schema: 'portal', name: 'saved_searches' })
@Index(['userId'])
export class SavedSearch {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column({ nullable: true }) name: string;
  @Column({ type: 'jsonb' }) filters: Record<string, any>;
  @Column({ default: 'instant' }) alertFrequency: string;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'portal', name: 'property_views' })
@Index(['propertyId'])
@Index(['userId'])
export class PropertyView {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) userId: string;
  @Column({ nullable: true }) sessionId: string;
  @CreateDateColumn() viewedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// PAYMENTS SCHEMA — Moved to src/payments/payments.entities.ts
// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
// CONTRACTS SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'contracts', name: 'contracts' })
@Index(['agencyId', 'status'])
export class Contract {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() contractType: string;
  @Column() regionCode: string;
  @Column() templateCode: string;
  @Column({ default: 'draft' }) status: string;
  @Column({ type: 'text', nullable: true }) contentHash: string;
  @Column({ type: 'text', nullable: true }) executionHash: string;
  @Column({ nullable: true }) blockchainTxHash: string;
  @Column({ nullable: true }) blockchainAnchoredAt: Date;
  @Column({ nullable: true }) pdfUrl: string;
  @Column({ type: 'jsonb', default: '[]' }) parties: any[];
  @Column({ type: 'jsonb', default: '{}' }) variables: Record<string, any>;
  @Column({ nullable: true }) executedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => ContractSignature, s => s.contract) signatures: ContractSignature[];
}

@Entity({ schema: 'contracts', name: 'signatures' })
export class ContractSignature {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() contractId: string;
  @Column() userId: string;
  @Column() role: string;
  @Column({ nullable: true }) signatureHash: string;
  @Column({ nullable: true }) ipAddress: string;
  @Column({ nullable: true }) userAgent: string;
  @Column({ nullable: true }) signedAt: Date;
  @Column({ default: false }) hasSigned: boolean;
  @ManyToOne(() => Contract, c => c.signatures) @JoinColumn({ name: 'contractId' }) contract: Contract;
}

@Entity({ schema: 'contracts', name: 'templates' })
export class ContractTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) code: string;
  @Column() name: string;
  @Column() regionCode: string;
  @Column() contractType: string;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'text', array: true, default: '{}' }) requiredVariables: string[];
  @Column({ type: 'text', array: true, default: '{}' }) requiredRoles: string[];
  @Column({ default: true }) isActive: boolean;
  @Column() version: string;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// TENANCY SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'tenancy', name: 'tenancies' })
@Index(['agencyId', 'status'])
@Index(['propertyId', 'status'])
export class Tenancy {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column() propertyId: string;
  @ManyToOne(() => Property) @JoinColumn({ name: 'propertyId' }) property: Property;
  @Column({ nullable: true }) landlordId: string;
  @Column({ nullable: true }) contractId: string;
  @Column() tenancyType: string;
  @Column() startDate: Date;
  @Column({ nullable: true }) endDate: Date;
  @Column({ type: 'decimal', precision: 18, scale: 4, name: 'rentAmount' }) monthlyRent: number;
  @Column({ length: 3 }) currency: string;
  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true }) depositAmount: number;
  @Column({ nullable: true }) depositScheme: string;
  @Column({ nullable: true }) depositRef: string;
  @Column() rentFrequency: string;
  @Column({ type: 'smallint' }) noticePeriodDays: number;
  @Column({ nullable: true }) breakClauseDate: Date;
  @Column({ nullable: true }) renewedFrom: string;
  @Column({ type: 'decimal', precision: 18, scale: 4 }) arrearsBalance: number;
  @Column({ type: 'smallint' }) arrearsDays: number;
  @Column() openBankingDataUsed: boolean;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  get depositPaid(): boolean { return this.depositAmount != null && Number(this.depositAmount) > 0; }
  get depositProtected(): boolean { return this.depositRef != null && this.depositRef.length > 0; }
  get rentDueDay(): number { return this.startDate ? new Date(this.startDate).getDate() : 1; }
  get regionCode(): string | undefined { return undefined; }
  @OneToMany(() => TenancyTenant, t => t.tenancy) tenants: TenancyTenant[];
  @OneToMany(() => RentScheduleEntry, r => r.tenancy) rentSchedule: RentScheduleEntry[];
}

@Entity({ schema: 'tenancy', name: 'tenants' })
export class TenancyTenant {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column() userId: string;
  @Column({ default: false }) isPrimary: boolean;
  @Column({ default: 'invited' }) status: string;
  @ManyToOne(() => Tenancy, t => t.tenants) @JoinColumn({ name: 'tenancyId' }) tenancy: Tenancy;
}

@Entity({ schema: 'tenancy', name: 'rent_schedule' })
@Index(['tenancyId', 'dueDate'])
@Index(['status', 'dueDate'])
export class RentScheduleEntry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() dueDate: Date;
  @Column({ type: 'decimal', precision: 18, scale: 4 }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) transactionId: string;
  @Column({ default: false }) lateFeesApplied: boolean;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => Tenancy, t => t.rentSchedule) @JoinColumn({ name: 'tenancyId' }) tenancy: Tenancy;
}

@Entity({ schema: 'tenancy', name: 'maintenance_requests' })
@Index(['agencyId', 'status'])
@Index(['propertyId'])
export class MaintenanceRequest {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) reportedByTenantId: string;
  @Column({ nullable: true }) assignedContractorId: string;
  @Column({ nullable: true }) assignedJobId: string;
  @Column() title: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ default: 'other' }) category: string;
  @Column({ default: 'routine' }) priority: string;
  @Column({ default: 'routine' }) urgency: string;
  @Column({ default: 'open' }) status: string;
  @Column({ nullable: true }) reference: string;
  @Column({ type: 'numeric', precision: 18, scale: 6, nullable: true }) quotedAmount: number;
  @Column({ type: 'numeric', precision: 18, scale: 6, nullable: true }) actualAmount: number;
  @Column({ type: 'text', array: true, default: '{}' }) photos: string[];
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true }) resolvedAt: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// CONTRACTORS SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'contractors', name: 'contractors' })
export class Contractor {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) userId: string;
  @Column({ nullable: true }) walletId: string;
  @Column() businessName: string;
  @Column({ type: 'text', array: true, default: '{}' }) trades: string[];
  @Column({ type: 'text', array: true, default: '{}' }) regionCodes: string[];
  @Column() phone: string;
  @Column() email: string;
  @Column({ nullable: true }) addressLine1: string;
  @Column({ nullable: true }) city: string;
  @Column({ nullable: true }) postcode: string;
  @Column({ nullable: true, length: 2 }) countryCode: string;
  @Column({ type: 'geometry', spatialFeatureType: 'Point', srid: 4326, nullable: true }) geoPoint: any;
  @Column({ default: 'pending_verification' }) status: string;
  @Column({ nullable: true, type: 'decimal', precision: 3, scale: 2 }) rating: number;
  @Column({ default: 0 }) ratingCount: number;
  @Column({ default: 0 }) jobsCompleted: number;
  @Column({ nullable: true, type: 'decimal', precision: 5, scale: 2 }) hourlyRate: number;
  @Column({ nullable: true, length: 3 }) currency: string;
  @Column({ nullable: true }) insuranceRef: string;
  @Column({ nullable: true }) insuranceExpiry: Date;
  @Column({ nullable: true, type: 'text' }) bio: string;
  @Column({ nullable: true }) verifiedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => Job, j => j.contractor) jobs: Job[];
}

@Entity({ schema: 'contractors', name: 'jobs' })
@Index(['agencyId', 'status'])
@Index(['contractorId', 'status'])
export class Job {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ nullable: true }) maintenanceRequestId: string;
  @Column({ nullable: true }) contractorId: string;
  @Column() title: string;
  @Column({ type: 'text' }) description: string;
  @Column() category: string;
  @Column() urgency: string;
  @Column({ default: 'created' }) status: string;
  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true }) estimatedCost: number;
  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true }) budgetMax: number;
  @Column({ type: 'decimal', precision: 18, scale: 4, nullable: true }) actualCost: number;
  @Column({ length: 3 }) currency: string;
  @Column({ nullable: true }) preferredDate: Date;
  @Column({ nullable: true }) assignedAt: Date;
  @Column({ nullable: true }) acceptedAt: Date;
  @Column({ nullable: true }) startedAt: Date;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true }) verifiedAt: Date;
  @Column({ nullable: true }) verifiedBy: string;
  @Column({ nullable: true }) invoiceUrl: string;
  @Column({ nullable: true, type: 'float' }) rating: number;
  @Column({ nullable: true, type: 'text' }) review: string;
  @Column({ nullable: true }) paymentReference: string;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @ManyToOne(() => Contractor, c => c.jobs) @JoinColumn({ name: 'contractorId' }) contractor: Contractor;
}

// ════════════════════════════════════════════════════════════════
// REGION SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'region', name: 'profiles' })
export class RegionProfileEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true, length: 2 }) code: string;
  @Column() name: string;
  @Column({ length: 3 }) currency: string;
  @Column() locale: string;
  @Column() timezone: string;
  @Column() rentFrequency: string;
  @Column({ nullable: true, type: 'float' }) depositCapWeeks: number;
  @Column({ nullable: true, type: 'float' }) depositCapMonths: number;
  @Column() noticeMinDaysLandlord: number;
  @Column() noticeMinDaysTenant: number;
  @Column({ type: 'text', array: true, default: '{}' }) allowedPsps: string[];
  @Column() defaultPsp: string;
  @Column({ type: 'jsonb', default: '{}' }) kycTierRequirements: Record<string, number>;
  @Column({ type: 'jsonb', default: '{}' }) contractTemplates: Record<string, string>;
  @Column() evictionNoticeDays: number;
  @Column({ default: false }) rentControlled: boolean;
  @Column({ default: false }) rightToRentCheck: boolean;
  @Column({ type: 'text', array: true, default: '{}' }) depositSchemes: string[];
  @OneToMany(() => TaxRuleEntity, t => t.profile) taxRules: TaxRuleEntity[];
}

@Entity({ schema: 'region', name: 'tax_rules' })
export class TaxRuleEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() profileId: string;
  @Column() name: string;
  @Column() type: string;
  @Column({ type: 'text', array: true, default: '{}' }) applicableTo: string[];
  @Column({ type: 'jsonb', nullable: true }) brackets: any[];
  @Column({ nullable: true, type: 'float' }) flatRate: number;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @ManyToOne(() => RegionProfileEntity, p => p.taxRules) @JoinColumn({ name: 'profileId' }) profile: RegionProfileEntity;
}

// ════════════════════════════════════════════════════════════════
// MARKETPLACE SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'marketplace', name: 'integrations' })
export class Integration {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column() slug: string;
  @Column() category: string;
  @Column() type: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ nullable: true }) logoUrl: string;
  @Column({ default: false }) isPublished: boolean;
  @Column({ type: 'jsonb', default: '{}' }) configSchema: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'marketplace', name: 'agency_integrations' })
@Index(['agencyId', 'integrationId'], { unique: true })
export class AgencyIntegration {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() integrationId: string;
  @Column({ type: 'text', nullable: true }) config: string;
  @Column({ select: false }) webhookSecret: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) connectedAt: Date;
  @Column({ nullable: true }) disconnectedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// KIKI SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'predictions' })
@Index(['entityType', 'entityId', 'predictionType'])
export class KikiPrediction {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() entityType: string;
  @Column() entityId: string;
  @Column() predictionType: string;
  @Column() modelName: string;
  @Column() modelVersion: string;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) score: number;
  @Column({ type: 'decimal', precision: 6, scale: 4, nullable: true }) confidence: number;
  @Column({ type: 'jsonb', nullable: true }) result: Record<string, any>;
  @Column({ type: 'jsonb', nullable: true }) features: Record<string, any>;
  @Column({ nullable: true, type: 'text' }) recommendation: string;
  @Column({ nullable: true }) validUntil: Date;
  @Column({ nullable: true }) expiresAt: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'kiki', name: 'content_generations' })
export class KikiContentGeneration {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() entityType: string;
  @Column() entityId: string;
  @Column() contentType: string;
  @Column({ type: 'text' }) prompt: string;
  @Column({ type: 'text' }) output: string;
  @Column() model: string;
  @Column({ type: 'int' }) tokensUsed: number;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'kiki', name: 'dynamic_prices' })
export class KikiDynamicPrice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column({ type: 'decimal', precision: 18, scale: 2 }) suggestedPrice: number;
  @Column({ type: 'decimal', precision: 18, scale: 2 }) currentPrice: number;
  @Column({ type: 'decimal', precision: 6, scale: 2 }) deltaPct: number;
  @Column({ type: 'text', nullable: true }) reasoning: string;
  @Column() validUntil: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'kiki', name: 'fraud_alerts' })
@Index(['entityType', 'entityId'])
export class FraudAlert {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() entityType: string;
  @Column() entityId: string;
  @Column({ type: 'decimal', precision: 6, scale: 4 }) fraudScore: number;
  @Column({ type: 'jsonb' }) signals: Record<string, any>;
  @Column({ default: 'open' }) status: string;
  @Column({ nullable: true }) reviewedBy: string;
  @Column({ nullable: true }) reviewedAt: Date;
  @Column({ nullable: true, type: 'text' }) resolution: string;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// COMPLIANCE SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'compliance', name: 'property_documents' })
@Index(['propertyId', 'documentKey'], { unique: true })
@Index(['status'])
@Index(['expiryDate'], { where: "\"expiryDate\" IS NOT NULL AND status = 'verified'" })
export class PropertyDocument {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column({ length: 100 }) documentKey: string;
  @Column({ nullable: true }) label: string;
  @Column({ default: 'pending' }) status: string; // pending|uploaded|verified|expired|rejected
  @Column({ nullable: true }) fileUrl: string;
  @Column({ nullable: true }) fileName: string;
  @Column({ nullable: true, type: 'int' }) fileSizeBytes: number;
  @Column({ nullable: true, type: 'date' }) issuedDate: Date;
  @Column({ nullable: true, type: 'date' }) expiryDate: Date;
  @Column({ nullable: true }) verifiedAt: Date;
  @Column({ nullable: true }) verifiedBy: string;
  @Column({ nullable: true, type: 'text' }) rejectionReason: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() uploadedAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'compliance', name: 'compliance_checks' })
@Index(['propertyId', 'triggeredAt'])
export class ComplianceCheck {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column({ length: 5 }) regionCode: string;
  @Column({ length: 10 }) listingType: string;
  @Column() canList: boolean;
  @Column({ type: 'smallint' }) overallScore: number;
  @Column({ type: 'jsonb', default: '[]' }) blockers: any[];
  @Column({ type: 'jsonb', default: '[]' }) warnings: any[];
  @Column({ type: 'jsonb', default: '[]' }) documentStates: any[];
  @Column({ nullable: true }) triggeredBy: string;
  @CreateDateColumn() triggeredAt: Date;
}

@Entity({ schema: 'compliance', name: 'tax_calculations' })
@Index(['propertyId'])
export class TaxCalculation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ length: 5 }) regionCode: string;
  @Column({ type: 'numeric', precision: 15, scale: 2 }) propertyValue: number;
  @Column({ length: 3 }) currency: string;
  @Column({ nullable: true, length: 10 }) listingType: string;
  @Column({ default: false }) isNonResident: boolean;
  @Column({ type: 'jsonb' }) calculations: any[];
  @Column({ nullable: true }) calculatedBy: string;
  @CreateDateColumn() calculatedAt: Date;
}


// ════════════════════════════════════════════════════════════════
// BLOCKCHAIN SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'blockchain', name: 'title_anchors' })
@Index(['propertyId'])
@Index(['txHash'], { unique: true, where: '"txHash" IS NOT NULL' })
@Index(['documentHash'])
@Index(['status'], { where: "status IN ('pending','submitted')" })
export class TitleAnchor {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column({ default: 'polygon' }) chain: string;
  @Column({ default: 'amoy' }) network: string;
  @Column() documentType: string;
  @Column() documentHash: string;
  @Column() metadataHash: string;
  @Column({ nullable: true }) ipfsCid: string;
  @Column({ nullable: true, unique: true }) txHash: string;
  @Column() contractAddress: string;
  @Column({ nullable: true }) tokenId: string;
  @Column({ nullable: true, type: 'bigint' }) blockNumber: number;
  @Column({ nullable: true, type: 'bigint' }) gasUsed: number;
  @Column({ nullable: true }) anchoredAt: Date;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) submittedBy: string;
  @Column({ default: 0 }) verifiedCount: number;
  @Column({ nullable: true }) lastVerifiedAt: Date;
  @Column({ nullable: true }) revokedAt: Date;
  @Column({ nullable: true, type: 'text' }) revokedReason: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => VerificationRequest, v => v.anchor) verifications: VerificationRequest[];
}

@Entity({ schema: 'blockchain', name: 'verification_requests' })
@Index(['anchorId'])
export class VerificationRequest {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() anchorId: string;
  @Column({ nullable: true }) requestedBy: string;
  @Column({ nullable: true, type: 'inet' }) requesterIp: any;
  @Column({ nullable: true }) result: string;
  @Column({ nullable: true }) onChainHash: string;
  @Column({ nullable: true }) localHash: string;
  @Column({ nullable: true }) chainConfirmed: boolean;
  @Column({ nullable: true, type: 'int' }) latencyMs: number;
  @CreateDateColumn() verifiedAt: Date;
  @ManyToOne(() => TitleAnchor, a => a.verifications) @JoinColumn({ name: 'anchorId' }) anchor: TitleAnchor;
}

// ════════════════════════════════════════════════════════════════
// ARREARS SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'arrears', name: 'risk_assessments' })
@Index(['tenancyId'])
@Index(['riskLevel'], { where: "\"riskLevel\" IN ('high','critical') AND resolved = FALSE" })
export class ArrearsRiskAssessment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column({ nullable: true }) tenantUserId: string;
  @Column({ type: 'date' }) assessmentDate: string;
  @Column() riskLevel: string;
  @Column({ type: 'numeric', precision: 5, scale: 4 }) probability30d: number;
  @Column({ type: 'numeric', precision: 5, scale: 4 }) probability60d: number;
  @Column({ type: 'numeric', precision: 5, scale: 4 }) probability90d: number;
  @Column({ type: 'numeric', precision: 5, scale: 4 }) compositeScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) paymentVelocityScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) daysLateTrendScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) missedPaymentsScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) incomeStabilityScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) rentToIncomeScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) communicationScore: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) seasonalScore: number;
  @Column({ type: 'jsonb', default: '[]' }) signals: any[];
  @Column() recommendedAction: string;
  @Column({ nullable: true, type: 'date' }) actionDeadline: Date;
  @Column({ default: '1.0.0' }) modelVersion: string;
  @Column({ default: false }) openBankingDataUsed: boolean;
  @Column({ default: false }) notifiedAgent: boolean;
  @Column({ nullable: true }) notifiedAt: Date;
  @Column({ default: false }) resolved: boolean;
  @Column({ nullable: true }) resolvedAt: Date;
  @Column({ nullable: true }) outcome: string;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'arrears', name: 'open_banking_consents' })
@Index(['userId', 'status'])
@Index(['userId', 'tenancyId'], { unique: true })
export class OpenBankingConsent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() tenancyId: string;
  @Column() provider: string;
  @Column() providerRef: string;
  @Column({ select: false }) accessToken: string;
  @Column({ nullable: true, select: false }) refreshToken: string;
  @Column({ type: 'text', array: true, default: '{}' }) scope: string[];
  @Column({ default: 'active' }) status: string;
  @Column() expiresAt: Date;
  @Column({ nullable: true }) lastFetchedAt: Date;
  @CreateDateColumn() grantedAt: Date;
}

@Entity({ schema: 'arrears', name: 'payment_velocity_snapshots' })
@Index(['tenancyId'])
export class PaymentVelocitySnapshot {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() tenancyId: string;
  @Column({ type: 'date' }) snapshotDate: string;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 2 }) avgDaysLate: number;
  @Column({ nullable: true, type: 'smallint' }) paymentsOnTime: number;
  @Column({ nullable: true, type: 'smallint' }) paymentsLate: number;
  @Column({ nullable: true, type: 'smallint' }) paymentsMissed: number;
  @Column({ nullable: true }) trendDirection: string;
}

// ════════════════════════════════════════════════════════════════
// SEARCH SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'search', name: 'conversations' })
@Index(['userId'], { where: '"userId" IS NOT NULL' })
export class SearchConversation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ nullable: true }) userId: string;
  @Column() sessionId: string;
  @Column({ nullable: true, length: 2 }) regionCode: string;
  @Column({ type: 'jsonb', default: '[]' }) messages: any[];
  @Column({ nullable: true, type: 'jsonb' }) lastFilters: any;
  @Column({ nullable: true, type: 'int' }) resultCount: number;
  @Column({ nullable: true }) resolvedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'search', name: 'search_events' })
export class SearchEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ nullable: true }) conversationId: string;
  @Column({ nullable: true }) userId: string;
  @Column() sessionId: string;
  @Column({ type: 'text' }) queryText: string;
  @Column({ nullable: true }) parsedIntent: string;
  @Column({ nullable: true, type: 'jsonb' }) filters: any;
  @Column({ nullable: true, type: 'int' }) resultCount: number;
  @Column({ nullable: true, type: 'uuid', array: true }) clickedIds: string[];
  @Column({ nullable: true, type: 'int' }) latencyMs: number;
  @Column({ nullable: true }) modelUsed: string;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// VISION SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'vision', name: 'property_analyses' })
@Index(['propertyId'])
export class PropertyAnalysis {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) triggeredBy: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true, type: 'numeric', precision: 8, scale: 2 }) totalSqmMeasured: number;
  @Column({ nullable: true, type: 'smallint' }) roomCount: number;
  @Column({ type: 'jsonb', default: '[]' }) rooms: any[];
  @Column({ nullable: true }) overallCondition: string;
  @Column({ nullable: true, type: 'smallint' }) conditionScore: number;
  @Column({ type: 'jsonb', default: '[]' }) issuesDetected: any[];
  @Column({ nullable: true, type: 'numeric', precision: 12, scale: 2 }) estimatedRefurbCost: number;
  @Column({ nullable: true, type: 'numeric', precision: 12, scale: 2 }) estimatedRefurbLow: number;
  @Column({ nullable: true, type: 'numeric', precision: 12, scale: 2 }) estimatedRefurbHigh: number;
  @Column({ nullable: true, length: 3 }) currency: string;
  @Column({ type: 'jsonb', default: '[]' }) refurbBreakdown: any[];
  @Column({ nullable: true }) virtualTourUrl: string;
  @Column({ nullable: true }) floorPlanUrl: string;
  @Column({ nullable: true, type: 'smallint' }) imagesAnalysed: number;
  @Column({ nullable: true }) modelVersion: string;
  @Column({ nullable: true, type: 'numeric', precision: 4, scale: 3 }) confidence: number;
  @Column({ nullable: true, type: 'int' }) processingMs: number;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true, type: 'text' }) errorMessage: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => RoomAnalysis, r => r.analysis) roomAnalyses: RoomAnalysis[];
}

@Entity({ schema: 'vision', name: 'room_analyses' })
@Index(['analysisId'])
export class RoomAnalysis {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() analysisId: string;
  @Column() roomType: string;
  @Column({ type: 'smallint' }) roomIndex: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 2 }) lengthM: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 2 }) widthM: number;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 2 }) heightM: number;
  @Column({ nullable: true, type: 'numeric', precision: 7, scale: 2 }) sqm: number;
  @Column({ nullable: true }) condition: string;
  @Column({ type: 'jsonb', default: '[]' }) issues: any[];
  @Column({ type: 'text', array: true, default: '{}' }) features: string[];
  @Column({ nullable: true }) imageUrl: string;
  @Column({ nullable: true, type: 'numeric', precision: 4, scale: 3 }) confidence: number;
  @ManyToOne(() => PropertyAnalysis, a => a.roomAnalyses) @JoinColumn({ name: 'analysisId' }) analysis: PropertyAnalysis;
}

// ════════════════════════════════════════════════════════════════
// DIASPORA SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'diaspora', name: 'transfer_intents' })
@Index(['userId'])
@Index(['status'], { where: "status IN ('kyc_pending','compliance_review','submitted')" })
export class TransferIntent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() transferType: string;
  @Column({ length: 3 }) sourceCurrency: string;
  @Column({ type: 'numeric', precision: 18, scale: 4 }) sourceAmount: number;
  @Column({ length: 2 }) sourceCountry: string;
  @Column({ length: 3 }) destCurrency: string;
  @Column({ nullable: true, type: 'numeric', precision: 18, scale: 4 }) destAmount: number;
  @Column({ length: 2 }) destCountry: string;
  @Column({ nullable: true }) destBankName: string;
  @Column({ nullable: true, select: false }) destAccountEnc: string;
  @Column({ nullable: true, select: false }) destRoutingEnc: string;
  @Column({ nullable: true, type: 'numeric', precision: 16, scale: 8 }) fxRate: number;
  @Column({ nullable: true }) fxProvider: string;
  @Column({ nullable: true }) fxQuoteId: string;
  @Column({ nullable: true }) fxQuoteExpiresAt: Date;
  @Column({ nullable: true, type: 'numeric', precision: 12, scale: 4 }) fxFee: number;
  @Column({ nullable: true, type: 'numeric', precision: 18, scale: 4 }) totalCost: number;
  @Column({ nullable: true }) purposeCode: string;
  @Column({ nullable: true }) cbnApprovalRef: string;
  @Column({ nullable: true }) boaApprovalRef: string;
  @Column({ nullable: true }) firaDeclarationRef: string;
  @Column({ default: false }) sanctionsChecked: boolean;
  @Column({ nullable: true }) sanctionsResult: string;
  @Column({ default: false }) amlChecked: boolean;
  @Column({ nullable: true }) amlResult: string;
  @Column({ default: 'draft' }) status: string;
  @Column({ nullable: true }) providerRef: string;
  @Column({ nullable: true, type: 'text' }) failureReason: string;
  @Column({ nullable: true }) submittedAt: Date;
  @Column({ nullable: true }) completedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'diaspora', name: 'fx_rate_cache' })
@Index(['fromCurrency', 'toCurrency', 'provider'], { unique: true })
export class FxRateCache {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 3 }) fromCurrency: string;
  @Column({ length: 3 }) toCurrency: string;
  @Column({ type: 'numeric', precision: 16, scale: 8 }) rate: number;
  @Column({ nullable: true, type: 'numeric', precision: 16, scale: 8 }) bid: number;
  @Column({ nullable: true, type: 'numeric', precision: 16, scale: 8 }) ask: number;
  @Column() provider: string;
  @CreateDateColumn() fetchedAt: Date;
  @Column() expiresAt: Date;
}

@Entity({ schema: 'diaspora', name: 'saved_recipients' })
@Index(['userId'])
export class DiasporaSavedRecipient {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() name: string;
  @Column({ nullable: true }) bankName: string;
  @Column({ nullable: true }) swift: string;
  @Column({ nullable: true, select: false }) accountNumberEnc: string;
  @Column({ nullable: true }) accountMasked: string;
  @Column({ nullable: true, length: 3 }) currency: string;
  @Column({ type: 'jsonb', nullable: true }) meta: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// IoT SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'iot', name: 'devices' })
@Index(['propertyId'])
@Index(['status'], { where: "status IN ('online','fault')" })
export class IoTDevice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) deviceId: string;
  @Column() propertyId: string;
  @Column() agencyId: string;
  @Column() deviceType: string;
  @Column({ nullable: true }) manufacturer: string;
  @Column({ nullable: true }) model: string;
  @Column({ nullable: true }) firmwareVersion: string;
  @Column({ default: 'mqtt' }) protocol: string;
  @Column({ nullable: true }) location: string;
  @Column({ default: 'online' }) status: string;
  @Column({ nullable: true }) lastSeenAt: Date;
  @Column({ nullable: true }) lastReadingAt: Date;
  @Column({ nullable: true, type: 'smallint' }) batteryPct: number;
  @Column({ nullable: true, type: 'smallint' }) signalStrength: number;
  @Column({ type: 'jsonb', default: '{}' }) config: Record<string, any>;
  @Column({ nullable: true }) commissionedBy: string;
  @CreateDateColumn() installedAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => MaintenancePrediction, p => p.device) predictions: MaintenancePrediction[];
}

@Entity({ schema: 'iot', name: 'telemetry' })
@Index(['deviceId'])
export class IoTTelemetry {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() deviceId: string;
  @Column() propertyId: string;
  @Column({ type: 'timestamptz', default: () => 'NOW()' }) ts: Date;
  @Column() metric: string;
  @Column({ type: 'numeric', precision: 14, scale: 4 }) value: number;
  @Column() unit: string;
  @Column({ nullable: true, type: 'smallint', default: 100 }) quality: number;
  @Column({ nullable: true, type: 'jsonb' }) metadata: any;
}

@Entity({ schema: 'iot', name: 'maintenance_predictions' })
@Index(['propertyId'])
@Index(['urgency'], { where: "urgency IN ('emergency','urgent') AND acknowledged = FALSE" })
export class MaintenancePrediction {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() deviceId: string;
  @Column() propertyId: string;
  @Column() predictionType: string;
  @Column({ type: 'numeric', precision: 5, scale: 4 }) failureProbability: number;
  @Column({ nullable: true }) predictedFailureAt: Date;
  @Column({ nullable: true, type: 'numeric', precision: 5, scale: 4 }) confidence: number;
  @Column({ type: 'jsonb', default: '[]' }) signals: any[];
  @Column({ type: 'text' }) recommendedAction: string;
  @Column({ default: 'normal' }) urgency: string;
  @Column({ nullable: true }) jobId: string;
  @Column({ default: false }) acknowledged: boolean;
  @Column({ nullable: true }) acknowledgedBy: string;
  @Column({ nullable: true }) acknowledgedAt: Date;
  @Column({ nullable: true }) outcome: string;
  @Column({ default: '1.0.0' }) modelVersion: string;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => IoTDevice, d => d.predictions) @JoinColumn({ name: 'deviceId', referencedColumnName: 'deviceId' }) device: IoTDevice;
}

// ════════════════════════════════════════════════════════════════
// AI TRAINING SCHEMA — Token Usage (durable persistence)
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'ai_training', name: 'token_usage' })
@Index(['service', 'createdAt'])
@Index(['deployment', 'createdAt'])
export class TokenUsage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 50 }) service: string;        // 'chat' | 'embedding' | 'vision' | 'rag'
  @Column({ length: 100 }) deployment: string;     // Azure deployment name
  @Column({ type: 'int' }) tokensUsed: number;
  @Column({ type: 'int', default: 0 }) cachedTokens: number;
  @Column({ type: 'decimal', precision: 12, scale: 6, nullable: true }) costUsd: number;
  @Column({ nullable: true }) modelVersion: string;
  @Column({ nullable: true, type: 'jsonb' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// PROPERTY ALERTS SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'property_alerts' })
@Index(['userId', 'isActive'])
@Index(['agencyId'])
export class PropertyAlert {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column({ length: 30 }) alertType: string;
  @Column({ default: 'instant' }) frequency: string;
  @Column({ type: 'jsonb', nullable: true }) filters: Record<string, any>;
  @Column({ nullable: true }) propertyId: string;
  @Column({ default: true }) isActive: boolean;
  @Column({ nullable: true }) lastTriggeredAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'kiki', name: 'property_alert_events' })
@Index(['alertId'])
@Index(['userId', 'readAt'])
export class PropertyAlertEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() alertId: string;
  @Column() userId: string;
  @Column() propertyId: string;
  @Column({ length: 30 }) alertType: string;
  @Column({ type: 'text' }) message: string;
  @Column({ type: 'text', nullable: true }) oldValue: string;
  @Column({ type: 'text', nullable: true }) newValue: string;
  @CreateDateColumn() triggeredAt: Date;
  @Column({ nullable: true }) readAt: Date;
}

// ════════════════════════════════════════════════════════════════
// DEPOSIT PROTECTION SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'compliance', name: 'deposit_protections' })
@Index(['agencyId'])
@Index(['tenancyId'])
@Index(['depositReference'])
export class DepositProtection {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenancyId: string;
  @Column({ nullable: true }) tenantId: string;
  @Column() tenantName: string;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) amount: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column({ nullable: true }) scheme: string;
  @Column({ nullable: true }) depositReference: string;
  @Column({ nullable: true }) certificateUrl: string;
  @Column({ nullable: true }) protectedAt: Date;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) schemeResponse: string;
  @Column({ nullable: true }) repaymentStatus: string;
  @Column({ nullable: true }) repaymentAmount: number;
  @Column({ nullable: true }) repaidAt: Date;
  @Column({ nullable: true }) disputeStatus: string;
  @Column({ type: 'text', nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// BUILDING SAFETY ACT SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'compliance', name: 'building_safety_registrations' })
@Index(['agencyId'])
@Index(['propertyId'])
export class BuildingSafetyRegistration {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() buildingName: string;
  @Column({ nullable: true }) buildingAddress: string;
  @Column({ nullable: true }) buildingHeight: string;
  @Column({ nullable: true }) buildingStories: number;
  @Column({ nullable: true }) buildingUse: string;
  @Column({ nullable: true }) registrationNumber: string;
  @Column({ nullable: true }) registrationStatus: string;
  @Column({ nullable: true }) registeredAt: Date;
  @Column({ nullable: true }) nextAssessmentDate: Date;
  @Column({ type: 'jsonb', nullable: true }) safetyAssessments: Record<string, unknown>;
  @Column({ type: 'jsonb', nullable: true }) fireRiskAssessment: Record<string, unknown>;
  @Column({ type: 'jsonb', nullable: true }) complianceDocuments: Record<string, unknown>;
  @Column({ nullable: true }) responsiblePerson: string;
  @Column({ nullable: true }) responsiblePersonEmail: string;
  @Column({ nullable: true }) accountablePerson: string;
  @Column({ nullable: true }) principalContractor: string;
  @Column({ nullable: true }) completionCertificate: string;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// RIGHT TO RENT SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'compliance', name: 'right_to_rent_checks' })
@Index(['agencyId'])
@Index(['tenantId'])
export class RightToRentCheck {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenantId: string;
  @Column() tenantName: string;
  @Column({ nullable: true }) shareCode: string;
  @Column({ nullable: true }) documentType: string;
  @Column({ nullable: true }) documentUrl: string;
  @Column({ nullable: true }) checkType: string;
  @Column({ nullable: true }) result: string;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) expiryDate: Date;
  @Column({ nullable: true }) checkedAt: Date;
  @Column({ nullable: true }) checkedById: string;
  @Column({ nullable: true }) notes: string;
  @Column({ type: 'jsonb', nullable: true }) documentAnalysis: Record<string, unknown>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// RENT COLLECTION SCHEMA (GoCardless)
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'rent_mandates' })
@Index(['agencyId'])
@Index(['tenancyId'])
export class RentCollectionMandate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenancyId: string;
  @Column({ nullable: true }) tenantId: string;
  @Column() tenantName: string;
  @Column() tenantEmail: string;
  @Column({ nullable: true }) mandateId: string;
  @Column({ nullable: true }) redirectUrl: string;
  @Column({ nullable: true }) status: string;
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 }) maxAmount: number;
  @Column({ nullable: true }) reference: string;
  @Column({ nullable: true }) scheme: string;
  @Column({ nullable: true }) nextCollectionDate: Date;
  @Column({ nullable: true }) cancelledAt: Date;
  @Column({ length: 255, nullable: true }) failureReason: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'kiki', name: 'rent_collections' })
@Index(['agencyId'])
@Index(['mandateId'])
export class RentCollectionPayment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() mandateId: string;
  @Column() tenancyId: string;
  @Column({ nullable: true }) paymentId: string;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) amount: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column() dueDate: Date;
  @Column({ nullable: true }) collectedAt: Date;
  @Column({ default: 'pending' }) status: string;
  @Column({ length: 255, nullable: true }) failureReason: string;
  @Column({ nullable: true }) chargeDate: Date;
  @Column({ type: 'int', nullable: true }) retryCount: number;
  @Column({ nullable: true }) nextRetryDate: Date;
  @Column({ nullable: true }) invoiceId: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// KIKI CHAT SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'chat_sessions' })
@Index(['userId'])
@Index(['agencyId'])
@Index(['tenantId'])
export class KikiChatSession {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) tenantId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ length: 30 }) role: string;
  @Column({ default: 'active' }) status: string;
  @Column({ type: 'int', default: 0 }) messageCount: number;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// VIRTUAL STAGING SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'vision', name: 'virtual_staging' })
@Index(['agencyId'])
@Index(['propertyId'])
export class VirtualStaging {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() mediaId: string;
  @Column() originalImageUrl: string;
  @Column({ nullable: true }) stagedImageUrl: string;
  @Column({ nullable: true }) stagedImageKey: string;
  @Column({ length: 30 }) roomType: string;
  @Column({ length: 30 }) style: string;
  @Column({ type: 'text', nullable: true }) aiDescription: string;
  @Column({ type: 'text', nullable: true }) revisedPrompt: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) errorMessage: string;
  @Column() requestedById: string;
  @Column({ nullable: true }) completedAt: Date;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// LEASE PARSER SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'compliance', name: 'parsed_leases' })
@Index(['agencyId'])
@Index(['propertyId'])
export class ParsedLease {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column() fileUrl: string;
  @Column({ nullable: true }) fileName: string;
  @Column({ type: 'int', nullable: true }) fileSizeBytes: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) rentAmount: number;
  @Column({ nullable: true }) rentFrequency: string;
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) depositAmount: number;
  @Column({ nullable: true }) depositScheme: string;
  @Column({ type: 'int', nullable: true }) termMonths: number;
  @Column({ nullable: true }) startDate: string;
  @Column({ nullable: true }) endDate: string;
  @Column({ nullable: true }) breakClauseDate: string;
  @Column({ type: 'int', nullable: true }) breakClauseNoticeMonths: number;
  @Column({ nullable: true }) landlordName: string;
  @Column({ type: 'jsonb', nullable: true }) tenantNames: string[];
  @Column({ type: 'jsonb', nullable: true }) specialClauses: string[];
  @Column({ type: 'text', nullable: true }) keyClausesSummary: string;
  @Column({ type: 'text', nullable: true }) rawExtraction: string;
  @Column({ type: 'decimal', precision: 5, scale: 4, default: 0 }) confidence: number;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) errorMessage: string;
  @Column() uploadedById: string;
  @Column({ nullable: true }) parsedAt: Date;
  @CreateDateColumn() createdAt: Date;
}

// ════════════════════════════════════════════════════════════════
// COMMERCIAL PROPERTY SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'commercial_properties' })
@Index(['agencyId'])
export class CommercialProperty {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) propertyType: string;
  @Column({ nullable: true }) useClass: string;
  @Column({ nullable: true }) floorArea: string;
  @Column({ type: 'int', nullable: true }) parkingSpaces: number;
  @Column({ nullable: true }) epcRating: string;
  @Column({ nullable: true }) epcExpiry: Date;
  @Column({ nullable: true }) serviceCharge: number;
  @Column({ nullable: true }) serviceChargePeriod: string;
  @Column({ nullable: true }) insuranceCost: number;
  @Column({ nullable: true }) businessRates: number;
  @Column({ nullable: true }) energyPerformance: string;
  @Column({ type: 'jsonb', nullable: true }) amenities: string[];
  @Column({ type: 'jsonb', nullable: true }) certifications: Record<string, unknown>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'crm', name: 'commercial_leases' })
@Index(['agencyId'])
@Index(['propertyId'])
export class CommercialLease {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() tenantName: string;
  @Column({ nullable: true }) tenantId: string;
  @Column({ nullable: true }) leaseType: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) rentAmount: number;
  @Column({ length: 10, default: 'yearly' }) rentFrequency: string;
  @Column({ nullable: true }) rentReviewType: string;
  @Column({ nullable: true }) rentReviewPeriod: string;
  @Column({ type: 'int', nullable: true }) termYears: number;
  @Column({ nullable: true }) startDate: Date;
  @Column({ nullable: true }) endDate: Date;
  @Column({ nullable: true }) breakDate: Date;
  @Column({ type: 'int', nullable: true }) breakNoticeMonths: number;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) securityOfTenure: string;
  @Column({ type: 'text', nullable: true }) permittedUse: string;
  @Column({ nullable: true }) serviceChargeIncluded: boolean;
  @Column({ nullable: true }) insuranceIncluded: boolean;
  @Column({ nullable: true }) depositAmount: number;
  @Column({ nullable: true }) depositScheme: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'crm', name: 'service_charges' })
@Index(['agencyId'])
@Index(['propertyId'])
export class ServiceCharge {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) leaseId: string;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) amount: number;
  @Column({ nullable: true }) period: string;
  @Column({ nullable: true }) dueDate: Date;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) status: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ type: 'jsonb', nullable: true }) breakdown: Record<string, unknown>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// SHORT-LET / HOLIDAY RENTAL SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'short_let_properties' })
@Index(['agencyId'])
@Index(['propertyId'])
export class ShortLetProperty {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) listingName: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ nullable: true }) maxGuests: number;
  @Column({ type: 'int', nullable: true }) bedrooms: number;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) nightRate: number;
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) weekRate: number;
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) cleaningFee: number;
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) depositAmount: number;
  @Column({ nullable: true }) minNights: number;
  @Column({ nullable: true }) maxNights: number;
  @Column({ nullable: true }) checkInTime: string;
  @Column({ nullable: true }) checkOutTime: string;
  @Column({ type: 'jsonb', nullable: true }) amenities: string[];
  @Column({ type: 'jsonb', nullable: true }) houseRules: string[];
  @Column({ type: 'jsonb', nullable: true }) photos: string[];
  @Column({ nullable: true }) cancellationPolicy: string;
  @Column({ default: 'active' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

@Entity({ schema: 'kiki', name: 'short_let_bookings' })
@Index(['agencyId'])
@Index(['propertyId'])
export class ShortLetBooking {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() guestName: string;
  @Column({ nullable: true }) guestEmail: string;
  @Column({ nullable: true }) guestPhone: string;
  @Column() checkIn: Date;
  @Column() checkOut: Date;
  @Column({ type: 'int' }) guests: number;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) totalAmount: number;
  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true }) depositPaid: number;
  @Column({ nullable: true }) source: string;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) confirmedAt: Date;
  @Column({ nullable: true }) cancelledAt: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// TENANT EXPERIENCE PLATFORM SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'maintenance_requests' })
@Index(['agencyId'])
@Index(['tenantId'])
@Index(['propertyId'])
export class TenantMaintenanceRequest {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenantId: string;
  @Column() propertyId: string;
  @Column() category: string;
  @Column() priority: string;
  @Column() title: string;
  @Column({ type: 'text' }) description: string;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) assignedTo: string;
  @Column({ nullable: true }) scheduledAt: Date;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true }) estimatedCost: number;
  @Column({ nullable: true }) actualCost: number;
  @Column({ type: 'text', nullable: true }) resolutionNotes: string;
  @Column({ nullable: true }) tenantRating: number;
  @Column({ type: 'text', nullable: true }) tenantFeedback: string;
  @Column({ type: 'jsonb', nullable: true }) attachments: string[];
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'tenant_documents' })
@Index(['agencyId'])
@Index(['tenantId'])
export class TenantDocument {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenantId: string;
  @Column() name: string;
  @Column() type: string;
  @Column({ nullable: true }) url: string;
  @Column({ nullable: true }) fileSize: number;
  @Column({ nullable: true }) uploadedBy: string;
  @Column({ nullable: true }) sharedWithTenant: boolean;
  @Column({ nullable: true }) viewedAt: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @Column({ name: 'deletedAt', nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'tenant_reviews' })
@Index(['agencyId'])
@Index(['tenantId'])
@Index(['propertyId'])
export class TenantReview {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenantId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ type: 'int' }) rating: number;
  @Column({ type: 'text', nullable: true }) reviewText: string;
  @Column({ nullable: true }) category: string;
  @Column({ nullable: true }) isPublished: boolean;
  @CreateDateColumn() createdAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'tenant_portal_activity' })
@Index(['agencyId'])
@Index(['tenantId'])
export class TenantPortalActivity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() tenantId: string;
  @Column() activityType: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ nullable: true }) referenceType: string;
  @Column({ nullable: true }) referenceId: string;
  @Column({ nullable: true }) metadata: string;
  @CreateDateColumn() createdAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

// ════════════════════════════════════════════════════════════════
// VISUAL WORKFLOW BUILDER SCHEMA
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'kiki', name: 'workflow_templates' })
@Index(['agencyId'])
export class WorkflowTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column({ nullable: true }) description: string;
  @Column() category: string;
  @Column({ nullable: true }) triggerType: string;
  @Column({ type: 'jsonb', nullable: true }) triggerConfig: Record<string, unknown>;
  @Column({ type: 'jsonb' }) steps: any[];
  @Column({ nullable: true }) isActive: boolean;
  @Column({ nullable: true }) version: number;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'workflow_instances' })
@Index(['agencyId'])
@Index(['templateId'])
export class WorkflowInstance {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() templateId: string;
  @Column({ nullable: true }) triggeredBy: string;
  @Column({ nullable: true }) triggerEntityType: string;
  @Column({ nullable: true }) triggerEntityId: string;
  @Column({ nullable: true }) status: string;
  @Column({ nullable: true }) currentStep: number;
  @Column({ type: 'jsonb', nullable: true }) contextData: Record<string, unknown>;
  @Column({ nullable: true }) startedAt: Date;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true }) errorMessage: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @Column({ nullable: true, type: 'timestamptz' }) deletedAt?: Date;
}

@Entity({ schema: 'kiki', name: 'workflow_execution_logs' })
@Index(['instanceId'])
export class WorkflowExecutionLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() instanceId: string;
  @Column({ type: 'int' }) stepIndex: number;
  @Column() actionType: string;
  @Column({ nullable: true }) status: string;
  @Column({ type: 'text', nullable: true }) input: string;
  @Column({ type: 'text', nullable: true }) output: string;
  @Column({ type: 'text', nullable: true }) errorMessage: string;
  @Column({ nullable: true }) executedAt: Date;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'crm', name: 'handshakes' })
@Index(['agencyId', 'status'])
export class Handshake {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() type: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) initiatorId: string;
  @Column({ nullable: true }) initiatorName: string;
  @Column({ nullable: true }) responderId: string;
  @Column({ nullable: true }) responderName: string;
  @Column({ type: 'text', nullable: true }) summary: string;
  @Column({ nullable: true }) blockchainHash: string;
  @Column({ nullable: true }) declinedReason: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// LAND REGISTRY — CORPORATE OWNERSHIP DATA (CCOD/OCOD)
// ════════════════════════════════════════════════════════════════

@Entity({ name: 'land_registry_ccod' })
@Index(['postcode'])
@Index(['titleNumber'])
@Index(['companyRegistrationNo1'])
export class CorporateOwnership {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'title_number' }) titleNumber: string;
  @Column({ nullable: true }) tenure: string;
  @Column({ name: 'property_address', type: 'text', nullable: true }) propertyAddress: string;
  @Column({ nullable: true }) district: string;
  @Column({ nullable: true }) county: string;
  @Column({ nullable: true }) region: string;
  @Column({ nullable: true }) postcode: string;
  @Column({ name: 'multiple_address_indicator', nullable: true }) multipleAddressIndicator: string;
  @Column({ name: 'price_paid', type: 'bigint', nullable: true }) pricePaid: number;
  @Column({ name: 'proprietor_name_1', type: 'text', nullable: true }) proprietorName1: string;
  @Column({ name: 'company_registration_no_1', nullable: true }) companyRegistrationNo1: string;
  @Column({ name: 'proprietorship_category_1', type: 'text', nullable: true }) proprietorshipCategory1: string;
  @Column({ name: 'proprietor_address_line_1_1', type: 'text', nullable: true }) proprietorAddressLine11: string;
  @Column({ name: 'proprietor_address_line_2_1', type: 'text', nullable: true }) proprietorAddressLine21: string;
  @Column({ name: 'proprietor_address_line_3_1', type: 'text', nullable: true }) proprietorAddressLine31: string;
  @Column({ name: 'proprietor_name_2', type: 'text', nullable: true }) proprietorName2: string;
  @Column({ name: 'company_registration_no_2', nullable: true }) companyRegistrationNo2: string;
  @Column({ name: 'proprietorship_category_2', type: 'text', nullable: true }) proprietorshipCategory2: string;
  @Column({ name: 'proprietor_address_line_1_2', type: 'text', nullable: true }) proprietorAddressLine12: string;
  @Column({ name: 'proprietor_address_line_2_2', type: 'text', nullable: true }) proprietorAddressLine22: string;
  @Column({ name: 'proprietor_address_line_3_2', type: 'text', nullable: true }) proprietorAddressLine32: string;
  @Column({ name: 'proprietor_name_3', type: 'text', nullable: true }) proprietorName3: string;
  @Column({ name: 'company_registration_no_3', nullable: true }) companyRegistrationNo3: string;
  @Column({ name: 'proprietorship_category_3', type: 'text', nullable: true }) proprietorshipCategory3: string;
  @Column({ name: 'proprietor_address_line_1_3', type: 'text', nullable: true }) proprietorAddressLine13: string;
  @Column({ name: 'proprietor_address_line_2_3', type: 'text', nullable: true }) proprietorAddressLine23: string;
  @Column({ name: 'proprietor_address_line_3_3', type: 'text', nullable: true }) proprietorAddressLine33: string;
  @Column({ name: 'proprietor_name_4', type: 'text', nullable: true }) proprietorName4: string;
  @Column({ name: 'company_registration_no_4', nullable: true }) companyRegistrationNo4: string;
  @Column({ name: 'proprietorship_category_4', type: 'text', nullable: true }) proprietorshipCategory4: string;
  @Column({ name: 'proprietor_address_line_1_4', type: 'text', nullable: true }) proprietorAddressLine14: string;
  @Column({ name: 'proprietor_address_line_2_4', type: 'text', nullable: true }) proprietorAddressLine24: string;
  @Column({ name: 'proprietor_address_line_3_4', type: 'text', nullable: true }) proprietorAddressLine34: string;
  @Column({ name: 'date_proprietor_added_1', type: 'text', nullable: true }) dateProprietorAdded1: string;
  @Column({ name: 'date_proprietor_added_2', type: 'text', nullable: true }) dateProprietorAdded2: string;
  @Column({ name: 'date_proprietor_added_3', type: 'text', nullable: true }) dateProprietorAdded3: string;
  @Column({ name: 'date_proprietor_added_4', type: 'text', nullable: true }) dateProprietorAdded4: string;
  @Column({ name: 'additional_proprietor_indicator', nullable: true }) additionalProprietorIndicator: string;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}
