import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index, ManyToOne, OneToMany, JoinColumn,
} from 'typeorm';
import { Lead } from '../common/entities/entities';

@Entity({ schema: 'crm', name: 'lead_flow_rules' })
@Index(['agencyId', 'isActive'])
@Index(['agencyId', 'priority'])
export class LeadFlowRule {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() name: string;
  @Column({ type: 'int', default: 1 }) priority: number;
  @Column({ default: true }) isActive: boolean;
  @Column({ type: 'jsonb', default: '{}' }) conditions: Record<string, any>;
  @Column({ type: 'jsonb', default: '{}' }) actions: Record<string, any>;
  @Column({ nullable: true }) createdBy: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
  @OneToMany(() => LeadFlowExecution, e => e.rule) executions: LeadFlowExecution[];
}

@Entity({ schema: 'crm', name: 'lead_flow_executions' })
@Index(['ruleId', 'matchedAt'])
@Index(['leadId'])
@Index(['slaMet'])
export class LeadFlowExecution {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() ruleId: string;
  @Column() leadId: string;
  @Column({ type: 'timestamptz', default: () => 'NOW()' }) matchedAt: Date;
  @Column({ type: 'jsonb', default: '[]' }) actionsApplied: any[];
  @Column({ type: 'int', nullable: true }) responseTimeMs: number;
  @Column({ default: true }) slaMet: boolean;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => LeadFlowRule, r => r.executions) @JoinColumn({ name: 'ruleId' }) rule: LeadFlowRule;
}

@Entity({ schema: 'crm', name: 'lead_flow_assignments' })
@Index(['leadId'])
@Index(['agentId', 'slaStatus'])
export class LeadFlowAssignment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() leadId: string;
  @Column() agentId: string;
  @Column({ type: 'timestamptz', default: () => 'NOW()' }) assignedAt: Date;
  @Column({ nullable: true }) acceptedAt: Date;
  @Column({ type: 'int', nullable: true }) responseTimeMs: number;
  @Column({ type: 'timestamptz' }) slaDeadline: Date;
  @Column({ default: 'pending' }) slaStatus: string;
  @Column({ type: 'int', default: 0 }) escalationLevel: number;
  @Column({ nullable: true, type: 'text' }) notes: string;
  @CreateDateColumn() createdAt: Date;
  @ManyToOne(() => Lead, { nullable: true }) @JoinColumn({ name: 'leadId' }) lead: Lead;
}

@Entity({ schema: 'crm', name: 'lead_flow_auto_responses' })
@Index(['leadId'])
@Index(['leadId', 'channel'])
export class LeadFlowAutoResponse {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() leadId: string;
  @Column() channel: string;
  @Column({ nullable: true }) subject: string;
  @Column({ type: 'text' }) body: string;
  @Column({ type: 'timestamptz', default: () => 'NOW()' }) sentAt: Date;
  @Column({ default: true }) aiGenerated: boolean;
  @Column({ nullable: true }) templateId: string;
  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
}

@Entity({ schema: 'crm', name: 'lead_flow_sla_configs' })
@Index(['agencyId'], { unique: true })
export class LeadFlowSlaConfig {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column({ type: 'int', default: 15 }) responseTimeMinutes: number;
  @Column({ type: 'int', default: 30 }) escalationTimeMinutes: number;
  @Column({ type: 'int', default: 3 }) maxEscalations: number;
  @Column({ default: true }) isActive: boolean;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
