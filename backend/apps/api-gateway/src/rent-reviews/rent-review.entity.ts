import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

@Entity('rent_reviews')
@Index(['tenancyId', 'status'])
@Index(['landlordId', 'status'])
@Index(['tenantId', 'status'])
@Index(['propertyId'])
@Index(['agencyId', 'status'])
@Index(['effectiveDate'])
export class RentReview {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'tenancy_id' }) tenancyId: string;
  @Column({ name: 'landlord_id' }) landlordId: string;
  @Column({ name: 'tenant_id' }) tenantId: string;
  @Column({ name: 'property_id' }) propertyId: string;
  @Column({ name: 'agency_id' }) agencyId: string;

  @Column({ type: 'varchar' }) reviewType: 'periodic' | 'market' | 'tenant_initiated' | 'landlord_initiated';
  @Column({ type: 'varchar', default: 'scheduled' }) status: 'scheduled' | 'in_progress' | 'proposed' | 'agreed' | 'disputed' | 'completed';

  @Column({ name: 'current_rent', type: 'decimal', precision: 18, scale: 4 }) currentRent: number;
  @Column({ name: 'proposed_rent', type: 'decimal', precision: 18, scale: 4, nullable: true }) proposedRent: number;
  @Column({ name: 'proposed_increase_pct', type: 'decimal', precision: 6, scale: 2, nullable: true }) proposedIncreasePct: number;
  @Column({ name: 'proposed_increase_amount', type: 'decimal', precision: 18, scale: 4, nullable: true }) proposedIncreaseAmount: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;

  @Column({ name: 'market_rent_estimate', type: 'decimal', precision: 18, scale: 4, nullable: true }) marketRentEstimate: number;
  @Column({ name: 'market_rent_source', nullable: true }) marketRentSource: string;

  @Column({ name: 'effective_date', nullable: true }) effectiveDate: Date;
  @Column({ name: 'response_deadline', nullable: true }) responseDeadline: Date;
  @Column({ name: 'landlord_notice_date', nullable: true }) landlordNoticeDate: Date;
  @Column({ name: 'tenant_notice_date', nullable: true }) tenantNoticeDate: Date;
  @Column({ name: 'region_code', length: 2, default: 'GB' }) regionCode: string;

  @Column({ type: 'text', nullable: true }) notes: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;

  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}

@Entity('rent_review_comparables')
@Index(['reviewId'])
@Index(['propertyId'])
export class RentReviewComparable {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'review_id' }) reviewId: string;
  @Column({ name: 'property_id', nullable: true }) propertyId: string;
  @Column({ type: 'text', nullable: true }) address: string;
  @Column({ type: 'smallint', nullable: true }) bedrooms: number;
  @Column({ type: 'smallint', nullable: true }) bathrooms: number;
  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true }) sqm: number;
  @Column({ name: 'rent_amount', type: 'decimal', precision: 18, scale: 4 }) rentAmount: number;
  @Column({ name: 'rent_per_sqm', type: 'decimal', precision: 10, scale: 4, nullable: true }) rentPerSqm: number;
  @Column({ name: 'distance_meters', type: 'int', nullable: true }) distanceMeters: number;
  @Column({ type: 'varchar', nullable: true }) source: string;
  @Column({ name: 'fetched_at', type: 'timestamptz', default: () => 'NOW()' }) fetchedAt: Date;
}

@Entity('rent_review_history')
@Index(['reviewId'])
@Index(['reviewId', 'performedAt'])
export class RentReviewHistory {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'review_id' }) reviewId: string;
  @Column({ type: 'varchar' }) action: string;
  @Column({ name: 'previous_value', type: 'text', nullable: true }) previousValue: string;
  @Column({ name: 'new_value', type: 'text', nullable: true }) newValue: string;
  @Column({ name: 'performed_by', nullable: true }) performedBy: string;
  @Column({ name: 'performed_at', type: 'timestamptz', default: () => 'NOW()' }) performedAt: Date;
  @Column({ type: 'text', nullable: true }) notes: string;
}

@Entity('rent_review_notices')
@Index(['reviewId'])
@Index(['tenantId'])
@Index(['landlordId'])
@Index(['status'])
export class RentReviewNotice {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'review_id' }) reviewId: string;
  @Column({ name: 'notice_type', type: 'varchar' }) noticeType: 'section_13' | 'section_13_counter' | 'market_rent_proposal';
  @Column({ name: 'served_by' }) servedBy: string;
  @Column({ name: 'served_at', type: 'timestamptz', nullable: true }) servedAt: Date;
  @Column({ name: 'valid_until', nullable: true }) validUntil: Date;
  @Column({ name: 'tenant_id' }) tenantId: string;
  @Column({ name: 'landlord_id' }) landlordId: string;
  @Column({ name: 'property_id' }) propertyId: string;
  @Column({ type: 'varchar', default: 'draft' }) status: 'draft' | 'served' | 'accepted' | 'countered' | 'expired' | 'referred_to_ttar';
  @Column({ name: 'notice_content', type: 'text', nullable: true }) noticeContent: string;
  @Column({ name: 'delivery_method', nullable: true }) deliveryMethod: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
}
