import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

// ── MarketingCampaign ────────────────────────────────────────
@Entity({ schema: 'crm', name: 'marketing_campaigns' })
@Index(['agencyId', 'status'])
@Index(['agencyId', 'campaignType'])
@Index(['propertyId'])
export class MarketingCampaign {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column() name: string;
  @Column({
    type: 'enum',
    enum: ['portal_syndication', 'social_media', 'email_blast', 'featured_listing', 'brochure'],
  })
  campaignType: string;
  @Column({
    type: 'enum',
    enum: ['draft', 'scheduled', 'running', 'paused', 'completed'],
    default: 'draft',
  })
  status: string;
  @Column({ type: 'jsonb', default: '[]' }) channels: string[];
  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true }) budget: number;
  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 }) budgetSpent: number;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column({ type: 'jsonb', default: '{}' }) targetAudience: Record<string, any>;
  @Column({ type: 'timestamptz', nullable: true }) startDate: Date;
  @Column({ type: 'timestamptz', nullable: true }) endDate: Date;
  @Column({ type: 'int', default: 0 }) impressions: number;
  @Column({ type: 'int', default: 0 }) clicks: number;
  @Column({ type: 'int', default: 0 }) enquiries: number;
  @Column({ type: 'int', default: 0 }) conversionCount: number;
  @Column({ type: 'jsonb', default: '{}' }) aiGeneratedContent: Record<string, any>;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @Column({ nullable: true }) createdBy: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── MarketingChannel ─────────────────────────────────────────
@Entity({ schema: 'crm', name: 'marketing_channels' })
@Index(['agencyId', 'channelType'])
@Index(['agencyId', 'isActive'])
export class MarketingChannel {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({
    type: 'enum',
    enum: ['rightmove', 'zoopla', 'onthemarket', 'facebook', 'instagram', 'google', 'linkedin', 'email', 'sms'],
  })
  channelType: string;
  @Column({ nullable: true }) channelId: string;
  @Column({ type: 'jsonb', default: '{}' }) config: Record<string, any>;
  @Column({ default: true }) isActive: boolean;
  @Column({ type: 'timestamptz', nullable: true }) lastPostedAt: Date;
  @Column({ type: 'int', default: 0 }) totalPosts: number;
  @Column({ type: 'int', default: 0 }) totalImpressions: number;
  @CreateDateColumn() createdAt: Date;
}

// ── PropertyListing ──────────────────────────────────────────
@Entity({ schema: 'crm', name: 'property_listings' })
@Index(['propertyId', 'channelType'])
@Index(['propertyId', 'status'])
export class PropertyListing {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() channelType: string;
  @Column({ nullable: true }) externalId: string;
  @Column({ type: 'text', nullable: true }) externalUrl: string;
  @Column({
    type: 'enum',
    enum: ['active', 'paused', 'expired', 'removed'],
    default: 'active',
  })
  status: string;
  @Column({ type: 'timestamptz', nullable: true }) syncedAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) expiresAt: Date;
  @Column({ type: 'int', default: 0 }) impressions: number;
  @Column({ type: 'int', default: 0 }) clicks: number;
  @Column({ type: 'int', default: 0 }) enquiries: number;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ── SocialPost ───────────────────────────────────────────────
@Entity({ schema: 'crm', name: 'social_posts' })
@Index(['agencyId', 'status'])
@Index(['propertyId'])
@Index(['campaignId'])
export class SocialPost {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) campaignId: string;
  @Column() channelType: string;
  @Column({ type: 'text' }) content: string;
  @Column({ type: 'jsonb', default: '[]' }) mediaUrls: string[];
  @Column({ type: 'timestamptz', nullable: true }) scheduledAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) postedAt: Date;
  @Column({
    type: 'enum',
    enum: ['draft', 'scheduled', 'posted', 'failed'],
    default: 'draft',
  })
  status: string;
  @Column({ nullable: true }) externalPostId: string;
  @Column({ type: 'jsonb', default: '{}' }) engagement: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}

// ── EmailCampaign ────────────────────────────────────────────
@Entity({ schema: 'crm', name: 'email_campaigns' })
@Index(['agencyId', 'status'])
@Index(['campaignId'])
export class EmailCampaign {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) campaignId: string;
  @Column() name: string;
  @Column({ type: 'text' }) subject: string;
  @Column({ type: 'text' }) bodyHtml: string;
  @Column({ type: 'int', default: 0 }) recipientCount: number;
  @Column({ type: 'int', default: 0 }) sentCount: number;
  @Column({ type: 'int', default: 0 }) openCount: number;
  @Column({ type: 'int', default: 0 }) clickCount: number;
  @Column({ type: 'int', default: 0 }) bounceCount: number;
  @Column({ type: 'int', default: 0 }) unsubscribeCount: number;
  @Column({ type: 'timestamptz', nullable: true }) scheduledAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) sentAt: Date;
  @Column({
    type: 'enum',
    enum: ['draft', 'scheduled', 'sending', 'sent', 'failed'],
    default: 'draft',
  })
  status: string;
  @CreateDateColumn() createdAt: Date;
}
