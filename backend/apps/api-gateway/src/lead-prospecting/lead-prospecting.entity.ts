import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index, ManyToOne, OneToMany, JoinColumn,
} from 'typeorm';
import { Property } from '../common/entities/entities';

@Entity({ schema: 'crm', name: 'prospecting_lists' })
@Index(['agencyId', 'agentId'])
@Index(['agencyId', 'status'])
export class ProspectingList {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() agentId: string;
  @Column() name: string;
  @Column({ nullable: true, type: 'text' }) description: string;
  @Column() targetArea: string;
  @Column({ type: 'decimal', precision: 18, scale: 2, nullable: true }) minPropertyValue: number;
  @Column({ type: 'decimal', precision: 18, scale: 2, nullable: true }) maxPropertyValue: number;
  @Column({ type: 'jsonb', default: '[]' }) propertyTypes: string[];
  @Column({ default: 'draft' }) status: string;
  @Column({ type: 'int', default: 0 }) totalProperties: number;
  @Column({ type: 'int', default: 0 }) matchedProperties: number;
  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true }) estimatedConversionRate: number;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => ProspectingTarget, t => t.list) targets: ProspectingTarget[];
}

@Entity({ schema: 'crm', name: 'prospecting_targets' })
@Index(['listId', 'outreachStatus'])
@Index(['listId', 'matchScore'])
@Index(['propertyId'])
export class ProspectingTarget {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() listId: string;
  @Column() propertyId: string;
  @Column({ nullable: true }) sellerName: string;
  @Column({ nullable: true }) sellerPhone: string;
  @Column({ nullable: true }) sellerEmail: string;
  @Column({ type: 'int', default: 0 }) matchScore: number;
  @Column({ type: 'jsonb', default: '[]' }) matchReasons: string[];
  @Column({ type: 'decimal', precision: 18, scale: 2, nullable: true }) estimatedValue: number;
  @Column({ type: 'decimal', precision: 18, scale: 2, nullable: true }) estimatedFee: number;
  @Column({ default: 'not_contacted' }) outreachStatus: string;
  @Column({ nullable: true }) outreachChannel: string;
  @Column({ nullable: true }) lastContactedAt: Date;
  @Column({ type: 'int', default: 0 }) contactAttempts: number;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @ManyToOne(() => ProspectingList, l => l.targets) @JoinColumn({ name: 'listId' }) list: ProspectingList;
  @ManyToOne(() => Property, { nullable: true }) @JoinColumn({ name: 'propertyId' }) property: Property;
  @OneToMany(() => ProspectingOutreach, o => o.target) outreachHistory: ProspectingOutreach[];
}

@Entity({ schema: 'crm', name: 'prospecting_outreach' })
@Index(['targetId', 'channel'])
@Index(['targetId', 'sentAt'])
export class ProspectingOutreach {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() targetId: string;
  @Column() channel: string;
  @Column() direction: string;
  @Column({ nullable: true }) subject: string;
  @Column({ type: 'text' }) body: string;
  @Column({ default: false }) aiGenerated: boolean;
  @Column({ nullable: true }) sentAt: Date;
  @Column({ nullable: true }) deliveredAt: Date;
  @Column({ nullable: true }) openedAt: Date;
  @Column({ nullable: true }) respondedAt: Date;
  @Column({ nullable: true }) templateId: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => ProspectingTarget, t => t.outreachHistory) @JoinColumn({ name: 'targetId' }) target: ProspectingTarget;
}
