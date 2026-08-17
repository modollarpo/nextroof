import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity({ schema: 'compliance', name: 'hmrc_tokens' })
@Index(['agencyId', 'userId'], { unique: true })
export class HmrcToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agencyId: string;
  @Column() userId: string;
  @Column({ type: 'text' }) accessToken: string;
  @Column({ type: 'text' }) refreshToken: string;
  @Column({ type: 'timestamp' }) expiresAt: Date;
  @Column({ type: 'text', nullable: true }) scope: string;
  @Column({ default: 'sandbox' }) environment: string;
  @Column({ nullable: true }) hmrcUserId: string;
  @Column({ nullable: true }) agentRef: string;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
