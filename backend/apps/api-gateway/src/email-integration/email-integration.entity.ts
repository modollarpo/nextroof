import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';

// ════════════════════════════════════════════════════════════════
// AUTH SCHEMA — Email Connection
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'auth', name: 'email_connections' })
@Index(['userId', 'provider'])
export class EmailConnection {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() agencyId: string;
  @Column() provider: string; // gmail | outlook | imap | exchange
  @Column() email: string;
  @Column({ type: 'text', select: false }) accessToken: string;
  @Column({ type: 'text', nullable: true, select: false }) refreshToken: string;
  @Column({ nullable: true }) tokenExpiry: Date;
  @Column({ nullable: true }) imapHost: string;
  @Column({ nullable: true, type: 'int' }) imapPort: number;
  @Column({ nullable: true }) smtpHost: string;
  @Column({ nullable: true, type: 'int' }) smtpPort: number;
  @Column({ default: true }) syncEnabled: boolean;
  @Column({ nullable: true }) lastSyncedAt: Date;
  @Column({ type: 'jsonb', default: '{}' }) syncState: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Email Messages
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'email_messages' })
@Index(['connectionId', 'externalId'], { unique: true })
@Index(['agencyId', 'receivedAt'])
@Index(['threadId'])
@Index(['leadId'])
@Index(['clientId'])
export class EmailMessage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() connectionId: string;
  @Column() agencyId: string;
  @Column() externalId: string;
  @Column({ nullable: true }) threadId: string;
  @Column() direction: string; // inbound | outbound
  @Column() from: string;
  @Column({ type: 'jsonb', default: '[]' }) to: any[];
  @Column({ type: 'jsonb', default: '[]' }) cc: any[];
  @Column() subject: string;
  @Column({ type: 'text' }) body: string;
  @Column({ type: 'text', nullable: true }) bodyHtml: string;
  @Column({ nullable: true }) receivedAt: Date;
  @Column({ nullable: true }) sentAt: Date;
  @Column({ default: false }) isRead: boolean;
  @Column({ default: false }) isStarred: boolean;
  @Column({ default: false }) hasAttachments: boolean;
  @Column({ type: 'jsonb', default: '[]' }) attachments: any[];
  @Column({ default: 'general' }) category: string; // lead | viewing | offer | maintenance | compliance | marketing | general
  @Column({ nullable: true }) leadId: string;
  @Column({ nullable: true }) clientId: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) conversationId: string;
  @Column({ type: 'text', nullable: true }) aiSummary: string;
  @Column({ nullable: true }) aiCategory: string;
  @CreateDateColumn() createdAt: Date;

  @ManyToOne(() => EmailConnection)
  @JoinColumn({ name: 'connectionId' })
  connection: EmailConnection;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Email Templates
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'email_templates' })
@Index(['agencyId', 'category'])
export class EmailTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column() category: string; // lead | viewing | offer | maintenance | compliance | marketing | general
  @Column() subject: string;
  @Column({ type: 'text' }) bodyHtml: string;
  @Column({ type: 'text', nullable: true }) bodyText: string;
  @Column({ type: 'jsonb', default: '[]' }) variables: string[];
  @Column({ default: true }) isActive: boolean;
  @Column({ default: 0 }) usageCount: number;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Email Threads
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'email_threads' })
@Index(['agencyId', 'lastMessageAt'])
@Index(['leadId'])
@Index(['clientId'])
@Index(['propertyId'])
export class EmailThread {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() subject: string;
  @Column({ type: 'jsonb', default: '[]' }) participants: any[];
  @Column({ nullable: true }) lastMessageAt: Date;
  @Column({ type: 'int', default: 0 }) messageCount: number;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) leadId: string;
  @Column({ nullable: true }) clientId: string;
  @Column({ default: 'general' }) category: string;
  @Column({ default: false }) isArchived: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
