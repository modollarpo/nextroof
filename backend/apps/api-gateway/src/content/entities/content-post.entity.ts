import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, Index,
} from 'typeorm';

@Entity({ schema: 'content', name: 'posts' })
@Index(['status'])
@Index(['category'])
@Index(['createdAt'])
export class ContentPost {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column() authorId: string;

  @Column({ type: 'text' }) title: string;

  @Column({ unique: true }) slug: string;

  @Column({ type: 'text', nullable: true }) excerpt: string;

  @Column({ type: 'text', default: '' }) body: string;

  @Column({ name: 'coverImageUrl', nullable: true }) coverImageUrl: string;

  @Column({ name: 'svgContent', type: 'text', nullable: true }) svgContent: string;

  @Column({ default: 'Company News' }) category: string;

  @Column({ type: 'jsonb', default: '[]' }) tags: string[];

  @Column({ default: 'draft' }) status: string;

  @Column({ name: 'publishedAt', type: 'timestamptz', nullable: true }) publishedAt: Date;

  @Column({ name: 'scheduledFor', type: 'timestamptz', nullable: true }) scheduledFor: Date;

  @Column({ name: 'seoTitle', nullable: true }) seoTitle: string;

  @Column({ name: 'seoDescription', nullable: true }) seoDescription: string;

  @Column({ name: 'seoKeywords', type: 'jsonb', default: '[]' }) seoKeywords: string[];

  @Column({ name: 'viewCount', default: 0 }) viewCount: number;

  @Column({ default: false }) featured: boolean;

  @CreateDateColumn() createdAt: Date;

  @UpdateDateColumn() updatedAt: Date;
}
