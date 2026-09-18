// ============================================================
// NextRoof — Payments Service
// backend/src/payments/payments.service.ts
// ============================================================
import {
  Injectable, Logger, BadRequestException,
  NotFoundException, ForbiddenException, ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between, MoreThanOrEqual, Raw } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { RegionService } from '../region/region.service';
import { KikiService } from '../kiki/kiki.service';
import { AuditService } from '../common/services/audit.service';
import { PaystackProvider } from './providers/paystack.provider';
import { FlutterwaveProvider } from './providers/flutterwave.provider';
import { StripeProvider } from './providers/stripe.provider';
import { OpenBankingProvider } from './providers/open-banking.provider';
import { PaypalProvider } from './providers/paypal.provider';
import { WiseProvider } from './providers/wise.provider';
import { Wallet, Transaction, LedgerEntry, EscrowAccount, VirtualCard, CardTransaction } from './payments.entities';

export interface TransferRequest {
  fromWalletId: string;
  toWalletId: string;
  amount: number;
  currency: string;
  type: string;
  description?: string;
  tenancyId?: string;
  metadata?: Record<string, any>;
}

export interface TopupRequest {
  walletId: string;
  amount: number;
  currency: string;
  psp: string;
  pspPayload: Record<string, any>;
  regionCode: string;
  agencyId?: string;
  requesterId?: string;
  idempotencyKey?: string;
}

export interface VirtualCardRequest {
  walletId: string;
  ownerId: string;
  type: 'debit' | 'credit';
  dailyLimit?: number;
  monthlyLimit?: number;
  mccWhitelist?: string[];
  isCampaignCard?: boolean;
  campaignRef?: string;
  expiresAt?: Date;
}

// ── Payments Service ──────────────────────────────────────────
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly MIN_TRANSFER = 0.01;
  private readonly MAX_SINGLE_TX = 1_000_000;
  private readonly cardEncKey: Buffer;

  constructor(
    @InjectRepository(Wallet) private wallets: Repository<Wallet>,
    @InjectRepository(Transaction) private transactions: Repository<Transaction>,
    @InjectRepository(LedgerEntry) private ledger: Repository<LedgerEntry>,
    @InjectRepository(EscrowAccount) private escrow: Repository<EscrowAccount>,
    @InjectRepository(VirtualCard) private cards: Repository<VirtualCard>,
    @InjectRepository(CardTransaction) private cardTxs: Repository<CardTransaction>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private dataSource: DataSource,
    private kafka: KafkaProducerService,
    private region: RegionService,
    private kiki: KikiService,
    private audit: AuditService,
    private paystack: PaystackProvider,
    private flutterwave: FlutterwaveProvider,
    private stripe: StripeProvider,
    private openBanking: OpenBankingProvider,
    private paypal: PaypalProvider,
    private wise: WiseProvider,
  ) {
    const encKey = this.config.get<string>('CARD_ENCRYPTION_KEY')
      ?? this.config.get<string>('PAYMENT_SERVICE_SECRET')
      ?? this.config.get<string>('JWT_SECRET');
    this.cardEncKey = crypto.createHash('sha256').update(encKey ?? 'nextroof-card-encryption').digest();
    if (!encKey) {
      this.logger.warn('CARD_ENCRYPTION_KEY not set — using derived key; configure a stable 32-byte hex key in production');
    }
  }

  // ══════════════════════════════════════════════════════════
  // WALLET MANAGEMENT
  // ══════════════════════════════════════════════════════════
  /**
   * Returns the wallet matching the given id/owner, or lazily creates one
   * for existing users who predate automatic wallet provisioning on signup
   * (avoids a hard 404 on /payments/wallets/my and /payments/wallets/:id).
   */
  private async getOrCreateWallet(
    requesterId: string,
    opts: { walletId?: string; ownerType?: string; currency?: string; regionCode?: string } = {},
  ): Promise<any> {
    const existing = opts.walletId
      ? await this.wallets.findOne({ where: { id: opts.walletId } })
      : await this.wallets.findOne({
          where: { ownerId: requesterId },
          order: { createdAt: 'ASC' },
        });
    if (existing) return existing;

    // If an id was supplied, someone may have created a wallet for this user
    // under a different id — fall back to that rather than minting a new one.
    if (opts.walletId) {
      const byOwner = await this.wallets.findOne({
        where: { ownerId: requesterId },
        order: { createdAt: 'ASC' },
      });
      if (byOwner) return byOwner;
    }

    const currency = opts.currency ?? this.regionCurrency(opts.regionCode);
    const regionCode = opts.regionCode ?? 'GB';
    const wallet = this.wallets.create({
      id: opts.walletId,
      ownerId: requesterId,
      ownerType: opts.ownerType ?? 'tenant',
      currency,
      regionCode,
      status: 'active',
      ledgerRef: crypto.randomUUID(),
    });
    return this.wallets.save(wallet);
  }

  private regionCurrency(code?: string): string {
    const defaults: Record<string, string> = {
      GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
      US: 'USD', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR',
      SG: 'SGD', HK: 'HKD', IN: 'INR', JP: 'JPY', KR: 'KRW', CA: 'CAD',
      AU: 'AUD', MY: 'MYR', ID: 'IDR', TH: 'THB', PH: 'PHP',
    };
    return defaults[(code ?? 'GB').toUpperCase()] ?? 'GBP';
  }

  async getWallet(walletId: string, requesterId: string): Promise<any> {
    const wallet = await this.getOrCreateWallet(requesterId, { walletId });
    if (wallet.id !== walletId) {
      return wallet;
    }
    if (wallet.ownerId !== requesterId) throw new ForbiddenException('Access denied');
    return wallet;
  }

  async getWalletByOwner(ownerId: string, regionCode?: string): Promise<any> {
    const wallet = await this.getOrCreateWallet(ownerId, { regionCode });
    return {
      ...wallet,
      pending: Number(wallet.pendingIn) - Number(wallet.pendingOut),
      balance: Number(wallet.balance),
    };
  }
  
  async getTransactions(walletId: string, requesterId: string, page: number = 1, limit: number = 50, agencyId?: string): Promise<{ data: Transaction[]; total: number }> {
    const wallet = await this.wallets.findOne({ where: { id: walletId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.ownerType !== 'platform' && wallet.ownerId !== requesterId && !(agencyId && wallet.agencyId === agencyId)) {
      throw new ForbiddenException('Access denied');
    }
    const [data, total] = await this.transactions.findAndCount({
      where: { walletId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total };
  }

  async getWalletBalance(walletId: string): Promise<{
    available: number;
    pending: number;
    total: number;
    currency: string;
  }> {
    const wallet = await this.wallets.findOne({ where: { id: walletId } });
    if (!wallet) throw new NotFoundException();
    return {
      available: Number(wallet.balance),
      pending: Number(wallet.pendingIn) - Number(wallet.pendingOut),
      total: Number(wallet.balance) + Number(wallet.pendingIn) - Number(wallet.pendingOut),
      currency: wallet.currency,
    };
  }

  // ══════════════════════════════════════════════════════════
  // TOP-UP (PSP INBOUND)
  // ══════════════════════════════════════════════════════════
  async initiateTopup(req: TopupRequest): Promise<{ reference: string; checkoutUrl?: string; metadata: any }> {
    const wallet = await this.wallets.findOne({ where: { id: req.walletId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.status !== 'active') throw new BadRequestException('Wallet is not active');
    if (req.requesterId && wallet.ownerType !== 'platform' && wallet.ownerId !== req.requesterId
        && !(req.agencyId && wallet.agencyId === req.agencyId)) {
      throw new ForbiddenException('Access denied: top-up wallet does not belong to you');
    }

    const currency = req.currency ?? wallet.currency;
    if (currency !== wallet.currency) {
      throw new BadRequestException(`Wallet currency is ${wallet.currency}; cross-currency top-ups are not supported`);
    }

    // Idempotency: a caller-supplied key prevents duplicate PSP charges on retry.
    if (req.idempotencyKey) {
      const existing = await this.transactions.findOne({
        where: {
          walletId: wallet.id,
          type: 'topup',
          status: 'pending',
          metadata: Raw(() => `"metadata"::jsonb->>'idempotencyKey' = :key`, { key: req.idempotencyKey }),
        },
      });
      if (existing) {
        return {
          reference: existing.pspRef ?? existing.reference,
          checkoutUrl: (existing.metadata as any)?.checkoutUrl,
          metadata: { reused: true, transactionId: existing.id },
        };
      }
    }

    const regionCode = req.regionCode ?? wallet.regionCode ?? 'GB';
    const ref = `NR-T-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    const regionProfile = await this.region.getProfile(regionCode);
    if (!regionProfile.allowedPsps.includes(req.psp)) {
      throw new BadRequestException(`PSP ${req.psp} not supported in ${regionCode}`);
    }

    // Fraud check before accepting funds
    const fraud = await this.kiki.assessFraud('transaction', wallet.id, {
      amount: req.amount,
      avgTxAmount: await this.getAvgTxAmount(wallet.id),
      txCountLastHour: await this.getTxCountLastHour(wallet.id),
      countryCode: regionCode,
      registeredCountry: wallet.regionCode,
    });

    if (fraud.shouldAutoFreeze) {
      await this.freezeWallet(wallet.id, 'Fraud detection auto-freeze');
      throw new ForbiddenException('Transaction blocked due to fraud risk');
    }

    // Route to appropriate PSP
    let pspResult: any;
    switch (req.psp) {
      case 'paystack':
        pspResult = await this.paystack.initializeTransaction({
          email: wallet.ownerEmail || 'system@nextroof.co.uk',
          amount: req.amount,
          currency,
          reference: ref,
          metadata: { walletId: wallet.id },
        });
        break;
      case 'flutterwave':
        pspResult = await this.flutterwave.initiatePayment({
          amount: req.amount,
          currency,
          txRef: ref,
          email: wallet.ownerEmail || 'system@nextroof.co.uk',
          name: wallet.ownerId,
          redirectUrl: `${this.config.get('FRONTEND_URL') ?? 'https://nextroof.co.uk'}/payments/verify?reference=${ref}`,
          meta: { walletId: wallet.id, reference: ref },
        });
        break;
      case 'stripe':
        pspResult = await this.stripe.createCheckoutSession({
          amount: req.amount,
          currency,
          reference: ref,
          successUrl: `${this.config.get('FRONTEND_URL') ?? 'https://nextroof.co.uk'}/payments/verify?reference=${ref}&status=success`,
          cancelUrl: `${this.config.get('FRONTEND_URL') ?? 'https://nextroof.co.uk'}/payments/verify?reference=${ref}&status=cancelled`,
        });
        break;
      case 'paypal':
        pspResult = await this.paypal.createOrder({
          amount: req.amount,
          currency,
          reference: ref,
          returnUrl: `${this.config.get('FRONTEND_URL') ?? 'https://nextroof.co.uk'}/payments/verify?reference=${ref}&status=success`,
          cancelUrl: `${this.config.get('FRONTEND_URL') ?? 'https://nextroof.co.uk'}/payments/verify?reference=${ref}&status=cancelled`,
        });
        break;
      case 'open_banking':
        pspResult = await this.openBanking.initiatePayment({
          amount: req.amount,
          currency,
          walletId: wallet.id,
          payee: (req.pspPayload as any)?.recipient
            ? {
                name: (req.pspPayload as any).recipient.name,
                bacs: (req.pspPayload as any).recipient.bacs ?? (
                  (req.pspPayload as any).recipient.account || (req.pspPayload as any).recipient.accountNumber
                    ? {
                        account: (req.pspPayload as any).recipient.account ?? (req.pspPayload as any).recipient.accountNumber,
                        sort_code: (req.pspPayload as any).recipient.sort_code ?? (req.pspPayload as any).recipient.sortCode,
                      }
                    : undefined
                ),
                iban: (req.pspPayload as any).recipient.iban,
                ach:  (req.pspPayload as any).recipient.ach,
              }
            : undefined,
        });
        break;
      default:
        throw new BadRequestException(`Unsupported PSP: ${req.psp}`);
    }

    const pspRef = pspResult?.reference ?? ref;
    const checkoutUrl = pspResult?.checkoutUrl ?? pspResult?.authorization_url ?? pspResult?.url ?? pspResult?.link;

    // Create pending transaction
    const tx = await this.transactions.save({
      agencyId: wallet.agencyId ?? req.agencyId,
      walletId: wallet.id,
      type: 'topup',
      direction: 'credit',
      amount: req.amount,
      currency,
      psp: req.psp,
      pspRef,
      reference: ref,
      status: 'pending',
      description: `Wallet top-up via ${req.psp}`,
      metadata: { regionCode, idempotencyKey: req.idempotencyKey ?? null, checkoutUrl },
    } as any);

    // Increment pending balance
    await this.wallets.increment({ id: wallet.id }, 'pendingIn', req.amount);

    await this.kafka.emit('payments.topup.initiated', { walletId: wallet.id, txId: tx.id, amount: req.amount, psp: req.psp });

    return { reference: pspRef, checkoutUrl, metadata: pspResult };
  }

  // ══════════════════════════════════════════════════════════
  // INTERNAL TRANSFER (DOUBLE-ENTRY LEDGER)
  // ══════════════════════════════════════════════════════════
  async transfer(req: TransferRequest, actorId: string, agencyId?: string): Promise<{ transactionId: string }> {
    const { fromWalletId: requestedFromWalletId, toWalletId, amount, description, tenancyId } = req;
    const type = req.type || 'transfer';
    const fee = 0; // Default platform fee

    if (amount < this.MIN_TRANSFER) throw new BadRequestException('Amount below minimum');
    if (amount > this.MAX_SINGLE_TX) throw new BadRequestException('Amount exceeds single transaction limit');

    let fromWalletId = requestedFromWalletId;
    if (!fromWalletId) {
      const mine = await this.getOrCreateWallet(actorId);
      fromWalletId = mine.id;
    } else if (actorId !== 'system') {
      // IDOR guard: a user may only move funds out of wallets they own
      // (or wallets belonging to their agency). Platform escrow wallets and
      // internal 'system' sweeps are the explicit exceptions.
      const sourceWallet = await this.wallets.findOne({ where: { id: requestedFromWalletId } });
      if (!sourceWallet) throw new NotFoundException('Source wallet not found');
      const allowed = sourceWallet.ownerType === 'platform'
        || sourceWallet.ownerId === actorId
        || (agencyId && sourceWallet.agencyId === agencyId);
      if (!allowed) throw new ForbiddenException('Access denied: wallet does not belong to you');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction('SERIALIZABLE');

    try {
      // Lock wallets for update
      const [fromWallet, toWallet] = await Promise.all([
        queryRunner.manager.findOne(Wallet, { where: { id: fromWalletId }, lock: { mode: 'pessimistic_write' } }),
        queryRunner.manager.findOne(Wallet, { where: { id: toWalletId }, lock: { mode: 'pessimistic_write' } }),
      ]);

      if (!fromWallet) throw new NotFoundException('Source wallet not found');
      if (!toWallet) throw new NotFoundException('Destination wallet not found');
      if (fromWallet.status !== 'active') throw new ForbiddenException('Source wallet is not active');
      if (toWallet.status !== 'active') throw new ForbiddenException('Destination wallet is not active');

      const currency = req.currency || fromWallet.currency;

      // Balance check
      if (Number(fromWallet.balance) < (amount + fee)) {
        throw new BadRequestException('Insufficient wallet balance');
      }

      // Daily limit check
      if (fromWallet.dailyLimit) {
        const todaySpent = await this.getTodaySpend(fromWalletId);
        if (todaySpent + amount > Number(fromWallet.dailyLimit)) {
          throw new BadRequestException('Daily transfer limit exceeded');
        }
      }

      // FX if needed
      let fxRate = 1;
      let fxFrom: string | null = null;
      if (fromWallet.currency !== toWallet.currency) {
        fxRate = await this.getFxRate(fromWallet.currency, toWallet.currency);
        fxFrom = fromWallet.currency;
      }

      const toAmount = amount * fxRate;
      const txRef = crypto.randomUUID();

      // Debit source
      const debitTx = await queryRunner.manager.save(Transaction, {
        agencyId: fromWallet.agencyId ?? toWallet.agencyId ?? agencyId,
        walletId: fromWalletId,
        propertyId: null,
        tenancyId,
        type,
        direction: 'debit',
        amount,
        currency,
        status: 'settled',
        description: description || `Transfer to ${toWallet.ledgerRef}`,
        settledAt: new Date(),
        reference: `TR-${txRef}-D`,
        metadata: { counterpartyWalletId: toWalletId, fxRate: 1, fxFrom: null, ledgerEntryId: txRef, fee: 0, netAmount: amount },
      } as any);

      // Credit destination
      const creditTx = await queryRunner.manager.save(Transaction, {
        agencyId: toWallet.agencyId ?? fromWallet.agencyId ?? agencyId,
        walletId: toWalletId,
        propertyId: null,
        tenancyId,
        type,
        direction: 'credit',
        amount: toAmount,
        currency: toWallet.currency,
        status: 'settled',
        description: description || `Transfer from ${fromWallet.ledgerRef}`,
        settledAt: new Date(),
        reference: `TR-${txRef}-C`,
        metadata: { counterpartyWalletId: fromWalletId, fxRate, fxFrom, ledgerEntryId: txRef, fee: 0, netAmount: toAmount },
      } as any);

      // Update balances
      await queryRunner.manager.decrement(Wallet, { id: fromWalletId }, 'balance', amount);
      await queryRunner.manager.increment(Wallet, { id: toWalletId }, 'balance', toAmount);

      // Ledger entries (double-entry)
      const newFromBalance = Number(fromWallet.balance) - amount;
      const newToBalance = Number(toWallet.balance) + toAmount;

      await queryRunner.manager.save(LedgerEntry, [
        { walletId: fromWalletId, transactionId: (debitTx as any).id, entryType: 'debit', amount, balanceAfter: newFromBalance, currency, description, postedAt: new Date() },
        { walletId: toWalletId, transactionId: (creditTx as any).id, entryType: 'credit', amount: toAmount, balanceAfter: newToBalance, currency: toWallet.currency, description, postedAt: new Date() },
      ] as any);

      await queryRunner.commitTransaction();

      await this.audit.log({
        userId: actorId,
        action: 'PAYMENT_INITIATED',
        resource: 'Wallet',
        resourceId: fromWalletId,
        metadata: { toWalletId, amount, currency, type },
      });

      await this.kafka.emit('payments.transfer.completed', {
        debitTxId: (debitTx as any).id, creditTxId: (creditTx as any).id,
        fromWalletId, toWalletId, amount, currency, tenancyId,
      });
      // Metrics/notifications consumers subscribe to the canonical
      // 'payments.transaction.completed' topic — publish both so they actually fire.
      await this.kafka.emit('payments.transaction.completed', {
        debitTxId: (debitTx as any).id, creditTxId: (creditTx as any).id,
        fromWalletId, toWalletId, amount, currency, tenancyId,
      });

      return { transactionId: (debitTx as any).id };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  // ══════════════════════════════════════════════════════════
  // SMART ESCROW
  // ══════════════════════════════════════════════════════════
  async createEscrow(data: {
    tenancyId: string;
    type: string;
    amount: number;
    currency: string;
    fromWalletId: string;
    releaseWalletId: string;
    trigger: string;
    blockchainEnabled?: boolean;
  }, actorId?: string, agencyId?: string): Promise<{ escrowId: string; txId: string }> {
    // Ownership check: the actor must control the source wallet (or be an agency
    // staff with access), preventing arbitrary wallet drains.
    if (actorId && actorId !== 'system') {
      const fromWallet = await this.wallets.findOne({ where: { id: data.fromWalletId } });
      if (!fromWallet) throw new NotFoundException('Source wallet not found');
      const allowed = fromWallet.ownerType === 'platform'
        || fromWallet.ownerId === actorId
        || (agencyId && fromWallet.agencyId === agencyId);
      if (!allowed) throw new ForbiddenException('Access denied: not your wallet');
    }

    const currency = data.currency;
    const releaseWalletId = data.releaseWalletId ?? data.fromWalletId;

    const platformWallet = await this.wallets.findOne({ where: { ownerType: 'platform', currency } });
    if (!platformWallet) throw new BadRequestException('Platform escrow wallet not configured');

    const { transactionId } = await this.transfer({
      fromWalletId: data.fromWalletId,
      toWalletId: platformWallet.id,
      amount: data.amount,
      currency,
      type: 'escrow_hold',
      description: `Escrow: ${data.type} for tenancy ${data.tenancyId}`,
      tenancyId: data.tenancyId,
    }, 'system');

    const escrowAccount = await this.escrow.save({
      tenancyId: data.tenancyId,
      type: data.type,
      amount: data.amount,
      currency,
      status: 'held',
      smartReleaseTrigger: data.trigger,
      releaseToWalletId: releaseWalletId,
    });

    await this.kafka.emit('payments.escrow.created', { escrowId: escrowAccount.id, tenancyId: data.tenancyId, amount: data.amount });

    return { escrowId: escrowAccount.id, txId: transactionId };
  }

  async releaseEscrow(escrowId: string, actorId: string, agencyId?: string): Promise<{ txId: string }> {
    const escrowAccount = await this.escrow.findOne({ where: { id: escrowId, status: 'held' } });
    if (!escrowAccount) throw new NotFoundException('Escrow not found or already released');

    // Server-side party check: only the landlord, agent, or someone in the
    // tenancy's agency may release escrow funds.
    const parties = await this.dataSource.query(
      `SELECT "landlordId", "agentId", "agencyId" FROM tenancy.tenancies WHERE id = $1`,
      [escrowAccount.tenancyId],
    ).then((r: any[]) => r?.[0]);
    if (parties) {
      const allowed = actorId === parties.landlordId
        || actorId === parties.agentId
        || (agencyId && parties.agencyId === agencyId);
      if (!allowed) throw new ForbiddenException('Access denied: not a party to this tenancy');
    }

    const platformWallet = await this.wallets.findOne({ where: { ownerType: 'platform', currency: escrowAccount.currency } });

    const { transactionId } = await this.transfer({
      fromWalletId: platformWallet.id,
      toWalletId: escrowAccount.releaseToWalletId,
      amount: Number(escrowAccount.amount),
      currency: escrowAccount.currency,
      type: 'escrow_release',
      description: `Escrow release: ${escrowAccount.type}`,
      tenancyId: escrowAccount.tenancyId,
    }, actorId);

    await this.escrow.update(escrowId, { status: 'released', releasedAt: new Date() });
    await this.kafka.emit('payments.escrow.released', { escrowId, txId: transactionId, amount: escrowAccount.amount });

    return { txId: transactionId };
  }

  // ══════════════════════════════════════════════════════════
  // VIRTUAL CARDS
  // ══════════════════════════════════════════════════════════
  async issueVirtualCard(req: VirtualCardRequest, actorId: string): Promise<{ cardId: string; lastFour: string }> {
    // No real card-issuing rail is configured (Stripe Issuing/Marqeta/Galileo).
    // Refuse to mint PRNG card numbers instead of issuing fake card data.
    const cardProvider = this.config.get<string>('CARD_PROVIDER', '').toLowerCase();
    if (!['stripe', 'marqeta', 'galileo'].includes(cardProvider)) {
      throw new ServiceUnavailableException('Virtual cards are not yet available — no card issuing provider is configured');
    }

    const wallet = await this.wallets.findOne({ where: { id: req.walletId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.ownerId !== actorId) throw new ForbiddenException();

    // Generate card details (in production: integrate with Marqeta/Galileo/Stripe Issuing)
    const pan = this.generateVirtualPan();
    const cvv = Math.floor(Math.random() * 900 + 100).toString();
    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 3);

    const card = await this.cards.save({
      walletId: wallet.id,
      ownerId: actorId,
      type: req.type,
      lastFour: pan.slice(-4),
      expiryMonth: expiry.getMonth() + 1,
      expiryYear: expiry.getFullYear(),
      encryptedPan: this.encryptCardData(pan),
      encryptedCvv: this.encryptCardData(cvv),
      status: 'active',
      dailyLimit: req.dailyLimit,
      monthlyLimit: req.monthlyLimit,
      mccWhitelist: req.mccWhitelist,
      isCampaignCard: req.isCampaignCard || false,
      campaignRef: req.campaignRef,
      expiresAt: req.expiresAt,
    });

    await this.audit.log({
      userId: actorId,
      action: 'CREATE',
      resource: 'VirtualCard',
      resourceId: card.id,
    });

    await this.kafka.emit('payments.virtual_card.issued', { cardId: card.id, walletId: wallet.id });

    return { cardId: card.id, lastFour: pan.slice(-4) };
  }

  async listVirtualCards(actorId: string): Promise<any[]> {
    const rows = await this.cards.find({
      where: { ownerId: actorId },
      order: { createdAt: 'DESC' },
    });
    return rows.map((c) => ({
      id: c.id,
      walletId: c.walletId,
      type: c.type,
      lastFour: c.lastFour,
      expiryMonth: c.expiryMonth,
      expiryYear: c.expiryYear,
      status: c.status,
      dailyLimit: Number(c.dailyLimit),
      monthlyLimit: Number(c.monthlyLimit),
      spentToday: Number(c.spentToday),
      spentMonth: Number(c.spentMonth),
      isCampaignCard: c.isCampaignCard,
      campaignRef: c.campaignRef,
      expiresAt: c.expiresAt,
      createdAt: c.createdAt,
    }));
  }

  async processCardTransaction(data: {
    cardId: string;
    merchantName: string;
    merchantId: string;
    mcc: string;
    amount: number;
    currency: string;
  }): Promise<{ approved: boolean; declineReason?: string }> {
    const card = await this.cards.findOne({ where: { id: data.cardId, status: 'active' } });
    if (!card) return { approved: false, declineReason: 'Card not found or inactive' };

    // Spending limit checks
    if (card.dailyLimit && Number(card.spentToday) + data.amount > Number(card.dailyLimit)) {
      await this.logCardDecline(card, data, 'DAILY_LIMIT_EXCEEDED');
      return { approved: false, declineReason: 'Daily limit exceeded' };
    }
    if (card.monthlyLimit && Number(card.spentMonth) + data.amount > Number(card.monthlyLimit)) {
      await this.logCardDecline(card, data, 'MONTHLY_LIMIT_EXCEEDED');
      return { approved: false, declineReason: 'Monthly limit exceeded' };
    }

    // MCC whitelist check
    if (card.mccWhitelist?.length > 0 && !card.mccWhitelist.includes(data.mcc)) {
      return { approved: false, declineReason: 'Merchant category not permitted' };
    }

    // Fraud scoring
    const fraud = await this.kiki.assessFraud('transaction', card.id, {
      amount: data.amount,
      mcc: data.mcc,
      merchantId: data.merchantId,
      txCountLastHour: await this.getTxCountLastHour(card.walletId),
    });

    if (fraud.fraudScore > 0.7) {
      await this.cards.update(card.id, { status: 'frozen', frozenAt: new Date() });
      await this.kafka.emit('payments.card.auto_frozen', { cardId: card.id, fraudScore: fraud.fraudScore });
      return { approved: false, declineReason: 'Transaction declined: security hold' };
    }

    // Debit wallet
    const wallet = await this.wallets.findOne({ where: { id: card.walletId }, lock: { mode: 'pessimistic_write' } });
    if (Number(wallet.balance) < data.amount) {
      return { approved: false, declineReason: 'Insufficient funds' };
    }

    await this.wallets.decrement({ id: card.walletId }, 'balance', data.amount);
    await this.cards.update(card.id, {
      spentToday: () => `spent_today + ${data.amount}`,
      spentMonth: () => `spent_month + ${data.amount}`,
    });

    const cardTx = await this.cardTxs.save({
      cardId: card.id, ...data, status: 'approved', fraudScore: fraud.fraudScore,
    });

    await this.kafka.emit('payments.card.transaction', { cardTxId: cardTx.id, cardId: card.id, amount: data.amount, approved: true });

    return { approved: true };
  }

  async freezeCard(cardId: string, actorId: string): Promise<void> {
    await this.cards.update({ id: cardId, ownerId: actorId }, { status: 'frozen', frozenAt: new Date() });
    await this.kafka.emit('payments.card.frozen', { cardId, actorId });
  }

  async unfreezeCard(cardId: string, actorId: string): Promise<void> {
    await this.cards.update({ id: cardId, ownerId: actorId }, { status: 'active', frozenAt: null });
  }

  // ══════════════════════════════════════════════════════════
  // OPEN BANKING PAYMENT INITIATION (tenant → landlord, A2A)
  // NextRoof never holds the funds — Plaid moves money directly
  // from the tenant's bank to the verified landlord account.
  // ══════════════════════════════════════════════════════════
  async initiateOpenBankingPayment(data: {
    amount: number;
    currency: string;
    reference?: string;
    walletId?: string;
    tenancyId?: string;
    agencyId?: string;
    payee?: {
      name: string;
      account?: string;
      sort_code?: string;
      bacs?: { account: string; sort_code: string };
      iban?: string;
      ach?: { routing: string; account: string };
    };
    payerBacs?: { account: string; sort_code: string };
  }) {
    const amount = Number(data.amount);
    if (!(amount > 0)) throw new BadRequestException('Amount must be greater than zero');
    if (!data.payee?.name) throw new BadRequestException('payee.name is required — verify the landlord receiving account with Plaid Auth first');
    const hasBankDetails = !!(
      (data.payee?.bacs?.account && data.payee?.bacs?.sort_code) ||
      (data.payee?.account && data.payee?.sort_code) ||
      data.payee?.iban ||
      (data.payee?.ach?.routing && data.payee?.ach?.account)
    );
    if (!hasBankDetails) {
      throw new BadRequestException('payee requires bank details — GBP: bacs {account, sort_code}, EUR: iban, USD: ach {routing, account}');
    }

    const reference = (data.reference ?? `NR-RENT-${Date.now()}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 18);
    const currency  = (data.currency ?? 'GBP').toUpperCase();
    const regionCode = currency === 'USD' ? 'US' : currency === 'EUR' ? 'EU' : 'GB';

    const pspResult = await this.openBanking.initiatePayment({
      amount,
      currency,
      reference,
      walletId: data.walletId,
      tenancyId: data.tenancyId,
      payee: {
        name: data.payee.name,
        bacs: data.payee.bacs ?? (data.payee.sort_code ? { account: data.payee.account, sort_code: data.payee.sort_code } : undefined),
        iban: (data.payee as any).iban,
        ach:  (data.payee as any).ach,
      },
      payerBacs: data.payerBacs,
    });

    const pendingTx = await this.transactions.save({
      agencyId: data.agencyId ?? null,
      walletId: data.walletId ?? null,
      tenancyId: data.tenancyId ?? null,
      type: 'open_banking_rent',
      direction: 'credit',
      amount,
      currency,
      psp: 'open_banking',
      pspRef: pspResult.paymentId,
      reference,
      status: 'pending',
      description: 'Rent payment via Open Banking (Plaid Payment Initiation)',
      metadata: { paymentId: pspResult.paymentId, recipientId: pspResult.recipientId, regionCode, currency },
    } as any);

    await this.kafka.emit('payments.openbanking.initiated', {
      txId: pendingTx.id,
      paymentId: pspResult.paymentId,
      amount,
      currency,
      tenancyId: data.tenancyId ?? null,
    });

    return {
      reference,
      paymentId: pspResult.paymentId,
      paymentToken: pspResult.paymentToken,
      checkoutUrl: pspResult.checkoutUrl,
      status: pspResult.status,
      transactionId: pendingTx.id,
    };
  }

  async getOpenBankingPaymentStatus(paymentId: string) {
    const status = await this.openBanking.getPaymentStatus(paymentId);
    return status;
  }

  /** Simulate payment progression in sandbox (no-op in production). */
  async simulateOpenBankingPayment(paymentId: string, nextStatus: any): Promise<{ ok: boolean; status: string; note?: string }> {
    return this.openBanking.simulatePayment(paymentId, nextStatus);
  }

  /** Handles Plaid Payment Initiation webhooks (status updates). */
  async handlePlaidWebhook(payload: string, signature: string): Promise<void> {
    // Plaid webhook verification: the `Plaid-Verification` header is
    // base64(JSON({ v1: base64(HMAC-SHA256(verifyToken, body)) })). Fail closed
    // if the token is unset or the signature doesn't match — otherwise a forged
    // webhook could settle rent rows.
    const verifyToken = this.config.get<string>('PLAID_WEBHOOK_VERIFY_TOKEN');
    if (!verifyToken) {
      this.logger.error('PLAID_WEBHOOK_VERIFY_TOKEN not configured — rejecting webhook (fail closed)');
      throw new ForbiddenException('Webhook verification not configured');
    }
    if (!signature) throw new ForbiddenException('Missing webhook signature');
    let receivedV1: string | null = null;
    try {
      const decoded = JSON.parse(Buffer.from(signature, 'base64').toString('utf8'));
      receivedV1 = typeof decoded?.v1 === 'string' ? decoded.v1 : null;
    } catch {
      receivedV1 = null;
    }
    const expectedV1 = crypto.createHmac('sha256', verifyToken).update(payload).digest('base64');
    const a = Buffer.from(receivedV1 ?? '', 'utf8');
    const b = Buffer.from(expectedV1, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new ForbiddenException('Invalid webhook signature');
    }

    const body = this.parseJsonBodySafe(payload);
    if (!body) return;

    const webhookType = body.webhook_type;
    if (webhookType !== 'PAYMENT_INITIATION') {
      this.logger.debug(`Ignoring non payment-initiation Plaid webhook: ${webhookType}`);
      return;
    }

    const { webhook_code: event, payment_id: paymentId } = body;
    const paymentStatus = body.payment_status ?? body.status;

    this.logger.log(`Plaid payment webhook: event=${event} paymentId=${paymentId} status=${paymentStatus ?? 'n/a'}`);

    if (event === 'PAYMENT_INITIATION_PAYMENT_STATUS_UPDATE' || event === 'PAYMENT_INITIATION_PAYMENT_CREATED') {
      if (!paymentId) return;
      const status = paymentStatus ?? (await this.openBanking.getPaymentStatus(paymentId)).status;

      if (status === 'PAYMENT_STATUS_SETTLED' || status === 'PAYMENT_STATUS_EXECUTED') {
        await this.settleOpenBankingPayment(paymentId, status);
      } else if (this.openBanking.isTerminalStatus(status)) {
        await this.transactions.update(
          { pspRef: paymentId, status: 'pending', type: 'open_banking_rent' },
          { status: 'failed', settledAt: new Date(), metadata: { ...((await this.transactions.findOne({ where: { pspRef: paymentId } }))?.metadata ?? {}), failureReason: `Plaid payment ${status}` } as any },
        );
        await this.kafka.emit('payments.openbanking.failed', { paymentId, status }).catch(() => {});
      }
    }

    if (event === 'PAYMENT_INITIATION_PAYMENT_ERROR') {
      await this.transactions.update(
        { pspRef: paymentId, status: 'pending', type: 'open_banking_rent' },
        { status: 'failed', settledAt: new Date(), metadata: { ...((await this.transactions.findOne({ where: { pspRef: paymentId } }))?.metadata ?? {}), failureReason: body.error?.error_message ?? 'Plaid payment error' } as any },
      );
      await this.kafka.emit('payments.openbanking.failed', { paymentId, error: body.error }).catch(() => {});
    }
  }

  private async settleOpenBankingPayment(paymentId: string, status: string): Promise<void> {
    const tx = await this.transactions.findOne({ where: { pspRef: paymentId, status: 'pending' } });
    if (!tx) return;

    await this.transactions.update(tx.id, { status: 'settled', settledAt: new Date(), metadata: { ...(tx.metadata ?? {}), paymentStatus: status } as any });

    if (tx.walletId) {
      await this.wallets.increment({ id: tx.walletId }, 'balance', Number(tx.amount));
      const wallet = await this.wallets.findOne({ where: { id: tx.walletId } });
      if (wallet) {
        await this.ledger.save({
          walletId: tx.walletId, transactionId: tx.id,
          entryType: 'credit', amount: tx.amount,
          balanceAfter: wallet.balance, currency: tx.currency,
          description: 'Rent payment settled via Open Banking (Plaid Payment Initiation)',
          postedAt: new Date(),
        } as any);
      }
    }

    await this.kafka.emit('payments.openbanking.completed', {
      txId: tx.id, paymentId, amount: Number(tx.amount), currency: tx.currency, tenancyId: tx.tenancyId ?? null,
    });

    await this.logRentReachFee(tx, paymentId);
  }

  // ══════════════════════════════════════════════════════════
  // RENT-REACH TRANSACTION FEE (agency/landlord fee rail)
  // 0.25% of the rent, capped — billed on the separate fee rail,
  // never deducted from the tenant→landlord rent transfer.
  // ══════════════════════════════════════════════════════════
  private readonly RENT_REACH_FEE = { rate: 0.0025, cap: 5.0 };

  private computeRentReachFee(amount: number): number {
    const fee = Math.min(Number(amount) * this.RENT_REACH_FEE.rate, this.RENT_REACH_FEE.cap);
    return Math.round(fee * 100) / 100;
  }

  private async logRentReachFee(tx: Transaction, providerRef: string): Promise<void> {
    const fee = this.computeRentReachFee(Number(tx.amount));
    if (!(fee > 0)) return;
    await this.logUsage({
      agencyId: tx.agencyId,
      tenancyId: tx.tenancyId,
      provider: 'nextroof',
      product: 'transaction_fee',
      currency: tx.currency ?? 'GBP',
      costApplied: 0,
      priceApplied: fee,
      reference: tx.reference,
      metadata: { type: 'rentCollection', txId: tx.id, providerRef, rate: this.RENT_REACH_FEE.rate, cap: this.RENT_REACH_FEE.cap },
    });
  }

  /** Writes a metered usage row to the billing ledger (same DB, billing schema). */
  private async logUsage(row: {
    userId?: string | null;
    agencyId?: string | null;
    tenancyId?: string | null;
    provider: string;
    product: string;
    currency: string;
    costApplied: number | null;
    priceApplied: number;
    reference?: string | null;
    metadata?: Record<string, any>;
  }): Promise<void> {
    try {
      await this.dataSource.query(
        `INSERT INTO billing.ob_usage_logs
           ("userId","agencyId","tenancyId",provider,product,currency,"costApplied","priceApplied",reference,metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          row.userId ?? null, row.agencyId ?? null, row.tenancyId ?? null,
          row.provider, row.product, row.currency,
          row.costApplied, row.priceApplied, row.reference ?? null,
          JSON.stringify(row.metadata ?? {}),
        ],
      );
    } catch (e: any) {
      this.logger.warn(`Failed to write usage row (${row.product}): ${e?.message}`);
    }
  }

  // ══════════════════════════════════════════════════════════
  // USD RENT VIA STRIPE ACH DIRECT DEBIT
  // Plaid Payment Initiation has no US ACH — this is the USD rail.
  // Tenant authorises a bank debit; funds settle via Stripe.
  // ══════════════════════════════════════════════════════════
  async initiateUsAchRent(data: {
    amount: number;
    reference?: string;
    walletId?: string;
    tenancyId?: string;
    agencyId?: string;
  }) {
    const amount = Number(data.amount);
    if (!(amount > 0)) throw new BadRequestException('Amount must be greater than zero');

    const reference = (data.reference ?? `NR-USACH-${Date.now()}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 18);
    const pi = await this.stripe.createUsAchPaymentIntent({
      amount,
      metadata: {
        kind: 'us_ach_rent',
        reference,
        agencyId: data.agencyId ?? '',
        tenancyId: data.tenancyId ?? '',
      },
    });

    const pendingTx = await this.transactions.save({
      agencyId: data.agencyId ?? null,
      walletId: data.walletId ?? null,
      tenancyId: data.tenancyId ?? null,
      type: 'usd_ach_rent',
      direction: 'credit',
      amount,
      currency: 'USD',
      psp: 'stripe',
      pspRef: pi.id,
      reference,
      status: 'pending',
      description: 'Rent payment via USD ACH Direct Debit (Stripe)',
      metadata: { paymentIntentId: pi.id, regionCode: 'US', currency: 'USD', rail: 'stripe_ach' },
    } as any);

    await this.kafka.emit('payments.usdach.initiated', {
      txId: pendingTx.id, paymentIntentId: pi.id, amount, tenancyId: data.tenancyId ?? null,
    });

    return {
      reference,
      paymentIntentId: pi.id,
      clientSecret: pi.client_secret,
      status: pi.status,
      transactionId: pendingTx.id,
    };
  }

  async confirmUsAchRent(paymentIntentId: string, paymentMethod?: string) {
    const pi = await this.stripe.confirmPaymentIntent(paymentIntentId, paymentMethod);
    return { paymentIntentId: pi.id, status: pi.status, clientSecret: pi.client_secret };
  }

  private async settleUsdAchRent(paymentIntentId: string): Promise<void> {
    const tx = await this.transactions.findOne({ where: { pspRef: paymentIntentId, status: 'pending', type: 'usd_ach_rent' } });
    if (!tx) return;

    await this.transactions.update(tx.id, {
      status: 'settled',
      settledAt: new Date(),
      metadata: { ...(tx.metadata ?? {}), paymentStatus: 'succeeded' } as any,
    });

    if (tx.walletId) {
      await this.wallets.increment({ id: tx.walletId }, 'balance', Number(tx.amount));
      const wallet = await this.wallets.findOne({ where: { id: tx.walletId } });
      if (wallet) {
        await this.ledger.save({
          walletId: tx.walletId, transactionId: tx.id,
          entryType: 'credit', amount: tx.amount,
          balanceAfter: wallet.balance, currency: tx.currency,
          description: 'USD rent settled via Stripe ACH',
          postedAt: new Date(),
        } as any);
      }
    }

    await this.kafka.emit('payments.usdach.completed', {
      txId: tx.id, paymentIntentId, amount: Number(tx.amount), currency: tx.currency, tenancyId: tx.tenancyId ?? null,
    });

    await this.logRentReachFee(tx, paymentIntentId);
  }

  // ══════════════════════════════════════════════════════════
  // WISE — cross-border / diaspora payout rail
  // ══════════════════════════════════════════════════════════
  async createWiseQuote(req: Parameters<WiseProvider['createQuote']>[0]) {
    return this.wise.createQuote(req);
  }

  async createWiseRecipient(data: Parameters<WiseProvider['createRecipient']>[0]) {
    return this.wise.createRecipient(data);
  }

  async createWiseTransfer(data: Parameters<WiseProvider['createTransfer']>[0]) {
    return this.wise.createTransfer(data);
  }

  async getWiseTransferStatus(transferId: string) {
    return this.wise.getTransferStatus(transferId);
  }

  async getWiseBalances() {
    return this.wise.getBalances();
  }

  async getWiseBankDetails(currency: string) {
    return this.wise.getWiseBankDetails(currency);
  }

  private parseJsonBodySafe(payload: string): any | null {
    if (!payload) return null;
    try { return JSON.parse(payload); } catch {
      this.logger.warn('Unparseable Plaid webhook payload');
      return null;
    }
  }

  // ══════════════════════════════════════════════════════════
  // PSP WEBHOOK HANDLERS
  // ══════════════════════════════════════════════════════════
  async handlePaystackWebhook(payload: string, signature: string): Promise<void> {
    const valid = this.paystack.verifyWebhook(payload, signature);
    if (!valid) throw new ForbiddenException('Invalid webhook signature');

    let body: any;
    try { body = JSON.parse(payload); } catch { return; }

    if (body.event === 'charge.success' && body.data?.reference) {
      await this.settleTopup(body.data.reference, 'paystack');
    }
  }

  async handleStripeWebhook(payload: string, signature: string): Promise<void> {
    const event = this.stripe.constructWebhookEvent(payload, signature);
    const object = event.data.object as any;
    if (event.type === 'payment_intent.succeeded' && object?.metadata?.kind === 'us_ach_rent') {
      await this.settleUsdAchRent(object.id);
      return;
    }
    if (event.type === 'payment_intent.succeeded' || event.type === 'checkout.session.completed') {
      const reference = object?.metadata?.reference;
      if (reference) await this.settleTopup(reference, 'stripe');
    }
  }

  async handleFlutterwaveWebhook(payload: string, signature: string): Promise<void> {
    const expected = this.config.get<string>('FLUTTERWAVE_WEBHOOK_HASH');
    if (!expected) {
      this.logger.error('FLUTTERWAVE_WEBHOOK_HASH not configured — rejecting webhook (fail closed)');
      throw new ForbiddenException('Webhook verification not configured');
    }
    if (signature !== expected) throw new ForbiddenException('Invalid webhook signature');

    let body: any;
    try { body = JSON.parse(payload); } catch { return; }

    if (body.event === 'charge.completed' && body.data?.status === 'successful') {
      const reference = body.data.tx_ref ?? body.data.reference;
      if (reference) await this.settleTopup(reference, 'flutterwave');
    }
  }

  async handlePaypalWebhook(payload: string, headers: Record<string, string>): Promise<void> {
    const verified = await this.paypal.verifyWebhook(payload, headers);
    if (!verified) throw new ForbiddenException('Invalid webhook signature');

    let body: any;
    try { body = JSON.parse(payload); } catch { return; }

    if (body.event_type === 'PAYMENT.CAPTURE.COMPLETED') {
      const reference = body.resource?.custom_id ?? body.resource?.invoice_id;
      if (reference) await this.settleTopup(reference, 'paypal');
    }
  }

  // ══════════════════════════════════════════════════════════
  // RENT AUTO-PAYMENT (Scheduled)
  // ══════════════════════════════════════════════════════════
  async processScheduledRentPayments(): Promise<void> {
    this.logger.log('Processing scheduled rent payments...');

    // Find rent schedule entries due today that haven't been processed
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const dueEntries = await this.dataSource.query(
      `SELECT rs.*, t.landlord_wallet_id, t.tenant_wallet_id, t.id as tenancy_id
       FROM rent_schedule_entries rs
       JOIN tenancies t ON rs.tenancy_id = t.id
       WHERE rs.due_date >= $1
         AND rs.due_date < $2
         AND rs.status = 'scheduled'
         AND t.status = 'active'`,
      [today, tomorrow],
    );

    this.logger.log(`Found ${dueEntries.length} rent payments due today`);

    let processed = 0, failed = 0;
    for (const entry of dueEntries) {
      try {
        // Transfer from tenant wallet → escrow
        const { transactionId } = await this.transfer({
          fromWalletId: entry.tenant_wallet_id,
          toWalletId:   entry.landlord_wallet_id,
          amount:       Number(entry.amount),
          currency:     entry.currency,
          type:         'rent',
          description:  `Rent payment — ${today.toISOString().split('T')[0]}`,
          tenancyId:    entry.tenancy_id,
        }, 'system');

        await this.dataSource.query(
          `UPDATE rent_schedule_entries SET status = 'paid', paid_at = NOW(), transaction_id = $1 WHERE id = $2`,
          [transactionId, entry.id],
        );

        await this.kafka.emit('payments.rent.processed', {
          tenancyId:     entry.tenancy_id,
          scheduleId:    entry.id,
          transactionId,
          amount:        Number(entry.amount),
          currency:      entry.currency,
        });

        processed++;
      } catch (err: any) {
        failed++;
        // Mark as failed and emit event for arrears escalation
        await this.dataSource.query(
          `UPDATE rent_schedule_entries SET status = 'failed', failure_reason = $1 WHERE id = $2`,
          [err.message, entry.id],
        ).catch(() => {});

        await this.kafka.emit('payments.rent.failed', {
          tenancyId:  entry.tenancy_id,
          scheduleId: entry.id,
          amount:     Number(entry.amount),
          reason:     err.message,
        }).catch(() => {});

        this.logger.error(`Rent payment failed for schedule ${entry.id}: ${err.message}`);
      }
    }

    this.logger.log(`Rent sweep complete: ${processed} processed, ${failed} failed`);
  }

  // ── Private helpers ───────────────────────────────────────
  private async settleTopup(pspRef: string, psp: string): Promise<void> {
    const tx = await this.transactions.findOne({
      where: [
        { pspRef, status: 'pending' },
        { reference: pspRef, status: 'pending', type: 'topup' },
      ],
    });
    if (!tx) return;

    // Claim the settlement atomically — a concurrent/replayed webhook must
    // not double-credit the wallet.
    const claimed = await this.transactions.update(
      { id: tx.id, status: 'pending' },
      { status: 'settled', settledAt: new Date() },
    );
    if ((claimed.affected ?? 0) === 0) return;

    await this.wallets.decrement({ id: tx.walletId }, 'pendingIn', Number(tx.amount));
    await this.wallets.increment({ id: tx.walletId }, 'balance', Number(tx.amount));

    const wallet = await this.wallets.findOne({ where: { id: tx.walletId } });
    await this.ledger.save({
      walletId: tx.walletId, transactionId: tx.id,
      entryType: 'credit', amount: tx.amount,
      balanceAfter: wallet.balance, currency: tx.currency,
      description: `Top-up via ${psp}`,
      postedAt: new Date(),
    });

    await this.kafka.emit('payments.topup.settled', { txId: tx.id, walletId: tx.walletId, amount: tx.amount });
  }

  private async getFxRate(from: string, to: string): Promise<number> {
    if (from === to) return 1;
    const cacheKey = `fx:${from}:${to}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return parseFloat(cached);

    // Try Flutterwave rates API (same provider used in DiasporaService)
    try {
      const apiKey = this.config.get<string>('FLUTTERWAVE_SECRET_KEY');
      if (apiKey) {
        const res = await (await import('axios')).default.get(
          `https://api.flutterwave.com/v3/transfers/rates?amount=1&destination_currency=${to}&source_currency=${from}`,
          { headers: { Authorization: `Bearer ${apiKey}` }, timeout: 5000 },
        );
        const rate = res.data?.data?.rate;
        if (rate && Number(rate) > 0) {
          await this.redis.setex(cacheKey, 300, rate.toString());
          return Number(rate);
        }
      }
    } catch { /* fall through to fallback */ }

    // Try Open Exchange Rates as secondary
    try {
      const oxrKey = this.config.get<string>('OPEN_EXCHANGE_RATES_APP_ID') ?? this.config.get<string>('OXR_APP_ID');
      if (oxrKey) {
        const res = await (await import('axios')).default.get(
          `https://openexchangerates.org/api/latest.json?app_id=${oxrKey}&base=USD&symbols=${from},${to}`,
          { timeout: 5000 },
        );
        const rates = res.data?.rates;
        if (rates?.[from] && rates?.[to]) {
          const rate = rates[to] / rates[from];
          await this.redis.setex(cacheKey, 300, rate.toString());
          return rate;
        }
      }
    } catch { /* fall through to static fallback */ }

    // Conservative static fallback (updated periodically — not used in prod)
    const staticRates: Record<string, number> = {
      'GBP:NGN': 1850, 'GBP:USD': 1.27, 'GBP:EUR': 1.17, 'GBP:GHS': 17.2,
      'GBP:KES': 165,  'GBP:ZAR': 24.1, 'USD:NGN': 1456, 'USD:GHS': 13.5,
      'USD:KES': 130,  'USD:ZAR': 18.9, 'USD:EUR': 0.92,
    };
    const direct  = staticRates[`${from}:${to}`];
    const inverse = staticRates[`${to}:${from}`];
    const rate    = direct ?? (inverse ? 1 / inverse : 1);
    this.logger.warn(`getFxRate: using static fallback for ${from}:${to} = ${rate}`);
    await this.redis.setex(cacheKey, 60, rate.toString()); // short TTL for fallback
    return rate;
  }

  private async getAvgTxAmount(walletId: string): Promise<number> {
    const result = await this.transactions
      .createQueryBuilder('t')
      .select('AVG(t.amount)', 'avg')
      .where('t.walletId = :walletId', { walletId })
      .andWhere('t.createdAt > NOW() - INTERVAL \'30 days\'')
      .getRawOne();
    return parseFloat(result?.avg || '0');
  }

  private async getTxCountLastHour(walletId: string): Promise<number> {
    return this.transactions.count({
      where: {
        walletId,
        createdAt: MoreThanOrEqual(new Date(Date.now() - 3600000)),
      },
    });
  }

  private async getTodaySpend(walletId: string): Promise<number> {
    const result = await this.transactions
      .createQueryBuilder('t')
      .select('SUM(t.amount)', 'total')
      .where('t.walletId = :walletId AND t.direction = :dir', { walletId, dir: 'debit' })
      .andWhere("DATE(t.createdAt) = CURRENT_DATE")
      .getRawOne();
    return parseFloat(result?.total || '0');
  }

  private async freezeWallet(walletId: string, reason: string): Promise<void> {
    await this.wallets.update(walletId, { status: 'frozen', frozenReason: reason });
    await this.kafka.emit('payments.wallet.frozen', { walletId, reason });
  }

  private generateVirtualPan(): string {
    const bin = '4532'; // Visa-style BIN
    let pan = bin;
    for (let i = 0; i < 11; i++) pan += Math.floor(Math.random() * 10);
    // Luhn checksum
    let sum = 0;
    for (let i = 0; i < pan.length; i++) {
      let digit = parseInt(pan[pan.length - 1 - i]);
      if (i % 2 === 1) { digit *= 2; if (digit > 9) digit -= 9; }
      sum += digit;
    }
    pan += ((10 - (sum % 10)) % 10).toString();
    return pan;
  }

  private encryptCardData(data: string): string {
    // AES-256-GCM authenticated encryption. Key is a 256-bit SHA-256 digest
    // of CARD_ENCRYPTION_KEY (or a stable service secret); set
    // CARD_ENCRYPTION_KEY to a 32-byte hex value in production.
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.cardEncKey, iv);
    const encrypted = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return ['v1', iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join('.');
  }

  private async logCardDecline(card: any, data: any, reason: string): Promise<void> {
    await this.cardTxs.save({
      cardId: card.id, ...data, status: 'declined', declinedReason: reason,
    });
  }

  // ══════════════════════════════════════════════════════════
  // STATEMENT GENERATION
  // ══════════════════════════════════════════════════════════
  async generateStatement(walletId: string, requesterId: string, from: Date, to: Date, agencyId?: string): Promise<LedgerStatement> {
    const wallet = await this.wallets.findOne({ where: { id: walletId } });
    if (!wallet) throw new NotFoundException('Wallet not found');
    if (wallet.ownerType !== 'platform' && wallet.ownerId !== requesterId && !(agencyId && wallet.agencyId === agencyId)) {
      throw new ForbiddenException('Access denied');
    }
    const entries = await this.ledger.find({
      where: { walletId, postedAt: Between(from, to) },
      order: { postedAt: 'ASC' },
    });

    const credits = entries.filter(e => e.entryType === 'credit').reduce((s, e) => s + Number(e.amount), 0);
    const debits = entries.filter(e => e.entryType === 'debit').reduce((s, e) => s + Number(e.amount), 0);

    return {
      walletId,
      from, to,
      openingBalance: entries[0] ? Number(entries[0].balanceAfter) - (entries[0].entryType === 'credit' ? Number(entries[0].amount) : -Number(entries[0].amount)) : 0,
      closingBalance: entries[entries.length - 1]?.balanceAfter || 0,
      totalCredits: credits,
      totalDebits: debits,
      entries: entries.map(e => ({
        date: e.postedAt,
        description: e.description,
        type: e.entryType,
        amount: e.amount,
        balance: e.balanceAfter,
        reference: e.transactionId,
      })),
    };
  }
}

export interface LedgerStatement {
  walletId: string;
  from: Date;
  to: Date;
  openingBalance: number;
  closingBalance: number;
  totalCredits: number;
  totalDebits: number;
  entries: any[];
}
