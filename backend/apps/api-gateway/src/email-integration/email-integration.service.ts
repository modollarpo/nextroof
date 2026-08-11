import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThanOrEqual, Like, Between } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { EmailConnection, EmailMessage, EmailTemplate, EmailThread } from './email-integration.entity';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  ConnectEmailDto, SendEmailDto, CreateEmailTemplateDto,
  UpdateEmailTemplateDto, FilterEmailsDto,
} from './dto';

@Injectable()
export class EmailIntegrationService {
  private readonly logger = new Logger(EmailIntegrationService.name);

  constructor(
    @InjectRepository(EmailConnection)
    private readonly connRepo: Repository<EmailConnection>,
    @InjectRepository(EmailMessage)
    private readonly msgRepo: Repository<EmailMessage>,
    @InjectRepository(EmailTemplate)
    private readonly templateRepo: Repository<EmailTemplate>,
    @InjectRepository(EmailThread)
    private readonly threadRepo: Repository<EmailThread>,
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
  ) {}

  // ── Connection Management ───────────────────────────────────

  async connectEmail(userId: string, agencyId: string, dto: ConnectEmailDto): Promise<EmailConnection> {
    const connection = this.connRepo.create({
      userId,
      agencyId,
      provider: dto.provider,
      email: dto.email,
      accessToken: dto.accessToken ?? '',
      refreshToken: dto.refreshToken ?? null,
      imapHost: dto.imapHost,
      imapPort: dto.imapPort,
      smtpHost: dto.smtpHost,
      smtpPort: dto.smtpPort,
      syncEnabled: true,
    });
    const saved = await this.connRepo.save(connection);
    this.logger.log(`Email connected: ${saved.id} provider=${saved.provider} email=${saved.email}`);

    // Trigger initial sync in background
    this.syncEmails(saved.id, agencyId).catch(err =>
      this.logger.error(`Initial email sync failed for ${saved.id}: ${err.message}`),
    );

    return saved;
  }

  async disconnectEmail(connectionId: string, userId: string): Promise<void> {
    const conn = await this.connRepo.findOne({ where: { id: connectionId } });
    if (!conn) throw new NotFoundException('Email connection not found');
    if (conn.userId !== userId) throw new ForbiddenException('Not your connection');

    await this.connRepo.update(connectionId, { syncEnabled: false });
    this.logger.log(`Email disconnected: ${connectionId}`);
  }

  async getConnections(userId: string, agencyId?: string): Promise<EmailConnection[]> {
    const where: any = { userId, syncEnabled: true };
    if (agencyId) where.agencyId = agencyId;
    return this.connRepo.find({ where, order: { createdAt: 'DESC' } });
  }

  // ── Sync Engine ─────────────────────────────────────────────

  async syncEmails(connectionId?: string, agencyId?: string): Promise<{ synced: number; failed: number }> {
    const where: any = { syncEnabled: true };
    if (connectionId) where.id = connectionId;
    if (agencyId) where.agencyId = agencyId;

    const connections = await this.connRepo.find({ where });
    let totalSynced = 0;
    let totalFailed = 0;

    for (const conn of connections) {
      try {
        const result = await this.syncProvider(conn);
        totalSynced += result.synced;
        totalFailed += result.failed;
        await this.connRepo.update(conn.id, { lastSyncedAt: new Date() });
      } catch (err) {
        totalFailed++;
        this.logger.error(`Email sync failed for ${conn.id}: ${err.message}`);
      }
    }

    await this.kafka.emit('email.sync.completed', {
      synced: totalSynced,
      failed: totalFailed,
      connectionCount: connections.length,
    });

    return { synced: totalSynced, failed: totalFailed };
  }

  private async syncProvider(conn: EmailConnection): Promise<{ synced: number; failed: number }> {
    switch (conn.provider) {
      case 'gmail': return this.syncGmail(conn);
      case 'outlook': return this.syncOutlook(conn);
      case 'imap': return this.syncImap(conn);
      default: return { synced: 0, failed: 0 };
    }
  }

  private async syncGmail(conn: EmailConnection): Promise<{ synced: number; failed: number }> {
    let synced = 0;
    let failed = 0;

    try {
      const query = conn.syncState?.nextPageToken
        ? `?pageToken=${conn.syncState.nextPageToken}`
        : `?q=newer_than:30d&maxResults=100`;

      const res = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages${query}`, {
        headers: { Authorization: `Bearer ${conn.accessToken}` },
      });

      if (!res.ok) {
        this.logger.error(`Gmail API error: ${res.status}`);
        return { synced: 0, failed: 1 };
      }

      const data = await res.json() as any;
      for (const msg of data.messages ?? []) {
        try {
          await this.syncGmailMessage(conn, msg.id);
          synced++;
        } catch (err) {
          failed++;
        }
      }

      if (data.nextPageToken) {
        await this.connRepo.update(conn.id, {
          syncState: { ...conn.syncState, nextPageToken: data.nextPageToken },
        });
      } else {
        await this.connRepo.update(conn.id, {
          syncState: { ...conn.syncState, nextPageToken: null },
        });
      }
    } catch (err) {
      failed++;
      this.logger.error(`Gmail sync error: ${err.message}`);
    }

    return { synced, failed };
  }

  private async syncGmailMessage(conn: EmailConnection, messageId: string): Promise<void> {
    const existing = await this.msgRepo.findOne({
      where: { connectionId: conn.id, externalId: messageId },
    });
    if (existing) return;

    const res = await fetch(`https://www.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`, {
      headers: { Authorization: `Bearer ${conn.accessToken}` },
    });
    if (!res.ok) return;

    const msg = await res.json() as any;
    const headers = msg.payload?.headers ?? [];
    const getHeader = (name: string) => headers.find((h: any) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

    const from = getHeader('From');
    const to = getHeader('To').split(',').map((e: string) => e.trim());
    const cc = getHeader('Cc') ? getHeader('Cc').split(',').map((e: string) => e.trim()) : [];
    const subject = getHeader('Subject');
    const date = getHeader('Date');

    // Extract body
    let body = '';
    let bodyHtml = '';
    const extractParts = (payload: any) => {
      if (payload.body?.data) {
        body = Buffer.from(payload.body.data, 'base64url').toString('utf-8');
      }
      if (payload.mimeType === 'text/html' && payload.body?.data) {
        bodyHtml = Buffer.from(payload.body.data, 'base64url').toString('utf-8');
      }
      for (const part of payload.parts ?? []) {
        extractParts(part);
      }
    };
    extractParts(msg.payload);

    // AI categorize
    const aiResult = await this.categorizeEmail(subject, body.slice(0, 500));

    const emailMsg = this.msgRepo.create({
      connectionId: conn.id,
      agencyId: conn.agencyId,
      externalId: messageId,
      threadId: msg.threadId,
      direction: 'inbound',
      from,
      to: to.map((e: string) => ({ email: e })),
      cc: cc.map((e: string) => ({ email: e })),
      subject,
      body,
      bodyHtml,
      receivedAt: new Date(date),
      isRead: msg.labelIds?.includes('UNREAD') === false,
      hasAttachments: (msg.payload?.parts ?? []).length > 0,
      attachments: (msg.payload?.parts ?? [])
        .filter((p: any) => p.filename)
        .map((p: any) => ({ filename: p.filename, mimeType: p.mimeType, size: p.body?.size })),
      category: aiResult?.category ?? 'general',
      aiCategory: aiResult?.category,
      aiSummary: aiResult?.summary,
    });

    await this.msgRepo.save(emailMsg);
    await this.updateThread(conn.agencyId, emailMsg);
  }

  private async syncOutlook(conn: EmailConnection): Promise<{ synced: number; failed: number }> {
    let synced = 0;
    let failed = 0;

    try {
      const url = conn.syncState?.deltaToken
        ? `https://graph.microsoft.com/v1.0/me/messages/delta?deltaToken=${conn.syncState.deltaToken}&$top=100`
        : `https://graph.microsoft.com/v1.0/me/messages?$top=100&$filter=receivedDateTime ge ${new Date(Date.now() - 30 * 86400000).toISOString()}`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${conn.accessToken}` },
      });

      if (!res.ok) {
        this.logger.error(`Outlook API error: ${res.status}`);
        return { synced: 0, failed: 1 };
      }

      const data = await res.json() as any;
      for (const msg of data.value ?? []) {
        try {
          await this.upsertOutlookMessage(conn, msg);
          synced++;
        } catch (err) {
          failed++;
        }
      }

      if (data['@odata.deltaLink']) {
        const deltaMatch = data['@odata.deltaLink'].match(/deltaToken=([^&]+)/);
        if (deltaMatch) {
          await this.connRepo.update(conn.id, {
            syncState: { ...conn.syncState, deltaToken: deltaMatch[1] },
          });
        }
      }
    } catch (err) {
      failed++;
      this.logger.error(`Outlook sync error: ${err.message}`);
    }

    return { synced, failed };
  }

  private async upsertOutlookMessage(conn: EmailConnection, outlookMsg: any): Promise<void> {
    const existing = await this.msgRepo.findOne({
      where: { connectionId: conn.id, externalId: outlookMsg.id },
    });
    if (existing) return;

    const aiResult = await this.categorizeEmail(outlookMsg.subject ?? '', (outlookMsg.body?.content ?? '').slice(0, 500));

    const emailMsg = this.msgRepo.create({
      connectionId: conn.id,
      agencyId: conn.agencyId,
      externalId: outlookMsg.id,
      threadId: outlookMsg.conversationId,
      direction: outlookMsg.isRead !== undefined ? 'inbound' : 'outbound',
      from: outlookMsg.from?.emailAddress?.address ?? '',
      to: (outlookMsg.toRecipients ?? []).map((r: any) => ({ email: r.emailAddress?.address, name: r.emailAddress?.name })),
      cc: (outlookMsg.ccRecipients ?? []).map((r: any) => ({ email: r.emailAddress?.address, name: r.emailAddress?.name })),
      subject: outlookMsg.subject ?? '',
      body: outlookMsg.body?.content ?? '',
      bodyHtml: outlookMsg.body?.contentType === 'html' ? outlookMsg.body?.content : null,
      receivedAt: outlookMsg.receivedDateTime ? new Date(outlookMsg.receivedDateTime) : null,
      sentAt: outlookMsg.sentDateTime ? new Date(outlookMsg.sentDateTime) : null,
      isRead: outlookMsg.isRead ?? true,
      isStarred: outlookMsg.flag?.flagStatus === 'flagged',
      hasAttachments: outlookMsg.hasAttachments ?? false,
      attachments: (outlookMsg.attachments ?? []).map((a: any) => ({
        filename: a.name, mimeType: a.contentType, size: a.size,
      })),
      category: aiResult?.category ?? 'general',
      aiCategory: aiResult?.category,
      aiSummary: aiResult?.summary,
    });

    await this.msgRepo.save(emailMsg);
    await this.updateThread(conn.agencyId, emailMsg);
  }

  private async syncImap(conn: EmailConnection): Promise<{ synced: number; failed: number }> {
    // IMAP sync is not yet implemented (no IMAP client dependency shipped).
    // Fail loudly instead of silently reporting a successful empty sync.
    throw new Error(`IMAP sync is not yet supported (connection ${conn.id}). Use a Gmail or Microsoft 365 connection instead.`);
  }

  private async updateThread(agencyId: string, msg: EmailMessage): Promise<void> {
    const normalisedSubject = msg.subject.replace(/^(re:|fwd?:)\s*/gi, '').trim();

    let thread = await this.threadRepo.findOne({
      where: { agencyId, subject: normalisedSubject },
    });

    if (!thread) {
      thread = this.threadRepo.create({
        agencyId,
        subject: normalisedSubject,
        participants: [],
        category: msg.category,
        leadId: msg.leadId,
        clientId: msg.clientId,
        propertyId: msg.propertyId,
      });
    }

    // Add sender to participants if not present
    const existingEmails = (thread.participants as any[]).map(p => p.email);
    if (!existingEmails.includes(msg.from)) {
      thread.participants = [...(thread.participants as any[]), { email: msg.from }];
    }

    thread.lastMessageAt = msg.receivedAt ?? msg.sentAt ?? new Date();
    thread.messageCount = thread.messageCount + 1;

    await this.threadRepo.save(thread);
  }

  // ── Send Email ──────────────────────────────────────────────

  async sendEmail(dto: SendEmailDto, userId: string, agencyId: string): Promise<EmailMessage> {
    // Find the default connection for the user
    const conn = await this.connRepo.findOne({
      where: { userId, agencyId, syncEnabled: true },
    });
    if (!conn) throw new NotFoundException('No email connection found');

    let subject = dto.subject;
    let body = dto.body;
    let bodyHtml = dto.bodyHtml;

    // Render template if provided
    if (dto.templateId && dto.templateVariables) {
      const rendered = await this.renderTemplate(dto.templateId, dto.templateVariables);
      subject = rendered.subject;
      body = rendered.bodyText;
      bodyHtml = rendered.bodyHtml;
    }

    // Send via provider
    if (conn.provider === 'gmail') {
      await this.sendGmail(conn, dto.to, subject, body, bodyHtml);
    } else if (conn.provider === 'outlook') {
      await this.sendOutlook(conn, dto.to, dto.cc, dto.bcc, subject, body, bodyHtml);
    }

    // Store outbound message
    const msg = this.msgRepo.create({
      connectionId: conn.id,
      agencyId,
      externalId: `outbound-${Date.now()}`,
      threadId: dto.threadId,
      direction: 'outbound',
      from: conn.email,
      to: dto.to.map(e => ({ email: e })),
      cc: (dto.cc ?? []).map(e => ({ email: e })),
      subject,
      body,
      bodyHtml,
      sentAt: new Date(),
      isRead: true,
      hasAttachments: (dto.attachments ?? []).length > 0,
      attachments: (dto.attachments ?? []).map(f => ({ filename: f })),
      leadId: dto.leadId,
      clientId: dto.clientId,
      propertyId: dto.propertyId,
    });

    const saved = await this.msgRepo.save(msg);

    // Update template usage
    if (dto.templateId) {
      await this.templateRepo.increment({ id: dto.templateId }, 'usageCount', 1);
    }

    await this.kafka.emit('email.sent', {
      emailId: saved.id,
      userId,
      agencyId,
      to: dto.to,
      subject,
    });

    return saved;
  }

  private async sendGmail(
    conn: EmailConnection, to: string[], subject: string, body: string, bodyHtml?: string,
  ): Promise<void> {
    const boundary = `boundary_${Date.now()}`;
    const toStr = to.join(', ');
    const emailParts = [
      `To: ${toStr}`,
      `From: ${conn.email}`,
      `Subject: ${subject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      `Content-Type: text/plain; charset=UTF-8`,
      '',
      body,
      '',
    ];

    if (bodyHtml) {
      emailParts.push(
        `--${boundary}`,
        `Content-Type: text/html; charset=UTF-8`,
        '',
        bodyHtml,
        '',
      );
    }

    emailParts.push(`--${boundary}--`);

    const raw = Buffer.from(emailParts.join('\r\n')).toString('base64url');

    const res = await fetch('https://www.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gmail send failed: ${res.status} ${err}`);
    }
  }

  private async sendOutlook(
    conn: EmailConnection, to: string[], cc?: string[], bcc?: string[],
    subject?: string, body?: string, bodyHtml?: string,
  ): Promise<void> {
    const message = {
      subject,
      body: { contentType: 'HTML', content: bodyHtml ?? body },
      toRecipients: to.map(e => ({ emailAddress: { address: e } })),
      ccRecipients: (cc ?? []).map(e => ({ emailAddress: { address: e } })),
      bccRecipients: (bcc ?? []).map(e => ({ emailAddress: { address: e } })),
    };

    const res = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
      method: 'POST',
      headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Outlook send failed: ${res.status} ${err}`);
    }
  }

  // ── AI Categorisation ───────────────────────────────────────

  private async categorizeEmail(
    subject: string,
    bodySnippet: string,
  ): Promise<{ category: string; summary: string } | null> {
    if (!this.ai.isConfigured()) return null;

    try {
      const result = await this.ai.generateJson<{ category: string; summary: string }>(
        [
          {
            role: 'system',
            content: `You are an email categorisation assistant for a real estate agency. 
Categorise the email into exactly one category and provide a 1-sentence summary.
Categories: lead, viewing, offer, maintenance, compliance, marketing, general.
Return JSON: { "category": "...", "summary": "..." }`,
          },
          {
            role: 'user',
            content: `Subject: ${subject}\n\nBody snippet: ${bodySnippet}`,
          },
        ],
        { temperature: 0.1, maxTokens: 200 },
      );
      return result;
    } catch {
      return null;
    }
  }

  // ── Thread & Message Queries ────────────────────────────────

  async getThreads(
    agencyId: string,
    filters: { leadId?: string; clientId?: string; propertyId?: string; category?: string; search?: string; page?: number; limit?: number },
  ): Promise<{ threads: EmailThread[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const qb = this.threadRepo.createQueryBuilder('t')
      .where('t.agencyId = :agencyId', { agencyId })
      .andWhere('t.isArchived = false');

    if (filters.leadId) qb.andWhere('t.leadId = :leadId', { leadId: filters.leadId });
    if (filters.clientId) qb.andWhere('t.clientId = :clientId', { clientId: filters.clientId });
    if (filters.propertyId) qb.andWhere('t.propertyId = :propertyId', { propertyId: filters.propertyId });
    if (filters.category) qb.andWhere('t.category = :category', { category: filters.category });
    if (filters.search) qb.andWhere('t.subject ILIKE :search', { search: `%${filters.search}%` });

    const total = await qb.getCount();
    const threads = await qb
      .orderBy('t.lastMessageAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { threads, total };
  }

  async getThread(threadId: string): Promise<{ thread: EmailThread; messages: EmailMessage[] }> {
    const thread = await this.threadRepo.findOne({ where: { id: threadId } });
    if (!thread) throw new NotFoundException('Thread not found');

    const messages = await this.msgRepo.find({
      where: { threadId },
      order: { receivedAt: 'ASC', sentAt: 'ASC' },
    });

    return { thread, messages };
  }

  async getEmails(agencyId: string, filters: FilterEmailsDto): Promise<{ emails: EmailMessage[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const qb = this.msgRepo.createQueryBuilder('m')
      .where('m.agencyId = :agencyId', { agencyId });

    if (filters.category) qb.andWhere('m.category = :category', { category: filters.category });
    if (filters.leadId) qb.andWhere('m.leadId = :leadId', { leadId: filters.leadId });
    if (filters.clientId) qb.andWhere('m.clientId = :clientId', { clientId: filters.clientId });
    if (filters.propertyId) qb.andWhere('m.propertyId = :propertyId', { propertyId: filters.propertyId });
    if (filters.direction) qb.andWhere('m.direction = :direction', { direction: filters.direction });
    if (filters.isRead !== undefined) qb.andWhere('m.isRead = :isRead', { isRead: filters.isRead });
    if (filters.dateFrom) qb.andWhere('m.receivedAt >= :dateFrom', { dateFrom: filters.dateFrom });
    if (filters.dateTo) qb.andWhere('m.receivedAt <= :dateTo', { dateTo: filters.dateTo });
    if (filters.search) {
      qb.andWhere('(m.subject ILIKE :search OR m.body ILIKE :search)', { search: `%${filters.search}%` });
    }

    const total = await qb.getCount();
    const emails = await qb
      .orderBy('m.receivedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { emails, total };
  }

  async markRead(messageId: string): Promise<void> {
    await this.msgRepo.update(messageId, { isRead: true });
  }

  async markStarred(messageId: string): Promise<void> {
    const msg = await this.msgRepo.findOne({ where: { id: messageId } });
    if (!msg) throw new NotFoundException('Message not found');
    await this.msgRepo.update(messageId, { isStarred: !msg.isStarred });
  }

  async archiveThread(threadId: string): Promise<void> {
    await this.threadRepo.update(threadId, { isArchived: true });
  }

  // ── Templates ───────────────────────────────────────────────

  async getTemplates(agencyId: string, category?: string): Promise<EmailTemplate[]> {
    const where: any = { agencyId, isActive: true };
    if (category) where.category = category;
    return this.templateRepo.find({ where, order: { usageCount: 'DESC' } });
  }

  async createTemplate(dto: CreateEmailTemplateDto, agencyId: string): Promise<EmailTemplate> {
    const template = this.templateRepo.create({ ...dto, agencyId });
    return this.templateRepo.save(template);
  }

  async updateTemplate(templateId: string, dto: UpdateEmailTemplateDto, agencyId: string): Promise<EmailTemplate> {
    const template = await this.templateRepo.findOne({ where: { id: templateId, agencyId } });
    if (!template) throw new NotFoundException('Template not found');

    Object.assign(template, dto);
    return this.templateRepo.save(template);
  }

  async deleteTemplate(templateId: string, agencyId: string): Promise<void> {
    const template = await this.templateRepo.findOne({ where: { id: templateId, agencyId } });
    if (!template) throw new NotFoundException('Template not found');
    await this.templateRepo.update(templateId, { isActive: false });
  }

  async renderTemplate(
    templateId: string,
    variables: Record<string, string>,
  ): Promise<{ subject: string; bodyText: string; bodyHtml: string }> {
    const template = await this.templateRepo.findOne({ where: { id: templateId } });
    if (!template) throw new NotFoundException('Template not found');

    let subject = template.subject;
    let bodyHtml = template.bodyHtml;
    let bodyText = template.bodyText ?? '';

    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`{{${key}}}`, 'g');
      subject = subject.replace(regex, value);
      bodyHtml = bodyHtml.replace(regex, value);
      bodyText = bodyText.replace(regex, value);
    }

    return { subject, bodyText, bodyHtml };
  }

  // ── Stats ───────────────────────────────────────────────────

  async getEmailStats(
    agencyId: string,
    dateFrom?: string,
    dateTo?: string,
  ): Promise<{
    totalSent: number;
    totalReceived: number;
    byCategory: Record<string, number>;
    byDay: Record<string, number>;
  }> {
    const start = dateFrom ? new Date(dateFrom) : new Date(Date.now() - 30 * 86400000);
    const end = dateTo ? new Date(dateTo) : new Date();

    const [totalSent, totalReceived] = await Promise.all([
      this.msgRepo.count({ where: { agencyId, direction: 'outbound', sentAt: Between(start, end) } }),
      this.msgRepo.count({ where: { agencyId, direction: 'inbound', receivedAt: Between(start, end) } }),
    ]);

    const categoryRows = await this.msgRepo.createQueryBuilder('m')
      .select('m.category', 'category')
      .addSelect('COUNT(*)', 'count')
      .where('m.agencyId = :agencyId', { agencyId })
      .andWhere('m.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('m.category')
      .getRawMany();

    const byCategory: Record<string, number> = {};
    for (const row of categoryRows) {
      byCategory[row.category] = parseInt(row.count, 10);
    }

    const dayRows = await this.msgRepo.createQueryBuilder('m')
      .select("TO_CHAR(COALESCE(m.received_at, m.sent_at), 'YYYY-MM-DD')", 'day')
      .addSelect('COUNT(*)', 'count')
      .where('m.agencyId = :agencyId', { agencyId })
      .andWhere('m.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('day')
      .orderBy('day', 'ASC')
      .getRawMany();

    const byDay: Record<string, number> = {};
    for (const row of dayRows) {
      byDay[row.day] = parseInt(row.count, 10);
    }

    return { totalSent, totalReceived, byCategory, byDay };
  }

  // ── Cron Jobs ───────────────────────────────────────────────

  @Cron('*/10 * * * *')
  async handlePeriodicSync(): Promise<void> {
    this.logger.debug('Running periodic email sync');
    try {
      await this.syncEmails();
    } catch (err) {
      this.logger.error(`Periodic email sync failed: ${err.message}`);
    }
  }

  @Cron('0 4 * * *')
  async handleDailyCleanup(): Promise<void> {
    this.logger.debug('Running daily email cleanup');

    // Clear stale sync states
    const staleConns = await this.connRepo.find({
      where: { syncEnabled: true, lastSyncedAt: LessThan(new Date(Date.now() - 7 * 86400000)) },
    });

    for (const conn of staleConns) {
      await this.connRepo.update(conn.id, { syncState: {} });
    }
  }
}
