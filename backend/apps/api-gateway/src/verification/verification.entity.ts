import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * Agent identity / AML / professional / insurance verification records.
 * Rows are created as `submitted` when documents are uploaded and must be
 * reviewed and marked `verified` by an admin/compliance officer — they are
 * never auto-verified.
 */
@Entity({ schema: 'public', name: 'verifications' })
@Index(['agentId'])
@Index(['agentId', 'verificationType'])
export class VerificationRecord {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() agentId: string;

  @Column() verificationType: string;

  @Column({ default: 'submitted' }) status: string;

  @Column({ type: 'jsonb', default: '[]' }) documents: { type: string; url: string; uploadedAt?: string }[];

  @Column({ nullable: true }) verifiedBy: string;

  @Column({ nullable: true }) verifiedAt: Date;

  @Column({ nullable: true }) expiresAt: Date;

  @Column({ type: 'jsonb', default: '{}' }) metadata: Record<string, any>;

  @CreateDateColumn() createdAt: Date;

  @UpdateDateColumn() updatedAt: Date;
}
