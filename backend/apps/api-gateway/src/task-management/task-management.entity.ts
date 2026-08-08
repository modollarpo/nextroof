import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Tasks
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'tasks' })
@Index(['agencyId', 'status'])
@Index(['agencyId', 'assignedTo'])
@Index(['agencyId', 'dueDate'])
@Index(['agencyId', 'category'])
@Index(['assignedTo', 'status'])
export class Task {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() title: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ default: 'medium' }) priority: string; // critical | high | medium | low
  @Column({ default: 'todo' }) status: string; // todo | in_progress | in_review | done | cancelled
  @Column({ default: 'other' }) category: string; // viewing | compliance | marketing | maintenance | admin | client | legal | financial | other
  @Column({ nullable: true }) assignedTo: string;
  @Column({ nullable: true }) assignedBy: string;
  @Column({ nullable: true }) propertyId: string;
  @Column({ nullable: true }) leadId: string;
  @Column({ nullable: true }) tenancyId: string;
  @Column({ nullable: true }) contractId: string;
  @Column({ nullable: true }) dueDate: Date;
  @Column({ nullable: true }) completedAt: Date;
  @Column({ nullable: true, type: 'int' }) estimatedMinutes: number;
  @Column({ nullable: true, type: 'int' }) actualMinutes: number;
  @Column({ type: 'jsonb', default: '[]' }) tags: string[];
  @Column({ default: false }) isRecurring: boolean;
  @Column({ nullable: true }) recurrenceRule: string;
  @Column({ nullable: true }) recurrenceParentId: string;
  @Column({ type: 'jsonb', default: '[]' }) subtasks: any[];
  @Column({ type: 'jsonb', default: '[]' }) attachments: any[];
  @Column({ type: 'jsonb', default: '[]' }) comments: any[];
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;

  @OneToMany(() => TaskComment, c => c.task)
  taskComments: TaskComment[];

  @OneToMany(() => TaskActivity, a => a.task)
  taskActivities: TaskActivity[];
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Task Comments
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'task_comments' })
@Index(['taskId'])
export class TaskComment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() taskId: string;
  @Column() userId: string;
  @Column({ type: 'text' }) body: string;
  @CreateDateColumn() createdAt: Date;

  @ManyToOne(() => Task, t => t.taskComments)
  @JoinColumn({ name: 'taskId' })
  task: Task;
}

// ════════════════════════════════════════════════════════════════
// CRM SCHEMA — Task Activity
// ════════════════════════════════════════════════════════════════

@Entity({ schema: 'crm', name: 'task_activities' })
@Index(['taskId'])
export class TaskActivity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() taskId: string;
  @Column() userId: string;
  @Column() action: string; // created | assigned | status_changed | priority_changed | commented | completed | reopened
  @Column({ nullable: true }) previousValue: string;
  @Column({ nullable: true }) newValue: string;
  @CreateDateColumn() createdAt: Date;

  @ManyToOne(() => Task, t => t.taskActivities)
  @JoinColumn({ name: 'taskId' })
  task: Task;
}
