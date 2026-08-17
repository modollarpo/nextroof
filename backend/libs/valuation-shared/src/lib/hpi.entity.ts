import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

@Entity()
export class Hpi {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'date' })
  date!: Date;

  @Column({ type: 'varchar', length: 100 })
  region!: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  area_code!: string | null;

  @Column({ type: 'integer', nullable: true })
  average_price!: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  index_value!: number | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  percentage_change_month!: number | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  percentage_change_quarter!: number | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  percentage_change_year!: number | null;

  @Column({ type: 'integer', nullable: true })
  sales_count!: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  property_type!: string | null;

  @Column({ type: 'timestamptz', default: 'NOW()' })
  updated_at!: Date;
}