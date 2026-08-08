import {
  Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

@Entity('contractors')
export class Contractor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Index()
  @Column()
  trade: string;

  @Column('simple-array', { nullable: true })
  specialities: string[];

  @Column('jsonb', { nullable: true })
  qualifications: string[];

  @Column('jsonb', { nullable: true })
  insurance: {
    publicLiability: boolean;
    publicLiabilityAmount?: number;
    professionalIndemnity: boolean;
    expiryDate?: string;
  };

  @Column('simple-array', { nullable: true })
  serviceAreas: string[];

  @Column('float', { default: 0 })
  rating: number;

  @Column('int', { default: 0 })
  totalJobs: number;

  @Column({ nullable: true })
  responseTime: string;

  @Column('float', { nullable: true })
  hourlyRate: number;

  @Column('jsonb', { nullable: true })
  fixedRates: Record<string, number>;

  @Column('simple-array', { nullable: true })
  photos: string[];

  @Column('jsonb', { nullable: true })
  availability: {
    monday: boolean;
    tuesday: boolean;
    wednesday: boolean;
    thursday: boolean;
    friday: boolean;
    saturday: boolean;
    sunday: boolean;
  };

  @Column({ default: false })
  verified: boolean;

  @Column({ default: false })
  featured: boolean;

  @Index()
  @Column({ nullable: true })
  postcode: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
