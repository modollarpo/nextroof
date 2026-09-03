import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm';

@Entity({ schema: 'public', name: 'newsletter_subscribers' })
@Index(['email'], { unique: true })
@Index(['status'])
@Index(['createdAt'])
export class NewsletterSubscriber {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 255 }) email: string;
  @Column({ length: 120, nullable: true }) firstName: string;
  @Column({ length: 64, default: 'blog' }) source: string;
  @Column({ length: 20, default: 'subscribed' }) status: string;
  @Column({ name: 'confirmedAt', type: 'timestamptz', nullable: true }) confirmedAt: Date;
  @Column({ name: 'unsubscribedAt', type: 'timestamptz', nullable: true }) unsubscribedAt: Date;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" }) metadata: Record<string, any>;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
