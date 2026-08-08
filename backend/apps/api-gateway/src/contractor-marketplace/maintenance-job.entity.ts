import {
  Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

export type JobPriority = 'emergency' | 'urgent' | 'scheduled';
export type JobStatus = 'open' | 'quoted' | 'accepted' | 'in_progress' | 'completed' | 'invoiced';

export interface ContractorQuote {
  id: string;
  jobId: string;
  contractorId: string;
  amount: number;
  breakdown: string;
  validUntil: string;
  status: 'pending' | 'accepted' | 'rejected' | 'expired';
  notes?: string;
}

@Entity('maintenance_jobs')
export class MaintenanceJob {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  propertyId: string;

  @Index()
  @Column({ nullable: true })
  contractorId: string;

  @Column()
  trade: string;

  @Column()
  category: string;

  @Column('text')
  description: string;

  @Column()
  priority: JobPriority;

  @Column()
  status: JobStatus;

  @Column('float', { nullable: true })
  quotedAmount: number;

  @Column('float', { nullable: true })
  finalAmount: number;

  @Column({ nullable: true })
  scheduledDate: string;

  @Column({ nullable: true })
  completedDate: string;

  @Column('simple-array', { nullable: true })
  photos: string[];

  @Column('float', { nullable: true })
  rating: number;

  @Column('text', { nullable: true })
  review: string;

  @Column('jsonb', { default: () => "'[]'" })
  quotes: ContractorQuote[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
