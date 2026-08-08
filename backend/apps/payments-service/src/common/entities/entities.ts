import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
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
  @OneToMany(() => User, u => u.agency) users: User[];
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
  @ManyToOne(() => Agency, a => a.users) @JoinColumn({ name: 'agencyId' }) agency: Agency;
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
  @Column() landlordId: string;
  @Column({ nullable: true }) contractId: string;
  @Column() startDate: Date;
  @Column({ nullable: true }) endDate: Date;
  @Column({ type: 'decimal', precision: 18, scale: 4 }) monthlyRent: number;
  @Column({ length: 3 }) currency: string;
  @Column({ type: 'decimal', precision: 18, scale: 4 }) depositAmount: number;
  @Column({ nullable: true }) depositScheme: string;
  @Column({ default: false }) depositPaid: boolean;
  @Column({ default: false }) depositProtected: boolean;
  @Column() rentFrequency: string;
  @Column() rentDueDay: number;
  @Column({ default: 'pending' }) status: string;
  @Column() regionCode: string;
  @Column({ nullable: true }) activatedAt: Date;
  @Column({ nullable: true }) endedAt: Date;
  @Column({ nullable: true }) endReason: string;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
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
  @Column() dueDate: Date;
  @Column({ type: 'decimal', precision: 18, scale: 4 }) amount: number;
  @Column({ length: 3 }) currency: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ nullable: true }) periodLabel: string;
  @Column({ nullable: true }) paidAt: Date;
  @Column({ nullable: true }) transactionId: string;
  @Column({ nullable: true, type: 'int' }) daysLate: number;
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
@Index(['fromCurrency', 'toCurrency'])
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
