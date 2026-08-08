import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

@Entity('contracts')
@Index(['organizationId', 'status'])
export class Contract {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'organization_id' }) organizationId: string;
  @Column({ name: 'property_id', nullable: true }) propertyId: string;
  @Column({ name: 'tenancy_id', nullable: true }) tenancyId: string;
  @Column() type: string;  // tenancy_agreement | sale_agreement | management_agreement | deed_of_assignment
  @Column({ name: 'reference_number', unique: true }) referenceNumber: string;
  @Column({ default: 'draft' }) status: string;  // draft | pending_signature | executed | voided | expired
  @Column({ type: 'jsonb', default: '[]' }) parties: any[];
  @Column({ name: 'document_url', nullable: true }) documentUrl: string;
  @Column({ name: 'ipfs_hash', nullable: true }) ipfsHash: string;
  @Column({ name: 'blockchain_tx', nullable: true }) blockchainTx: string;
  @Column({ name: 'start_date', nullable: true }) startDate: Date;
  @Column({ name: 'end_date', nullable: true }) endDate: Date;
  @Column({ length: 10, default: 'GB' }) region: string;
  @Column({ length: 3, default: 'GBP' }) currency: string;
  @Column({ type: 'jsonb', nullable: true }) metadata: Record<string, any>;
  @Column({ name: 'executed_at', nullable: true }) executedAt: Date;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}

@Entity('contract_signatures')
export class ContractSignature {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'contract_id' }) contractId: string;
  @Column({ name: 'user_id' }) userId: string;
  @Column({ name: 'party_role' }) partyRole: string;  // landlord | tenant | agent | witness | guarantor
  @Column({ name: 'signature_url', nullable: true }) signatureUrl: string;
  @Column({ name: 'ip_address', nullable: true }) ipAddress: string;
  @Column({ name: 'device_fingerprint', nullable: true }) deviceFingerprint: string;
  @Column({ name: 'signed_at', nullable: true }) signedAt: Date;
  @Column({ name: 'hmac_hash', nullable: true }) hmacHash: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
}

@Entity('contract_templates')
export class ContractTemplate {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'organization_id', nullable: true }) organizationId: string;
  @Column() name: string;
  @Column() type: string;
  @Column({ length: 10 }) region: string;
  @Column({ type: 'text' }) content: string;  // HTML/Markdown with {{variable}} placeholders
  @Column({ type: 'jsonb', default: '{}' }) variables: Record<string, any>;
  @Column({ default: true, name: 'is_active' }) isActive: boolean;
  @Column({ default: 1 }) version: number;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}

@Entity('contract_versions')
export class ContractVersion {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'contract_id' }) contractId: string;
  @Column() version: number;
  @Column({ name: 'changed_by' }) changedBy: string;
  @Column({ name: 'change_reason', nullable: true }) changeReason: string;
  @Column({ name: 'document_url', nullable: true }) documentUrl: string;
  @Column({ type: 'jsonb', nullable: true }) diff: Record<string, any>;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
}
