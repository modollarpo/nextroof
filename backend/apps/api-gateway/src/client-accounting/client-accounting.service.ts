import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, MoreThanOrEqual, LessThanOrEqual, Between } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { ClientLedger, ClientLedgerEntry, Invoice, ClientStatement } from './client-accounting.entity';
import { User, Property } from '../common/entities/entities';

@Injectable()
export class ClientAccountingService {
  private readonly logger = new Logger(ClientAccountingService.name);

  constructor(
    @InjectRepository(ClientLedger) private ledgers: Repository<ClientLedger>,
    @InjectRepository(ClientLedgerEntry) private entries: Repository<ClientLedgerEntry>,
    @InjectRepository(Invoice) private invoices: Repository<Invoice>,
    @InjectRepository(ClientStatement) private statements: Repository<ClientStatement>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private ai: AzureOpenAIClient,
  ) {}

  async getOrCreateLedger(agencyId: string, clientId: string, clientType: string, currency: string, propertyId?: string, tenancyId?: string): Promise<ClientLedger> {
    let ledger = await this.ledgers.findOne({ where: { agencyId, clientId, status: 'active' } });
    if (ledger) return ledger;
    ledger = await this.ledgers.save({ agencyId, clientId, clientType, propertyId, tenancyId, currency, balance: 0, frozenAmount: 0, availableBalance: 0, status: 'active' });
    await this.kafka.emit('accounting.ledger.created', { ledgerId: ledger.id, agencyId, clientId });
    return ledger;
  }

  async getLedger(ledgerId: string): Promise<ClientLedger> {
    const ledger = await this.ledgers.findOne({ where: { id: ledgerId } });
    if (!ledger) throw new NotFoundException('Ledger not found');
    return ledger;
  }

  async getLedgers(agencyId: string, page = 1, limit = 50): Promise<{ ledgers: any[]; total: number }> {
    const [ledgers, total] = await this.ledgers.findAndCount({
      where: { agencyId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const clientIds = [...new Set(ledgers.map(l => l.clientId))];
    const propertyIds = [...new Set(ledgers.map(l => l.propertyId).filter(Boolean) as string[])];
    const [users, properties]: [User[], Property[]] = await Promise.all([
      clientIds.length ? this.users.find({ where: { id: In(clientIds) } }) : Promise.resolve([]),
      propertyIds.length ? this.properties.find({ where: { id: In(propertyIds) } }) : Promise.resolve([]),
    ]);
    const userById = new Map(users.map(u => [u.id, u]));
    const propById = new Map(properties.map(p => [p.id, p]));

    const enriched = ledgers.map(l => {
      const u = userById.get(l.clientId);
      const p = l.propertyId ? propById.get(l.propertyId) : undefined;
      const name = u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : l.clientId;
      return {
        ...l,
        balance: Number(l.balance),
        frozenAmount: Number(l.frozenAmount),
        availableBalance: Number(l.availableBalance),
        clientName: name,
        propertyAddress: p?.addressLine1
          ? [p.addressLine1, p.city, p.postcode].filter(Boolean).join(', ')
          : p?.externalRef || undefined,
      };
    });

    return { ledgers: enriched, total };
  }

  async getLedgerEntries(ledgerId: string, page = 1, limit = 50): Promise<{ entries: ClientLedgerEntry[]; total: number }> {
    await this.getLedger(ledgerId);
    const [entries, total] = await this.entries.findAndCount({
      where: { ledgerId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { entries, total };
  }

  async recordEntry(ledgerId: string, dto: { type: string; category: string; reference?: string; description?: string; amount: number; propertyId?: string; tenancyId?: string; invoiceId?: string; createdBy?: string }): Promise<ClientLedgerEntry> {
    const ledger = await this.getLedger(ledgerId);
    const newBalance = dto.type === 'credit' ? Number(ledger.balance) + dto.amount : Number(ledger.balance) - dto.amount;

    const entry = await this.entries.save({
      ledgerId, type: dto.type, category: dto.category, reference: dto.reference,
      description: dto.description, amount: dto.amount, currency: ledger.currency,
      balanceAfter: newBalance, propertyId: dto.propertyId, tenancyId: dto.tenancyId,
      invoiceId: dto.invoiceId, createdBy: dto.createdBy,
    });

    await this.ledgers.update(ledgerId, {
      balance: newBalance,
      availableBalance: newBalance - Number(ledger.frozenAmount),
      lastTransactionAt: new Date(),
    });

    await this.kafka.emit('accounting.entry.recorded', { ledgerId, entryId: entry.id, type: dto.type, amount: dto.amount });
    return entry;
  }

  async createInvoice(dto: any): Promise<Invoice> {
    const invoiceNumber = `INV-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const ledger = await this.getOrCreateLedger(dto.agencyId, dto.clientId, dto.clientType || 'tenant', dto.currency, dto.propertyId, dto.tenancyId);
    const invoice = await this.invoices.save({ ...dto, ledgerId: ledger.id, invoiceNumber, status: 'draft' });
    await this.kafka.emit('accounting.invoice.created', { invoiceId: invoice.id, agencyId: dto.agencyId });
    return invoice;
  }

  async updateInvoice(invoiceId: string, dto: any): Promise<Invoice> {
    const invoice = await this.invoices.findOne({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    Object.assign(invoice, dto);
    return this.invoices.save(invoice);
  }

  async sendInvoice(invoiceId: string): Promise<Invoice> {
    const invoice = await this.invoices.findOne({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    invoice.status = 'sent';
    invoice.issuedAt = new Date();
    await this.invoices.save(invoice);
    await this.kafka.emit('accounting.invoice.sent', { invoiceId, clientId: invoice.clientId });
    return invoice;
  }

  async recordInvoicePayment(invoiceId: string, dto: { paymentReference: string; amount: number; paidAt?: string }): Promise<Invoice> {
    const invoice = await this.invoices.findOne({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'paid') throw new BadRequestException('Invoice already paid');

    invoice.status = 'paid';
    invoice.paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
    invoice.paymentReference = dto.paymentReference;
    await this.invoices.save(invoice);

    if (invoice.ledgerId) {
      await this.recordEntry(invoice.ledgerId, {
        type: 'credit', category: 'invoice_payment', reference: dto.paymentReference,
        description: `Payment for ${invoice.invoiceNumber}`, amount: dto.amount,
        invoiceId: invoice.id,
      });
    }

    await this.kafka.emit('accounting.invoice.paid', { invoiceId, amount: dto.amount });
    return invoice;
  }

  async getInvoices(agencyId: string, page = 1, limit = 50): Promise<{ data: Invoice[]; total: number }> {
    const [data, total] = await this.invoices.findAndCount({ where: { agencyId }, order: { createdAt: 'DESC' }, skip: (page - 1) * limit, take: limit });
    return { data, total };
  }

  async generateStatement(agencyId: string, clientId: string, periodStart: Date, periodEnd: Date): Promise<ClientStatement> {
    const ledger = await this.ledgers.findOne({ where: { agencyId, clientId } });
    if (!ledger) throw new NotFoundException('Ledger not found');

    const txEntries = await this.entries.find({
      where: { ledgerId: ledger.id, createdAt: Between(periodStart, periodEnd) },
      order: { createdAt: 'ASC' },
    });

    const totalCredits = txEntries.filter(e => e.type === 'credit').reduce((s, e) => s + Number(e.amount), 0);
    const totalDebits = txEntries.filter(e => e.type === 'debit').reduce((s, e) => s + Number(e.amount), 0);
    const openingBalance = txEntries.length > 0 ? Number(txEntries[0].balanceAfter) - (txEntries[0].type === 'credit' ? Number(txEntries[0].amount) : -Number(txEntries[0].amount)) : 0;

    return this.statements.save({
      agencyId, clientId, ledgerId: ledger.id, periodStart, periodEnd,
      openingBalance, closingBalance: Number(ledger.balance),
      totalCredits, totalDebits, transactionCount: txEntries.length,
      generatedAt: new Date(),
    });
  }

  async getAgencyFinancialSummary(agencyId: string): Promise<any> {
    const ledgerStats = await this.ledgers.createQueryBuilder('l')
      .select('SUM(l.balance)', 'totalBalance')
      .addSelect('SUM(l.frozenAmount)', 'totalFrozen')
      .addSelect('COUNT(*)', 'ledgerCount')
      .where('l.agencyId = :agencyId', { agencyId })
      .getRawOne();

    const invoiceStats = await this.invoices.createQueryBuilder('i')
      .select('SUM(i.total)', 'totalInvoiced')
      .addSelect('SUM(CASE WHEN i.status = \'paid\' THEN i.total ELSE 0 END)', 'totalPaid')
      .addSelect('SUM(CASE WHEN i.status IN (\'sent\',\'overdue\') THEN i.total ELSE 0 END)', 'totalOutstanding')
      .where('i.agencyId = :agencyId', { agencyId })
      .getRawOne();

    return { ...ledgerStats, ...invoiceStats };
  }

  async getAgedDebtorReport(agencyId: string): Promise<any[]> {
    const now = new Date();

    const ageDays = `EXTRACT(EPOCH FROM AGE(:now, i."issuedAt")) / 86400`;
    const raw = await this.invoices.createQueryBuilder('i')
      .select('i.clientId', 'clientId')
      .addSelect(`SUM(CASE WHEN ${ageDays} <= 30 THEN i.total ELSE 0 END)`, 'current')
      .addSelect(`SUM(CASE WHEN ${ageDays} > 30 AND ${ageDays} <= 60 THEN i.total ELSE 0 END)`, 'days30')
      .addSelect(`SUM(CASE WHEN ${ageDays} > 60 AND ${ageDays} <= 90 THEN i.total ELSE 0 END)`, 'days60')
      .addSelect(`SUM(CASE WHEN ${ageDays} > 90 THEN i.total ELSE 0 END)`, 'days90')
      .addSelect('SUM(i.total)', 'total')
      .where('i.agencyId = :agencyId', { agencyId })
      .andWhere("i.status IN ('sent','overdue')")
      .andWhere('i.issuedAt IS NOT NULL')
      .groupBy('i.clientId')
      .orderBy('SUM(i.total)', 'DESC')
      .setParameters({ now })
      .getRawMany();

    if (!raw.length) return [];

    const clientIds = raw.map(r => r.clientId);
    const users = await this.users.find({ where: { id: In(clientIds) } });
    const userById = new Map(users.map(u => [u.id, u]));

    return raw.map(r => {
      const u = userById.get(r.clientId);
      const clientName = u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : r.clientId;
      return {
        clientId: r.clientId,
        clientName,
        current: Number(r.current ?? 0),
        days30: Number(r.days30 ?? 0),
        days60: Number(r.days60 ?? 0),
        days90: Number(r.days90 ?? 0),
        total: Number(r.total ?? 0),
      };
    });
  }

  async exportLedger(agencyId: string, clientId: string, format = 'csv'): Promise<any> {
    const ledger = await this.ledgers.findOne({ where: { agencyId, clientId } });
    if (!ledger) throw new NotFoundException('Ledger not found');
    const entries = await this.entries.find({ where: { ledgerId: ledger.id }, order: { createdAt: 'ASC' } });
    return { ledger, entries, format, exportedAt: new Date() };
  }
}
