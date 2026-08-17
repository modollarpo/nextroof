// ============================================================
// NextRoof — Blockchain Title Registry Service
// Anchors property title documents to Polygon blockchain.
// Each document gets SHA-256 hash → Azure Blob → ERC-721 NFT on Polygon.
// Provides immutable, publicly verifiable ownership trail
// critical for NG/GH markets where land fraud is endemic.
// ============================================================

import {
  Injectable, Logger, BadRequestException,
  NotFoundException, InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ethers } from 'ethers';
import * as crypto from 'crypto';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { StorageService } from '../common/storage/storage.interface';

// ── TypeORM Entity Placeholders (defined in entities.ts) ─────
import { TitleAnchor, VerificationRequest } from '../common/entities/entities';

// ── NextRoof Registry ABI (ERC-721 + custom functions) ────────
const REGISTRY_ABI = [
  'function anchorTitle(bytes32 documentHash, bytes32 metadataHash, string calldata storageRef, string calldata propertyRef) external returns (uint256 tokenId)',
  'function verifyTitle(uint256 tokenId) external view returns (bytes32 documentHash, bytes32 metadataHash, string memory storageRef, address anchorer, uint256 timestamp)',
  'function revokeTitle(uint256 tokenId, string calldata reason) external',
  'function getTokenByHash(bytes32 documentHash) external view returns (uint256 tokenId)',
  'event TitleAnchored(uint256 indexed tokenId, bytes32 indexed documentHash, address indexed anchorer, string storageRef)',
  'event TitleRevoked(uint256 indexed tokenId, string reason)',
];

export interface AnchorRequest {
  propertyId: string;
  agencyId: string;
  submittedBy: string;
  documentType: string;
  documentContent: Buffer;
  documentName: string;
  metadata: {
    propertyAddress: string;
    countryCode: string;
    ownerName?: string;
    registrationDate?: string;
    additionalFields?: Record<string, any>;
  };
}

export interface AnchorResult {
  anchorId: string;
  documentHash: string;
  metadataHash: string;
  storageRef: string;
  txHash: string;
  tokenId: string;
  blockNumber: number;
  explorerUrl: string;
  status: 'confirmed' | 'pending';
}

export interface VerificationResult {
  anchorId: string;
  isValid: boolean;
  documentHash: string;
  onChainHash: string;
  hashesMatch: boolean;
  storageRef: string;
  anchoredAt: Date;
  anchoredBy: string;
  blockNumber: number;
  tokenId: string;
  explorerUrl: string;
  certificate: string;
}

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private provider: ethers.JsonRpcProvider;
  private wallet: ethers.Wallet;
  private contract: ethers.Contract;
  private readonly chain: 'polygon' | 'amoy';
  private readonly rpcUrl: string;
  private readonly contractAddress: string;
  private readonly explorerBase: string;

  constructor(
    @InjectRepository(TitleAnchor)        private anchorRepo: Repository<TitleAnchor>,
    @InjectRepository(VerificationRequest) private verifyRepo: Repository<VerificationRequest>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private config: ConfigService,
    private storage: StorageService,
  ) {
    this.chain           = (config.get('BLOCKCHAIN_NETWORK', 'amoy') as any);
    this.rpcUrl          = config.getOrThrow('POLYGON_RPC_URL');
    this.contractAddress = config.getOrThrow('NEXTROOF_REGISTRY_CONTRACT');

    this.explorerBase = this.chain === 'polygon'
      ? 'https://polygonscan.com'
      : 'https://amoy.polygonscan.com';

    this.provider = new ethers.JsonRpcProvider(this.rpcUrl);
    this.wallet   = new ethers.Wallet(
      config.getOrThrow('BLOCKCHAIN_PRIVATE_KEY'),
      this.provider,
    );
    this.contract = new ethers.Contract(this.contractAddress, REGISTRY_ABI, this.wallet);

    this.logger.log(`Blockchain service initialised — chain: ${this.chain}, contract: ${this.contractAddress}`);
  }

  // ── Anchor a document to the blockchain ─────────────────────
  async anchorTitle(req: AnchorRequest): Promise<AnchorResult> {
    this.logger.log(`Anchoring ${req.documentType} for property ${req.propertyId}`);

    // Redis transport round-trips Buffers as {type:"Buffer",data:[...]} — normalise.
    const content = this.normalizeBuffer(req.documentContent);

    // 1. Hash the document (SHA-256)
    const documentHash = crypto.createHash('sha256').update(content).digest('hex');
    const documentHashBytes = '0x' + documentHash;

    // 2. Build and hash metadata
    const metadataObj = {
      propertyId: req.propertyId,
      documentType: req.documentType,
      documentName: req.documentName,
      anchoredBy: req.agencyId,
      platform: 'nextroof',
      version: '1.0',
      timestamp: new Date().toISOString(),
      ...(req.metadata ?? {}),
    };
    const metadataJson   = JSON.stringify(metadataObj, null, 2);
    const metadataHash   = crypto.createHash('sha256').update(metadataJson).digest('hex');
    const metadataHashBytes = '0x' + metadataHash;

    // 3. Upload to Azure Blob Storage (immutable record)
    const storageRef = await this.uploadToStorage(content, metadataJson, req.documentName, req.propertyId);

    // 4. Create pending DB record
    const anchor = await this.anchorRepo.save(
      this.anchorRepo.create({
        propertyId:      req.propertyId,
        agencyId:        req.agencyId,
        chain:           this.chain,
        network:         this.chain,
        documentType:    req.documentType,
        documentHash,
        metadataHash,
        ipfsCid:         storageRef,  // store Azure Blob path in ipfsCid field for backwards compatibility
        contractAddress: this.contractAddress,
        status:          'pending',
        submittedBy:     req.submittedBy,
        metadata:        metadataObj,
      }),
    );

    // 5. Submit on-chain transaction
    try {
      const propertyRef = `nextroof:${req.propertyId.slice(0, 8)}`;
      const tx = await this.contract.anchorTitle(
        documentHashBytes,
        metadataHashBytes,
        storageRef,
        propertyRef,
        { gasLimit: 200_000 },
      );

      await this.anchorRepo.update(anchor.id, {
        txHash:  tx.hash,
        status: 'submitted',
      });

      this.logger.log(`Tx submitted: ${tx.hash}`);

      // 6. Wait for confirmation (non-blocking — update in background)
      this.confirmTransaction(anchor.id, tx).catch(err =>
        this.logger.error(`Confirmation failed for ${anchor.id}`, err),
      );

      await this.kafka.emit('blockchain.title.anchored', {
        anchorId: anchor.id, propertyId: req.propertyId, txHash: tx.hash, storageRef,
      });

      return {
        anchorId:    anchor.id,
        documentHash,
        metadataHash,
        storageRef,
        txHash:      tx.hash,
        tokenId:     '',
        blockNumber: 0,
        explorerUrl: `${this.explorerBase}/tx/${tx.hash}`,
        status:      'pending',
      };
    } catch (err) {
      await this.anchorRepo.update(anchor.id, { status: 'failed' });
      this.logger.error('On-chain submission failed', err);
      throw new InternalServerErrorException('Blockchain submission failed. Document hash and storage record preserved.');
    }
  }

  // ── Verify an anchor against on-chain state ──────────────────
  async verifyAnchor(anchorId: string, requestedBy?: string, requesterIp?: string): Promise<VerificationResult> {
    const cacheKey = `blockchain:verify:${anchorId}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const anchor = await this.anchorRepo.findOne({ where: { id: anchorId } });
    if (!anchor) throw new NotFoundException('Title anchor not found');
    if (!anchor.tokenId) throw new BadRequestException('Anchor not yet confirmed on chain');

    const start = Date.now();
    let onChainData: any;
    let chainConfirmed = false;

    try {
      onChainData = await this.contract.verifyTitle(BigInt(anchor.tokenId));
      chainConfirmed = true;
    } catch (err) {
      this.logger.warn(`On-chain read failed for token ${anchor.tokenId}: ${err.message}`);
    }

    const onChainHash    = chainConfirmed ? onChainData[0].replace('0x', '') : null;
    const hashesMatch    = chainConfirmed ? onChainHash === anchor.documentHash : false;
    const latencyMs      = Date.now() - start;

    const vr = await this.verifyRepo.save(
      this.verifyRepo.create({
        anchorId:      anchor.id,
        requestedBy,
        requesterIp:   requesterIp ? requesterIp as any : undefined,
        result:        chainConfirmed ? (hashesMatch ? 'match' : 'mismatch') : 'pending',
        onChainHash,
        localHash:     anchor.documentHash,
        chainConfirmed,
        latencyMs,
      }),
    );

    if (hashesMatch) {
      await this.anchorRepo.increment({ id: anchorId }, 'verifiedCount', 1);
      await this.anchorRepo.update(anchorId, { lastVerifiedAt: new Date() });
    }

    const certificate = this.generateCertificate(anchor, hashesMatch, chainConfirmed);

    const result: VerificationResult = {
      anchorId:      anchor.id,
      isValid:       hashesMatch,
      documentHash:  anchor.documentHash,
      onChainHash:   onChainHash ?? 'unavailable',
      hashesMatch,
      storageRef:    anchor.ipfsCid ?? '',
      anchoredAt:    anchor.anchoredAt!,
      anchoredBy:    anchor.agencyId,
      blockNumber:   anchor.blockNumber ?? 0,
      tokenId:       anchor.tokenId ?? '',
      explorerUrl:   `${this.explorerBase}/tx/${anchor.txHash}`,
      certificate,
    };

    if (hashesMatch) await this.redis.setex(cacheKey, 300, JSON.stringify(result));

    return result;
  }

  // ── Get all anchors for a property ──────────────────────────
  async getPropertyAnchors(propertyId: string): Promise<TitleAnchor[]> {
    return this.anchorRepo.find({
      where: { propertyId },
      order: { createdAt: 'DESC' },
    });
  }

  // ── List anchors (optionally scoped to an agency) ───────────
  async listAnchors(filter?: { agencyId?: string; propertyId?: string; limit?: number }): Promise<TitleAnchor[]> {
    const where: any = {};
    if (filter?.agencyId) where.agencyId = filter.agencyId;
    if (filter?.propertyId) where.propertyId = filter.propertyId;
    return this.anchorRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: filter?.limit && filter.limit > 0 ? Math.min(filter.limit, 200) : 100,
    });
  }

  // ── Verify by document hash (public lookup) ─────────────────
  async lookupByHash(documentHash: string): Promise<TitleAnchor | null> {
    return this.anchorRepo.findOne({ where: { documentHash } });
  }

  // ── Revoke an anchor ─────────────────────────────────────────
  async revokeAnchor(anchorId: string, reason: string, revokedBy: string): Promise<void> {
    const anchor = await this.anchorRepo.findOne({ where: { id: anchorId } });
    if (!anchor) throw new NotFoundException('Anchor not found');
    if (anchor.revokedAt) throw new BadRequestException('Already revoked');
    if (!anchor.tokenId)  throw new BadRequestException('Cannot revoke unconfirmed anchor');

    try {
      const tx = await this.contract.revokeTitle(BigInt(anchor.tokenId), reason, { gasLimit: 100_000 });
      await tx.wait(2);
    } catch (err) {
      this.logger.error('On-chain revocation failed', err);
      throw new InternalServerErrorException('On-chain revocation failed');
    }

    await this.anchorRepo.update(anchorId, {
      revokedAt:     new Date(),
      revokedReason: reason,
      status:        'failed',
    });

    await this.kafka.emit('blockchain.title.revoked', { anchorId, reason, revokedBy });
  }

  // ── Private helpers ──────────────────────────────────────────

  private normalizeBuffer(value: any): Buffer {
    if (Buffer.isBuffer(value)) return value;
    if (value && typeof value === 'object' && value.type === 'Buffer' && Array.isArray(value.data)) {
      return Buffer.from(value.data);
    }
    if (typeof value === 'string') return Buffer.from(value, 'base64');
    throw new BadRequestException('Invalid document content');
  }

  private async confirmTransaction(anchorId: string, tx: ethers.TransactionResponse): Promise<void> {
    const receipt = await tx.wait(3);
    if (!receipt) throw new Error('No receipt');

    const iface    = new ethers.Interface(REGISTRY_ABI);
    let tokenId    = '';
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === 'TitleAnchored') {
          tokenId = parsed.args.tokenId.toString();
          break;
        }
      } catch { /* skip non-matching logs */ }
    }

    await this.anchorRepo.update(anchorId, {
      status:      'confirmed',
      txHash:      receipt.hash,
      tokenId,
      blockNumber: receipt.blockNumber,
      anchoredAt:  new Date(),
    });

    this.logger.log(`Anchor ${anchorId} confirmed — token ${tokenId}, block ${receipt.blockNumber}`);
  }

  // ── Upload to Azure Blob Storage (replaces Pinata IPFS) ──
  private async uploadToStorage(documentContent: Buffer, metadataJson: string, fileName: string, propertyId: string): Promise<string> {
    const bucket = this.config.get('BLOCKCHAIN_STORAGE_CONTAINER', 'nextroof-title-anchors');
    const timestamp = Date.now();
    const documentHash = crypto.createHash('sha256').update(documentContent).digest('hex');
    const key = `anchors/${propertyId}/${documentHash}_${timestamp}/${fileName}`;

    // Upload document
    await this.storage.upload(bucket, key, documentContent, {
      contentType: 'application/octet-stream',
      metadata: {
        propertyId,
        documentHash,
        anchoredAt: new Date().toISOString(),
        platform: 'nextroof',
      },
    });

    // Upload metadata JSON alongside
    const metadataKey = key.replace(fileName, 'metadata.json');
    await this.storage.upload(bucket, metadataKey, Buffer.from(metadataJson), {
      contentType: 'application/json',
    });

    // Return reference as azureblob://bucket/key format
    const ref = `azureblob://${bucket}/${key}`;
    this.logger.log(`Uploaded to Azure Blob Storage: ${ref}`);
    return ref;
  }

  private generateCertificate(anchor: TitleAnchor, isValid: boolean, chainConfirmed: boolean): string {
    const payload = {
      issuer:        'NextRoof Blockchain Registry',
      platform:      'nextroof.co.uk',
      verifiedAt:    new Date().toISOString(),
      anchorId:      anchor.id,
      propertyId:    anchor.propertyId,
      documentType:  anchor.documentType,
      documentHash:  anchor.documentHash,
      chain:         anchor.chain,
      contractAddr:  anchor.contractAddress,
      tokenId:       anchor.tokenId,
      txHash:        anchor.txHash,
      storageRef:    anchor.ipfsCid,
      isValid,
      chainConfirmed,
    };
    const canonicalJson = JSON.stringify(payload, Object.keys(payload).sort());
    const signature     = crypto.createHmac('sha256', this.config.getOrThrow('CERTIFICATE_HMAC_SECRET'))
                                .update(canonicalJson)
                                .digest('hex');
    return Buffer.from(JSON.stringify({ ...payload, signature })).toString('base64');
  }
}
