import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm';

@Entity({ schema: 'public', name: 'contact_messages' })
@Index(['email'])
@Index(['status'])
@Index(['createdAt'])
export class ContactMessage {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 32, default: 'contact' }) source: string;
  @Column({ length: 120 }) name: string;
  @Column({ length: 255 }) email: string;
  @Column({ length: 120, nullable: true }) company: string;
  @Column({ length: 255, nullable: true }) subject: string;
  @Column({ type: 'text' }) message: string;
  @Column({ length: 40, nullable: true }) phone: string;
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" }) metadata: Record<string, any>;
  @Column({ length: 20, default: 'new' }) status: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
