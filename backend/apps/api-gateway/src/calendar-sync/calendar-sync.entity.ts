import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';

// ════════════════════════════════════════════════════════════════
// AUTH SCHEMA — Calendar Connection
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'auth', name: 'calendar_connections' })
@Index(['userId', 'provider'])
export class CalendarConnection {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() provider: string; // google | outlook | caldav | apple
  @Column({ type: 'text', select: false }) accessToken: string;
  @Column({ type: 'text', nullable: true, select: false }) refreshToken: string;
  @Column({ nullable: true }) tokenExpiry: Date;
  @Column({ nullable: true }) calendarId: string;
  @Column({ nullable: true }) calendarName: string;
  @Column({ nullable: true }) syncToken: string;
  @Column({ nullable: true }) lastSyncedAt: Date;
  @Column({ default: true }) isActive: boolean;
  @Column({ default: 'bidirectional' }) syncDirection: string; // pull | push | bidirectional
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Calendar Events
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'calendar_events' })
@Index(['userId', 'startTime'])
@Index(['agencyId', 'startTime'])
@Index(['externalId'])
export class CalendarEvent {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: string;
  @Column() agencyId: string;
  @Column({ nullable: true }) externalId: string;
  @Column({ nullable: true }) calendarConnectionId: string;
  @Column() title: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ nullable: true }) location: string;
  @Column({ type: 'timestamptz' }) startTime: Date;
  @Column({ type: 'timestamptz' }) endTime: Date;
  @Column({ default: false }) allDay: boolean;
  @Column({ default: 'other' }) eventType: string; // viewing | inspection | meeting | deadline | task | reminder | other
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) leadId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ default: 'confirmed' }) status: string; // confirmed | tentative | cancelled
  @Column({ nullable: true }) recurrenceRule: string;
  @Column({ nullable: true, type: 'int' }) reminderMinutes: number;
  @Column({ type: 'jsonb', default: '[]' }) attendees: any[];
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;

  @ManyToOne(() => CalendarConnection, { nullable: true })
  @JoinColumn({ name: 'calendarConnectionId' })
  connection: CalendarConnection;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Sync Logs
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'calendar_sync_logs' })
@Index(['connectionId'])
@Index(['syncedAt'])
export class CalendarSyncLog {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ nullable: true }) connectionId: string;
  @Column() direction: string; // inbound | outbound
  @Column({ type: 'int', default: 0 }) eventsSynced: number;
  @Column({ type: 'int', default: 0 }) eventsFailed: number;
  @Column({ type: 'jsonb', default: '[]' }) errors: any[];
  @Column({ nullable: true, type: 'int' }) duration: number; // ms
  @Column() syncedAt: Date;

  @ManyToOne(() => CalendarConnection, { nullable: true })
  @JoinColumn({ name: 'connectionId' })
  connection: CalendarConnection;
}
