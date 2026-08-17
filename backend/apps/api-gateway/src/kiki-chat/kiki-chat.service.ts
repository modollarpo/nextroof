import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

@Injectable()
export class KikiChatService {
  private readonly logger = new Logger(KikiChatService.name);
  private readonly HISTORY_TTL = 86400; // 24h
  private readonly MAX_HISTORY = 50;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRedis() private readonly redis: Redis,
    private readonly config: ConfigService,
    private readonly ai: AzureOpenAIClient,
  ) {}

  private historyKey(sessionId: string) { return `chat:${sessionId}:history`; }

  async createSession(agencyId: string, userId: string, tenantId?: string, tenancyId?: string, role = 'agent') {
    const [row] = await this.ds.query(
      `INSERT INTO kiki.chat_sessions ("agencyId", "userId", "tenantId", "tenancyId", role)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [agencyId, userId, tenantId || null, tenancyId || null, role],
    );
    return row;
  }

  async listSessions(agencyId: string, q: { page?: number; limit?: number; role?: string; status?: string }) {
    const { page = 1, limit = 20, role, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE s.agency_id = $1';
    if (role) { params.push(role); where += ` AND s.role = $${params.length}`; }
    if (status) { params.push(status); where += ` AND s.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT s.*, t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone
       FROM kiki.chat_sessions s
       LEFT JOIN crm.tenants t ON t.id = s."tenantId"
       ${where}
       ORDER BY s."updatedAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    ).catch(() => []);
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.chat_sessions s ${where}`,
      params.slice(0, params.length - 2),
    ).catch(() => [{ count: 0 }]);
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getSession(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT s.*, t.name AS tenant_name, t.email AS tenant_email, t.phone AS tenant_phone, t.lease_start, t.lease_end
       FROM kiki.chat_sessions s
       LEFT JOIN crm.tenants t ON t.id = s."tenantId"
       WHERE s.id = $1 AND s."agencyId" = $2`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Chat session not found');
    return row;
  }

  async deleteSession(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `DELETE FROM kiki.chat_sessions WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Chat session not found');
    await this.redis.del(this.historyKey(id));
  }

  async closeSession(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.chat_sessions SET status = 'closed' WHERE id = $1 AND "agencyId" = $2 RETURNING *`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Chat session not found');
    return row;
  }

  async reopenSession(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.chat_sessions SET status = 'active' WHERE id = $1 AND "agencyId" = $2 RETURNING *`,
      [id, agencyId],
    ).catch(() => []);
    if (!row) throw new NotFoundException('Chat session not found');
    return row;
  }

  async sendMessage(sessionId: string, agencyId: string, message: string, userId?: string) {
    if (!message.trim()) throw new BadRequestException('Message cannot be empty');

    const session = await this.getSession(sessionId, agencyId);
    if (session.status === 'closed') throw new BadRequestException('Session is closed');

    const historyKey = this.historyKey(sessionId);

    // Build tenant context for the system prompt
    const context = await this.buildTenantContext(session.tenant_id, session.tenancy_id, agencyId);

    // Retrieve recent history from Redis
    const rawHistory = await this.redis.lrange(historyKey, 0, this.MAX_HISTORY);
    const history = rawHistory.reverse().map(r => JSON.parse(r)).slice(-20);

    // Build messages array
    const systemPrompt = this.buildSystemPrompt(context, session.role);
    const messages: any[] = [{ role: 'system', content: systemPrompt }];
    for (const h of history) {
      messages.push({ role: h.role, content: h.content });
    }
    messages.push({ role: 'user', content: message });

    // Get AI response
    const result = await this.ai.chatCompletionWithMini(messages, { maxTokens: 1024, temperature: 0.7 });

    // Persist to Redis
    const userMsg = JSON.stringify({ role: 'user', content: message, ts: Date.now() });
    const asstMsg = JSON.stringify({ role: 'assistant', content: result.content || 'I apologise, but I am unable to process that request right now.', ts: Date.now() });
    await this.redis.rpush(historyKey, userMsg, asstMsg);
    await this.redis.expire(historyKey, this.HISTORY_TTL);
    await this.redis.ltrim(historyKey, -this.MAX_HISTORY, -1);

    // Update session timestamp + count
    await this.ds.query(
      `UPDATE kiki.chat_sessions SET "messageCount" = "messageCount" + 1, "updatedAt" = NOW() WHERE id = $1`,
      [sessionId],
    );

    return {
      role: 'assistant',
      content: result.content || 'I apologise, but I am unable to process that request right now.',
      tokensUsed: result.tokensUsed,
      cached: result.cached,
    };
  }

  async publicChat(
    message: string,
    context: Array<{ role: string; content: string }> = [],
  ): Promise<{ response: string; tokensUsed: number; cached?: boolean }> {
    if (!message.trim()) throw new BadRequestException('Message cannot be empty');

    const messages: any[] = [{ role: 'system', content: this.buildPublicPrompt() }];
    for (const h of (context ?? []).slice(-6)) {
      messages.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content });
    }
    messages.push({ role: 'user', content: message });

    const result = await this.ai.chatCompletionWithMini(messages, { maxTokens: 1024, temperature: 0.7 });

    return {
      response: result.content || 'I apologise, but I am unable to process that request right now.',
      tokensUsed: result.tokensUsed,
      cached: result.cached,
    };
  }

  async getHistory(sessionId: string, agencyId: string) {
    await this.getSession(sessionId, agencyId); // validate ownership
    const historyKey = this.historyKey(sessionId);
    const raw = await this.redis.lrange(historyKey, 0, -1);
    return raw.map(r => JSON.parse(r));
  }

  async getStats(agencyId: string) {
    const [stats] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'active')::int AS active,
         COUNT(*) FILTER (WHERE status = 'closed')::int AS closed,
         COALESCE(SUM("messageCount"), 0)::int AS total_messages
       FROM kiki.chat_sessions WHERE "agencyId" = $1`,
      [agencyId],
    ).catch(() => [{ total: 0, active: 0, closed: 0, total_messages: 0 }]);
    return stats;
  }

  private async buildTenantContext(tenantId: string | undefined, tenancyId: string | undefined, agencyId: string): Promise<string[]> {
    const contexts: string[] = [];

    if (tenantId) {
      const [tenant] = await this.ds.query(
        `SELECT t.*, p."addressLine1", p.city, p.postcode
         FROM crm.tenants t
         LEFT JOIN crm.tenancies tn ON tn.tenant_id = t.id
         LEFT JOIN crm.properties p ON p.id = tn."propertyId"
         WHERE t.id = $1 AND t.agency_id = $2
         ORDER BY tn."createdAt" DESC LIMIT 1`,
        [tenantId, agencyId],
      ).catch(() => []);
      if (tenant) {
        contexts.push(`Tenant: ${tenant.name || 'Unknown'}, Email: ${tenant.email || 'N/A'}, Phone: ${tenant.phone || 'N/A'}`);
        if (tenant.address_line1) contexts.push(`Property: ${tenant.address_line1}, ${tenant.city || ''} ${tenant.postcode || ''}`);
        if (tenant.lease_start) contexts.push(`Lease: ${new Date(tenant.lease_start).toLocaleDateString()} - ${tenant.lease_end ? new Date(tenant.lease_end).toLocaleDateString() : 'Ongoing'}`);
      }

      // Open maintenance requests
      const maint = await this.ds.query(
        `SELECT COUNT(*)::int AS count FROM crm.maintenance_requests WHERE tenant_id = $1 AND status NOT IN ('completed','cancelled')`,
        [tenantId],
      ).catch(() => [{ count: 0 }]);
      if (maint[0]?.count > 0) contexts.push(`Open maintenance requests: ${maint[0].count}`);
    }

    if (tenancyId) {
      // Rent schedule
      const rent = await this.ds.query(
        `SELECT amount, "dueDate", status FROM crm.rent_schedule
         WHERE "tenancyId" = $1 ORDER BY "dueDate" DESC LIMIT 5`,
        [tenancyId],
      ).catch(() => []);
      if (rent.length > 0) {
        const nextDue = rent.find(r => r.status === 'pending');
        if (nextDue) contexts.push(`Next rent: \u00a3${nextDue.amount} due ${new Date(nextDue.due_date).toLocaleDateString()}`);
        const overdue = rent.filter(r => r.status === 'overdue');
        if (overdue.length > 0) contexts.push(`Overdue payments: ${overdue.length} (total \u00a3${overdue.reduce((s: number, r: any) => s + Number(r.amount), 0)})`);
      }

      // Tenancy details
      const [tenancy] = await this.ds.query(
        `SELECT * FROM crm.tenancies WHERE id = $1 AND "agencyId" = $2`,
        [tenancyId, agencyId],
      ).catch(() => []);
      if (tenancy) {
        contexts.push(`Deposit: \u00a3${tenancy.deposit_amount || 0}${tenancy.deposit_protected ? ' (Protected)' : ' (Not protected)'}`);
        if (tenancy.rent_amount) contexts.push(`Rent: \u00a3${tenancy.rent_amount}/${tenancy.rent_frequency || 'month'}`);
      }
    }

    return contexts;
  }

  private buildSystemPrompt(contexts: string[], role: string): string {
    const contextBlock = contexts.length > 0
      ? `Here is the known context about this tenant:\n${contexts.join('\n')}`
      : 'No specific tenant context is available. Respond generally.';

    return `You are Kiki, an intelligent property management assistant for estate and letting agents in the UK.
${contextBlock}

You can help with:
- Rent amounts, due dates, payment status
- Lease terms, end dates, break clauses
- Maintenance request status and procedures
- Property details and tenancy information
- Referencing and document requirements
- General letting agency enquiries

Be professional, concise, and helpful. If you don't know something, suggest the agent check the relevant system section.
Do NOT make up specific numbers or dates — use the context provided or ask the user to check.
Keep responses under 200 words.`;
  }

  private buildPublicPrompt(): string {
    return `You are Kiki, NextRoof's AI property assistant for a UK-based real estate platform.
You help visitors find properties, get valuations, and answer questions about buying, renting, or managing property.

You can help with:
- Finding properties and filtering by beds, budget, or location
- Property valuations and market insights
- Buying, renting, and management guidance
- Blockchain-based contracts and how they work
- General NextRoof platform questions

Be friendly, professional, and concise. If you don't know something, suggest the user explore the site or contact support.
Do NOT make up specific prices, figures, or legal advice.
Keep responses under 200 words.`;
  }
}
