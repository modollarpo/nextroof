// ============================================================
// NextRoof — Contracts Service (Digital Handshake)
// backend/src/contracts/contracts.service.ts
// ============================================================
import {
  Injectable, Logger, NotFoundException,
  BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import * as PDFDocument from 'pdfkit';
import { ethers } from 'ethers';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../common/services/audit.service';
import { RegionService } from '../region/region.service';
import { StorageService } from '../common/storage/storage.interface';
import { Contract, ContractSignature, ContractTemplate, ContractVersion } from './contracts.entities';

export interface CreateContractDto {
  tenancyId?: string;
  propertyId?: string;
  offerId?: string;
  type: string;
  regionCode: string;
  parties: ContractParty[];
  variables: Record<string, any>;
  agencyId: string;
}

export interface ContractParty {
  userId: string;
  role: 'tenant' | 'landlord' | 'agent' | 'guarantor' | 'buyer' | 'seller';
  name: string;
  email: string;
  phone?: string;
  signatureRequired: boolean;
}

@Injectable()
export class ContractsService {
  private readonly logger = new Logger(ContractsService.name);
  private readonly blockchain: ethers.JsonRpcProvider | null;
  private readonly BUCKET = process.env.CONTRACTS_BUCKET ?? 'nextroof-documents';

  constructor(
    @InjectRepository(Contract) private contracts: Repository<any>,
    @InjectRepository(ContractSignature) private signatures: Repository<any>,
    @InjectRepository(ContractVersion) private versions: Repository<any>,
    @InjectRepository(ContractTemplate) private templates: Repository<any>,
    private kafka: KafkaProducerService,
    private notifications: NotificationsService,
    private audit: AuditService,
    private region: RegionService,
    private storage: StorageService,   // ← cloud-agnostic; GCS | Azure Blob | S3 selected by CLOUD_PROVIDER
  ) {

    // Blockchain provider (Hyperledger Fabric via connector or Ethereum for audit)
    if (process.env.BLOCKCHAIN_NODE_URL) {
      this.blockchain = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_NODE_URL);
    } else {
      this.blockchain = null;
    }
  }

  // ══════════════════════════════════════════════════════════
  // CONTRACT CREATION
  // ══════════════════════════════════════════════════════════
  async createContract(dto: CreateContractDto, creatorId: string): Promise<any> {
    // Get region-specific template
    const template = await this.getTemplate(dto.type, dto.regionCode);
    if (!template) throw new NotFoundException(`No template for type ${dto.type} in ${dto.regionCode}`);

    // Validate parties
    this.validateParties(dto.parties, dto.type);

    // Apply region rules
    const regionProfile = await this.region.getProfile(dto.regionCode);
    const enrichedVariables = {
      ...dto.variables,
      regionCode: dto.regionCode,
      currency: regionProfile.currency,
      depositCap: regionProfile.depositCapWeeks
        ? `${regionProfile.depositCapWeeks} weeks' rent`
        : regionProfile.depositCapMonths
        ? `${regionProfile.depositCapMonths} months' rent`
        : 'As agreed',
      noticePeriodDays: regionProfile.noticeMinDaysTenant,
      generatedAt: new Date().toISOString(),
      platformRef: `NR-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
    };

    // Render template with variables
    const renderedContent = this.renderTemplate(template.content, enrichedVariables);

    // Generate PDF
    const { pdfBuffer, contentHash } = await this.generatePdf(renderedContent, enrichedVariables);

    // Upload to secure storage
    const storagePath = `contracts/${dto.agencyId}/${crypto.randomUUID()}/v1.pdf`;
    await this.uploadDocument(pdfBuffer, storagePath);

    // Create contract record
    const referenceNumber = `NR-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const contract = await this.contracts.save({
      organizationId: dto.agencyId,  // agencyId maps to organizationId
      tenancyId: dto.tenancyId,
      propertyId: dto.propertyId,
      type: dto.type,
      referenceNumber,
      region: dto.regionCode,
      status: 'draft',
      parties: dto.parties.map(p => ({ ...p, signatureRequired: p.signatureRequired ?? true })),
      documentUrl: storagePath,
      metadata: {
        variables: enrichedVariables,
        templateVersion: template.version,
        rentAmount: dto.variables?.rentAmount,
        rentCurrency: dto.variables?.rentCurrency,
        paymentFrequency: dto.variables?.paymentFrequency,
        depositAmount: dto.variables?.depositAmount,
        depositScheme: dto.variables?.depositScheme,
        noticePeriodDays: dto.variables?.noticePeriodDays,
        breakClauseMonths: dto.variables?.breakClauseMonths,
        specialClauses: dto.variables?.specialClauses,
        mintOnChain: dto.variables?.mintOnChain,
        networkName: dto.variables?.networkName,
        propertyAddress: dto.variables?.propertyAddress,
      },
    });

    // Create signature records for each party
    const sigRecords = dto.parties
      .filter(p => p.signatureRequired)
      .map(p => ({
        contractId: contract.id,
        userId: p.userId ?? p.email,  // fallback to email if no userId
        partyRole: p.role,
      }));
    await this.signatures.save(sigRecords);

    // Store initial version
    await this.versions.save({
      contractId: contract.id,
      version: 1,
      changedBy: creatorId,
      changeReason: 'Initial version',
      documentUrl: storagePath,
      diff: { contentHash },
    });

    await this.audit.log({
      userId: creatorId,
      action: 'CONTRACT_CREATED', resource: 'contract', resourceId: contract.id,
      region: dto.regionCode,
    });

    await this.kafka.emit('contracts.contract.created', {
      contractId: contract.id, type: dto.type, parties: dto.parties.length,
    });

    // Send signing invitations
    await this.sendSigningInvitations(contract, dto.parties);

    return contract;
  }

  // ══════════════════════════════════════════════════════════
  // E-SIGNATURE
  // ══════════════════════════════════════════════════════════
  async signContract(data: {
    contractId: string;
    userId: string;
    ipAddress: string;
    userAgent: string;
    biometricRef?: string;
  }): Promise<{ success: boolean; fullyExecuted: boolean; blockchainTx?: string }> {
    const contract = await this.contracts.findOne({
      where: { id: data.contractId },
    });
    if (!contract) throw new NotFoundException('Contract not found');
    if (!['draft', 'pending_signatures', 'partially_signed'].includes(contract.status)) {
      throw new BadRequestException(`Cannot sign contract in status: ${contract.status}`);
    }

    const sigRecord = await this.signatures.findOne({
      where: { contractId: data.contractId, userId: data.userId },
    });
    if (!sigRecord) throw new ForbiddenException('No pending signature found for this user');

    // Generate cryptographic signature hash
    const signedHash = crypto
      .createHash('sha256')
      .update(`${contract.documentUrl}:${data.userId}:${new Date().toISOString()}`)
      .digest('hex');

    // Update signature record
    await this.signatures.update(sigRecord.id, {
      ipAddress: data.ipAddress,
      deviceFingerprint: data.userAgent,
      hmacHash: signedHash,
      signedAt: new Date(),
    });

    // Update contract status
    await this.contracts.update(contract.id, { status: 'partially_signed' });

    await this.audit.log({
      userId: data.userId,
      action: 'CONTRACT_SIGNED', resource: 'contract', resourceId: data.contractId,
      after: { signedHash, ipAddress: data.ipAddress },
    });

    await this.kafka.emit('contracts.signature.added', {
      contractId: data.contractId, userId: data.userId, role: sigRecord.partyRole,
    });

    // Check if all required signatures collected
    const allPartySigs = await this.signatures.find({
      where: { contractId: data.contractId },
    });
    const pendingCount = allPartySigs.filter(s => !s.signedAt).length;

    if (pendingCount === 0) {
      return this.executeContract(data.contractId, data.userId);
    }

    return { success: true, fullyExecuted: false };
  }

  private async executeContract(contractId: string, actorId: string): Promise<{
    success: boolean; fullyExecuted: boolean; blockchainTx?: string;
  }> {
    const contract = await this.contracts.findOne({ where: { id: contractId } });
    const allSigs = await this.signatures.find({ where: { contractId } });

    // Build execution hash from all signatures
    const executionHash = crypto
      .createHash('sha256')
      .update(allSigs.map(s => s.hmacHash).sort().join(':'))
      .digest('hex');

    // Regenerate PDF with signed watermark
    // ... (add "EXECUTED" watermark + all signatures page)

    let blockchainTx: string | undefined;

    // Write to blockchain for immutable audit
    if (this.blockchain) {
      try {
        const wallet = new ethers.Wallet(process.env.BLOCKCHAIN_PRIVATE_KEY!, this.blockchain);
        const tx = await wallet.sendTransaction({
          to: ethers.ZeroAddress,
          value: 0n,
          data: ethers.hexlify(ethers.toUtf8Bytes(JSON.stringify({
            platform: 'nextroof',
            contractId,
            contentHash: contract.metadata?.contentHash,
            executionHash,
            executedAt: new Date().toISOString(),
            parties: allSigs.map(s => ({ userId: s.userId, role: s.partyRole, signedAt: s.signedAt })),
          }))),
        });
        await tx.wait();
        blockchainTx = tx.hash;
        this.logger.log(`Contract ${contractId} anchored on blockchain: ${blockchainTx}`);
      } catch (err) {
        this.logger.error('Blockchain anchoring failed (non-fatal):', err);
      }
    }

    const existingContract = await this.contracts.findOne({ where: { id: contractId } });
    await this.contracts.update(contractId, {
      status: 'executed',
      blockchainTx,
      executedAt: new Date(),
      metadata: {
        ...(existingContract?.metadata ?? {}),
        blockchainAt: blockchainTx ? new Date().toISOString() : null,
      },
    });

    await this.kafka.emit('contracts.contract.executed', { contractId, blockchainTx });

    // Notify all parties
    const parties = contract.parties as ContractParty[];
    for (const party of parties) {
      await this.notifications.send({
        userId: party.userId,
        type: 'contract_executed',
        title: 'Contract Fully Executed',
        body: `Your ${contract.type} has been signed by all parties and is now legally binding.`,
        data: { contractId, downloadUrl: await this.getSignedDownloadUrl(contract.documentUrl) },
      });
    }

    return { success: true, fullyExecuted: true, blockchainTx };
  }

  async list(agencyId: string, query: any): Promise<any> {
    const where: any = { organizationId: agencyId };
    if (query.tenancyId) where.tenancyId = query.tenancyId;
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    const limit = Math.min(parseInt(query.limit) || 30, 100);
    const page = parseInt(query.page) || 1;
    const offset = (page - 1) * limit;
    const [results, total] = await this.contracts.findAndCount({
      where, order: { createdAt: 'DESC' }, take: limit, skip: offset,
    });
    return { results, total, limit, offset, page };
  }

  async getContract(id: string, userId: string): Promise<any> {
    const contract = await this.contracts.findOne({ where: { id } });
    if (!contract) throw new NotFoundException();
    const isParty = (contract.parties as any[]).some(p => p.userId === userId || p.email === userId);
    if (!isParty) throw new ForbiddenException();
    return contract;
  }

  // ══════════════════════════════════════════════════════════
  // DOCUMENT ACCESS
  // ══════════════════════════════════════════════════════════
  async getDownloadUrl(contractId: string, userId: string): Promise<string> {
    const contract = await this.contracts.findOne({ where: { id: contractId } });
    if (!contract) throw new NotFoundException();

    // Verify user is a party to this contract
    const isParty = (contract.parties as any[]).some(p => p.userId === userId || p.email === userId);
    if (!isParty) throw new ForbiddenException('You are not a party to this contract');

    return this.getSignedDownloadUrl(contract.documentUrl);
  }

  async getAuditTrail(contractId: string): Promise<any[]> {
    const [signatures, versions] = await Promise.all([
      this.signatures.find({ where: { contractId }, order: { createdAt: 'ASC' } }),
      this.versions.find({ where: { contractId }, order: { createdAt: 'ASC' } }),
    ]);

    const contract = await this.contracts.findOne({ where: { id: contractId } });

    return [
      ...versions.map(v => ({ type: 'version', createdAt: v.createdAt, summary: v.changeReason, hash: v.diff?.contentHash })),
      ...signatures.map(s => ({ type: 'signature', createdAt: s.signedAt || s.createdAt, userId: s.userId, role: s.partyRole, ip: s.ipAddress })),
      ...(contract.blockchainTx ? [{ type: 'blockchain', createdAt: contract.metadata?.blockchainAt, tx: contract.blockchainTx }] : []),
    ].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  // ══════════════════════════════════════════════════════════
  // TEMPLATE MANAGEMENT
  // ══════════════════════════════════════════════════════════

  async getTemplate(type: string, regionCode: string): Promise<any> {
    return this.templates.findOne({
      where: { type, region: regionCode, isActive: true },
      order: { version: 'DESC' },
    });
  }

  async listTemplates(type?: string, region?: string): Promise<{ results: any[]; total: number }> {
    const where: any = { isActive: true };
    if (type) where.type = type;
    if (region) where.region = region;
    const results = await this.templates.find({
      where, order: { version: 'DESC' },
      select: ['id', 'name', 'type', 'region', 'content', 'variables', 'version', 'createdAt', 'updatedAt'],
    });
    return { results, total: results.length };
  }

  // ══════════════════════════════════════════════════════════
  // RESEND SIGNATURE / VOID
  // ══════════════════════════════════════════════════════════
  async resendSignature(contractId: string, partyId: string, actorId: string): Promise<any> {
    const contract = await this.contracts.findOne({ where: { id: contractId } });
    if (!contract) throw new NotFoundException('Contract not found');
    if (!['draft', 'pending_signatures', 'partially_signed'].includes(contract.status)) {
      throw new BadRequestException(`Cannot resend signature invitations for a contract in status: ${contract.status}`);
    }

    const parties = (contract.parties as ContractParty[]) ?? [];
    const target = partyId === 'all'
      ? parties.filter(p => p.signatureRequired)
      : parties.filter(p => p.userId === partyId && p.signatureRequired);
    if (target.length === 0) {
      throw new BadRequestException(partyId === 'all'
        ? 'No parties require a signature on this contract'
        : 'Party is not a required signatory on this contract');
    }

    const reminded: Array<{ userId: string; role: string; email: string }> = [];
    for (const party of target) {
      const sigRecord = await this.signatures.findOne({
        where: { contractId, userId: party.userId },
      });
      const reset = sigRecord
        ? await this.signatures.update(sigRecord.id, { signedAt: null, signatureUrl: null })
        : null;
      if (!sigRecord) {
        await this.signatures.save({
          contractId, userId: party.userId, partyRole: party.role,
          signedAt: null,
        });
      }
      await this.notifications.send({
        userId: party.userId,
        type: 'signature_reminder',
        title: 'Signature Required',
        body: `Please review and sign the ${contract.type} agreement.`,
        data: { contractId, contractType: contract.type, partyRole: party.role },
        channels: ['email', 'push', 'sms'],
      });
      reminded.push({ userId: party.userId, role: party.role, email: party.email });
    }

    await this.audit.log({
      userId: actorId,
      action: 'CONTRACT_SIGNED', resource: 'contract', resourceId: contractId,
      after: { reminded },
    });

    return { success: true, reminded };
  }

  async voidContract(contractId: string, actorId: string): Promise<any> {
    const contract = await this.contracts.findOne({ where: { id: contractId } });
    if (!contract) throw new NotFoundException('Contract not found');
    if (['void', 'voided', 'executed'].includes(contract.status)) {
      throw new BadRequestException(`Cannot void a contract in status: ${contract.status}`);
    }

    const metadata = { ...(contract.metadata ?? {}), voidedAt: new Date().toISOString(), voidedBy: actorId };
    await this.contracts.update(contractId, { status: 'void', metadata });

    await this.audit.log({
      userId: actorId,
      action: 'CONTRACT_VOIDED', resource: 'contract', resourceId: contractId,
      after: { status: 'void', voidedAt: metadata.voidedAt },
    });

    return { success: true, status: 'void', voidedAt: metadata.voidedAt };
  }

  private renderTemplate(template: string, variables: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return variables[key] !== undefined ? String(variables[key]) : match;
    });
  }

  // ══════════════════════════════════════════════════════════
  // PDF GENERATION
  // ══════════════════════════════════════════════════════════
  private async generatePdf(content: string, variables: Record<string, any>): Promise<{
    pdfBuffer: Buffer;
    contentHash: string;
  }> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 72, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => {
        const pdfBuffer = Buffer.concat(chunks);
        const contentHash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
        resolve({ pdfBuffer, contentHash });
      });
      doc.on('error', reject);

      // Header
      doc.fontSize(10).fillColor('#666666')
         .text('NEXTROOF ENTERPRISE · DIGITAL HANDSHAKE™', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(8).fillColor('#999999')
         .text(`Platform Reference: ${variables.platformRef} · Generated: ${new Date().toLocaleString('en-GB')}`, { align: 'center' });

      doc.moveTo(72, doc.y + 10).lineTo(doc.page.width - 72, doc.y + 10).stroke('#cccccc');
      doc.moveDown(1);

      // Content
      doc.fontSize(12).fillColor('#000000');
      const paragraphs = content.split('\n\n');
      for (const para of paragraphs) {
        if (para.startsWith('# ')) {
          doc.fontSize(18).font('Helvetica-Bold').text(para.slice(2), { align: 'center' });
          doc.moveDown(0.5);
        } else if (para.startsWith('## ')) {
          doc.fontSize(14).font('Helvetica-Bold').text(para.slice(3));
          doc.moveDown(0.3);
        } else {
          doc.fontSize(11).font('Helvetica').text(para, { align: 'justify' });
          doc.moveDown(0.5);
        }
      }

      // Watermark
      doc.opacity(0.05).fontSize(60).rotate(45, { origin: [doc.page.width / 2, doc.page.height / 2] });
      doc.text('NEXTROOF CONFIDENTIAL', 0, doc.page.height / 2, { align: 'center' });
      doc.opacity(1).rotate(-45, { origin: [doc.page.width / 2, doc.page.height / 2] });

      // Signature page
      doc.addPage();
      doc.fontSize(16).font('Helvetica-Bold').text('SIGNATURES', { align: 'center' });
      doc.moveDown(1);
      doc.fontSize(10).font('Helvetica').fillColor('#666666')
         .text('By signing below, each party agrees to the terms set out in this agreement.', { align: 'center' });
      doc.moveDown(2);

      for (const party of variables.parties || []) {
        doc.fontSize(11).font('Helvetica-Bold').fillColor('#000000').text(`${party.role.toUpperCase()}: ${party.name}`);
        doc.moveDown(0.5);
        doc.moveTo(72, doc.y).lineTo(280, doc.y).stroke('#000000');
        doc.moveDown(0.3);
        doc.fontSize(9).font('Helvetica').fillColor('#666666').text('Signature & Date');
        doc.moveDown(1.5);
      }

      doc.end();
    });
  }

  // ══════════════════════════════════════════════════════════
  // STORAGE — delegates to cloud-agnostic StorageService
  // ══════════════════════════════════════════════════════════
  private async uploadDocument(buffer: Buffer, path: string): Promise<void> {
    await this.storage.upload(this.BUCKET, path, buffer, {
      contentType: 'application/pdf',
      metadata: {
        platform:       'nextroof',
        classification: 'confidential',
      },
    });
  }

  private async getSignedDownloadUrl(path: string, expiresIn = 3600): Promise<string> {
    return this.storage.signedUrl(this.BUCKET, path, expiresIn);
  }

  // ── Helpers ───────────────────────────────────────────────
  private validateParties(parties: ContractParty[], type: string): void {
    const requiredRoles: Record<string, string[]> = {
      'ast': ['tenant', 'landlord'],
      'ast_guarantor': ['tenant', 'landlord', 'guarantor'],
      'sale': ['buyer', 'seller'],
      'commercial_lease': ['tenant', 'landlord'],
    };
    const required = requiredRoles[type] || [];
    const provided = parties.map(p => p.role as string);
    for (const role of required) {
      if (!provided.includes(role)) {
        throw new BadRequestException(`Contract type '${type}' requires a '${role}' party`);
      }
    }
  }

  private async sendSigningInvitations(contract: any, parties: ContractParty[]): Promise<void> {
    for (const party of parties.filter(p => p.signatureRequired)) {
      const sigRecord = await this.signatures.findOne({
        where: { contractId: contract.id, userId: party.userId },
      });
      await this.notifications.send({
        userId: party.userId,
        type: 'signature_requested',
        title: 'Signature Required',
        body: `Please review and sign the ${contract.type} agreement.`,
        data: {
          contractId: contract.id,
          contractType: contract.type,
          signatureId: sigRecord?.id,
          expiresAt: sigRecord?.expiresAt,
        },
        channels: ['email', 'push', 'sms'],
      });
    }
  }
}
