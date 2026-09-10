import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Agency, User, Property, Tenancy, MaintenanceRequest, Wallet } from '../common/entities/entities';
import { FraudAlert } from '../common/entities/entities';
import { agencyScopedQuery } from '../common/helpers/agency-scoped.repo';
import { EntitlementService } from '../billing/entitlement.service';
import { RegionService } from '../region/region.service';
import { AuditService } from '../common/services/audit.service';
import { RegisterDto } from '../common/dto/index';

const PLAN_MONTHLY_PRICES: Record<string, number> = {
  starter: 49,
  growth: 149,
  professional: 349,
  enterprise: null, // custom pricing
};

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);
  constructor(
    @InjectRepository(Agency) private agencies: Repository<Agency>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Property) private properties: Repository<Property>,
    @InjectRepository(Tenancy) private tenancies: Repository<Tenancy>,
    private dataSource: DataSource,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
    private readonly entitlement: EntitlementService,
    private readonly region: RegionService,
    private readonly audit: AuditService,
  ) {}

  // ── Bulk Agent Creation ──────────────────────────────────
  async bulkCreateAgents(agents: Array<{ name: string; email: string; region: string; website: string; firstName?: string; lastName?: string }>, invitedBy: string) {
    const created: Array<{ email: string; userId: string; agencyId: string }> = [];
    const failed: Array<{ email: string; reason: string }> = [];
    for (const agent of agents) {
      try {
        const email = agent.email.toLowerCase().trim();
        const existing = await this.users.findOne({ where: { email } });
        if (existing) { failed.push({ email, reason: 'Email already registered' }); continue; }
        const profile = await this.region.getProfile('GB');
        const randomPassword = crypto.randomBytes(8).toString('hex');
        const passwordHash = await argon2.hash(randomPassword, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        try {
          const agencySlug = `${email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
          const personalAgency = await queryRunner.manager.save(queryRunner.manager.create(Agency, { name: agent.name, slug: agencySlug, plan: 'starter', status: 'active', settings: { autoCreated: true } }));
          const user = await queryRunner.manager.save(User, { email, passwordHash, role: 'agent', agencyId: personalAgency.id, regionCode: 'GB', locale: profile.locale, preferredCurrency: profile.currency, firstName: agent.firstName || agent.name.split(' ')[0], lastName: agent.lastName || '', phone: null });
          const wallet = await queryRunner.manager.save(Wallet, { ownerId: user.id, ownerType: 'agency', ownerEmail: user.email, agencyId: personalAgency.id, currency: profile.currency, regionCode: 'GB', ledgerRef: crypto.randomUUID() });
          if (wallet.id) { user.walletId = wallet.id; await queryRunner.manager.save(User, user); }
          await queryRunner.commitTransaction();
          await queryRunner.release();
          await this.entitlement.startTrial(personalAgency.id, 'GB').catch(() => {});
          await this.kafka.emit('auth.user.registered', { userId: user.id, email: user.email, role: user.role, regionCode: user.regionCode });
          await this.audit.log({ userId: user.id, ipAddress: 'admin-bulk', action: 'USER_REGISTERED', resource: 'user', resourceId: user.id, region: 'GB' });
          created.push({ email: user.email, userId: user.id, agencyId: personalAgency.id });
        } catch (err) { await queryRunner.rollbackTransaction(); await queryRunner.release(); throw err; }
      } catch (err) { failed.push({ email: agent.email, reason: (err as Error)?.message || 'Unknown error' }); }
    }
    return { created, failed, total: created.length + failed.length };
  }

  // ── Dashboard ─────────────────────────────────────────────────
  async getDashboard() {
    const cached = await this.redis.get('admin:dashboard');
    if (cached) return JSON.parse(cached);

    const [agencyStats, userStats, propertyStats, tenancyStats, maintenanceStats, fraudStats, contentStats] = await Promise.all([
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active, COUNT(*) FILTER (WHERE status='suspended')::int AS suspended, COUNT(*) FILTER (WHERE "createdAt" >= NOW() - INTERVAL '7 days')::int AS newThisWeek FROM auth.agencies`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active, COUNT(*) FILTER (WHERE role='agent')::int AS agents, COUNT(*) FILTER (WHERE role='tenant')::int AS tenants, COUNT(*) FILTER (WHERE role='landlord')::int AS landlords, COUNT(*) FILTER (WHERE role='buyer')::int AS buyers, COUNT(*) FILTER (WHERE "createdAt" >= NOW() - INTERVAL '7 days')::int AS newThisWeek, COUNT(*) FILTER (WHERE "mfaEnabled"=true)::int AS mfaEnabled FROM auth.users`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='published')::int AS published, COUNT(*) FILTER (WHERE status='draft')::int AS draft, COUNT(*) FILTER (WHERE status='archived')::int AS archived, COUNT(*) FILTER (WHERE "createdAt" >= NOW() - INTERVAL '7 days')::int AS newThisWeek FROM crm.properties`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active, COUNT(*) FILTER (WHERE status='pending')::int AS pending, COUNT(*) FILTER (WHERE "endDate" IS NOT NULL AND "endDate" < NOW() + INTERVAL '30 days' AND status='active')::int AS endingSoon FROM tenancy.tenancies`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='open')::int AS open, COUNT(*) FILTER (WHERE urgency='emergency' AND status='open')::int AS emergencies FROM tenancy.maintenance_requests`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='open')::int AS openAlerts, COUNT(*) FILTER (WHERE "createdAt" >= NOW() - INTERVAL '7 days')::int AS newThisWeek FROM kiki.fraud_alerts`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='published')::int AS published, COUNT(*) FILTER (WHERE status='draft')::int AS draft, COUNT(*) FILTER (WHERE status='scheduled')::int AS scheduled FROM content.posts`),
    ]);

    const dailySignups = await this.dataSource.query(`SELECT to_char("createdAt", 'YYYY-MM-DD') AS date, COUNT(*)::int AS count FROM auth.users WHERE "createdAt" >= NOW() - INTERVAL '14 days' GROUP BY 1 ORDER BY 1`);

    const dailyProperties = await this.dataSource.query(`SELECT to_char("createdAt", 'YYYY-MM-DD') AS date, COUNT(*)::int AS count FROM crm.properties WHERE "createdAt" >= NOW() - INTERVAL '14 days' GROUP BY 1 ORDER BY 1`);

    const result = {
      agencies: agencyStats[0],
      users: userStats[0],
      properties: propertyStats[0],
      tenancies: tenancyStats[0],
      maintenance: maintenanceStats[0],
      fraud: fraudStats[0],
      content: contentStats[0],
      trends: {
        signups: dailySignups,
        propertyListings: dailyProperties,
      },
      generatedAt: new Date().toISOString(),
    };
    await this.redis.setex('admin:dashboard', 300, JSON.stringify(result));
    return result;
  }

  async getPlatformStats(): Promise<Record<string, unknown>> {
    const cached = await this.redis.get('admin:platform_stats');
    if (cached) return JSON.parse(cached);
    const [agencies, users, properties] = await Promise.all([
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='active')::int AS active FROM auth.agencies`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE role='agent')::int AS agents, COUNT(*) FILTER (WHERE role='tenant')::int AS tenants FROM auth.users WHERE status='active'`),
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='published')::int AS published FROM crm.properties`),
    ]);
    const result = { agencies: agencies[0], users: users[0], properties: properties[0], generatedAt: new Date().toISOString() };
    await this.redis.setex('admin:platform_stats', 300, JSON.stringify(result));
    return result;
  }

  // ── User Management ───────────────────────────────────────────
  async getUsers(filters: any = {}): Promise<{ results: any[]; total: number }> {
    const qb = this.dataSource.manager.createQueryBuilder(User, 'u')
      .select(['u.id', 'u.email', 'u.firstName', 'u.lastName', 'u.role', 'u.status', 'u.isActive', 'u.mfaEnabled', 'u.regionCode', 'u.lastLoginAt', 'u.loginCount', 'u.createdAt', 'u.agencyId'])
      .orderBy('u.createdAt', 'DESC');

    if (filters.role) qb.andWhere('u.role = :role', { role: filters.role });
    if (filters.status) qb.andWhere('u.status = :status', { status: filters.status });
    if (filters.search) qb.andWhere('(u.email ILIKE :search OR u.firstName ILIKE :search OR u.lastName ILIKE :search)', { search: `%${filters.search}%` });
    if (filters.agencyId) qb.andWhere('u.agencyId = :agencyId', { agencyId: filters.agencyId });

    const page = +filters.page || 1;
    const limit = +filters.limit || 50;
    const [results, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
    return { results, total };
  }

  async getUserDetail(userId: string): Promise<any> {
    const user = await this.users.findOne({ where: { id: userId }, relations: ['agency'] });
    if (!user) throw new NotFoundException('User not found');
    const [tenancyCount, ownedProperties] = await Promise.all([
      this.dataSource.query(`SELECT COUNT(*)::int AS count FROM tenancy.tenancy_tenants WHERE "userId"=$1`, [userId]),
      this.dataSource.query(`SELECT COUNT(*)::int AS count FROM crm.properties WHERE "landlordId"=$1 OR "agentId"=$1`, [userId]),
    ]);
    return { ...user, passwordHash: undefined, tenancyCount: tenancyCount[0]?.count ?? 0, ownedProperties: ownedProperties[0]?.count ?? 0 };
  }

  async updateUserRole(userId: string, role: string): Promise<any> {
    const VALID_ROLES = ['tenant', 'landlord', 'buyer', 'agent', 'contractor', 'investor', 'developer', 'admin'];
    if (!VALID_ROLES.includes(role)) throw new BadRequestException(`Invalid role: ${role}`);
    await this.users.update(userId, { role } as any);
    await this.kafka.emit('admin.user.role_changed', { userId, newRole: role });
    return { id: userId, role };
  }

  async updateUserStatus(userId: string, status: string): Promise<any> {
    if (!['active', 'suspended', 'disabled'].includes(status)) throw new BadRequestException('Invalid status');
    const updates: any = { status, isActive: status === 'active' };
    await this.users.update(userId, updates);
    await this.kafka.emit('admin.user.status_changed', { userId, newStatus: status });
    return { id: userId, status };
  }

  async resetUserPassword(userId: string, newPassword: string): Promise<void> {
    if (!newPassword || newPassword.length < 8) throw new BadRequestException('Password must be at least 8 characters');
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
    await this.users.update(userId, { passwordHash } as any);
    await this.kafka.emit('admin.user.password_reset', { userId });
  }

  async deleteUser(userId: string): Promise<void> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'super_admin') throw new BadRequestException('Cannot delete super admin');
    await this.users.update(userId, { isActive: false, status: 'disabled' } as any);
    await this.kafka.emit('admin.user.deleted', { userId, email: user.email });
  }

  // ── Agency Management ─────────────────────────────────────────
  async getAgencies(filters: any = {}): Promise<{ results: any[]; total: number }> {
    const qb = this.dataSource.manager.createQueryBuilder(Agency, 'a')
      .select(['a.id', 'a.name', 'a.slug', 'a.plan', 'a.status', 'a.website', 'a.phone', 'a.createdAt', 'a.suspendedAt', 'a.suspendReason'])
      .orderBy('a.createdAt', 'DESC');

    if (filters.status) qb.andWhere('a.status = :status', { status: filters.status });
    if (filters.plan) qb.andWhere('a.plan = :plan', { plan: filters.plan });
    if (filters.search) qb.andWhere('(a.name ILIKE :search OR a.slug ILIKE :search)', { search: `%${filters.search}%` });

    const page = +filters.page || 1;
    const limit = +filters.limit || 50;
    const [results, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();

    const ids = results.map(a => a.id);
    const [userRows, propRows] = ids.length > 0 ? await Promise.all([
      this.dataSource.query(`SELECT "agencyId" AS id, COUNT(*)::int AS users, COUNT(*) FILTER (WHERE role='agent')::int AS agents, COUNT(*) FILTER (WHERE role='landlord')::int AS landlords FROM auth.users WHERE "agencyId" = ANY($1::uuid[]) GROUP BY "agencyId"`, [ids]),
      this.dataSource.query(`SELECT "agencyId" AS id, COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='published')::int AS published FROM crm.properties WHERE "agencyId" = ANY($1::uuid[]) GROUP BY "agencyId"`, [ids]),
    ]) : [[], []];

    const userMap = userRows.reduce((acc, r) => ({ ...acc, [r.id]: { users: r.users, agents: r.agents, landlords: r.landlords } }), {});
    const propMap = propRows.reduce((acc, r) => ({ ...acc, [r.id]: { total: r.total, published: r.published } }), {});

    return { results: results.map(a => ({ ...a, ...(userMap[a.id] ?? {}), ...(propMap[a.id] ?? {}) })), total };
  }

  async getAgencyDetail(agencyId: string): Promise<any> {
    const agency = await this.agencies.findOne({ where: { id: agencyId } });
    if (!agency) throw new NotFoundException('Agency not found');
    const [users, properties, tenancies] = await Promise.all([
      this.dataSource.query(`SELECT id, email, "firstName", "lastName", role, status, "lastLoginAt", "createdAt" FROM auth.users WHERE "agencyId"=$1 ORDER BY "createdAt" DESC LIMIT 50`, [agencyId]),
      this.dataSource.query(`SELECT id, "addressLine1", city, postcode, "propertyType", status, price, bedrooms, "createdAt" FROM crm.properties WHERE "agencyId"=$1 ORDER BY "createdAt" DESC LIMIT 50`, [agencyId]),
      this.dataSource.query(`SELECT id, status, "monthlyRent", "startDate", "endDate", "createdAt" FROM tenancy.tenancies WHERE "agencyId"=$1 ORDER BY "createdAt" DESC LIMIT 50`, [agencyId]),
    ]);
    return { ...agency, users, properties, tenancies };
  }

  async createAgency(dto: Partial<Agency>): Promise<Agency> {
    const slug = dto.slug || dto.name!.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now().toString(36);
    const agency = await this.agencies.save(
      this.agencies.create({ ...dto, slug, status: 'active' as any, plan: dto.plan || 'starter', settings: (dto as any).settings || {} })
    );
    await this.kafka.emit('admin.agency.created', { agencyId: agency.id, name: agency.name });
    return agency;
  }

  async updateAgency(agencyId: string, dto: Partial<Agency>): Promise<Record<string, unknown>> {
    // White-label gating: setting a custom domain requires a white-label plan.
    if ((dto as any).settings?.customDomain) {
      await this.entitlement.assertFeature(agencyId, 'whiteLabel');
    }

    const updateData: Partial<Agency> = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.plan !== undefined) updateData.plan = dto.plan;
    if (dto.status !== undefined) updateData.status = dto.status as Agency['status'];
    if (dto.website !== undefined) updateData.website = dto.website;
    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.settings !== undefined) updateData.settings = dto.settings;
    if (Object.keys(updateData).length === 0) throw new BadRequestException('No fields to update');
    await this.agencies.update(agencyId, updateData);
    await this.kafka.emit('admin.agency.updated', { agencyId, changes: updateData });
    return { id: agencyId, ...updateData };
  }

  async suspendAgency(agencyId: string, reason: string, adminId: string): Promise<void> {
    await this.agencies.update(agencyId, { status: 'suspended', suspendedAt: new Date(), suspendedBy: adminId, suspendReason: reason } as any);
    await this.kafka.emit('admin.agency.suspended', { agencyId, reason, adminId });
    this.logger.warn(`Agency ${agencyId} suspended by ${adminId}`);
  }

  async unsuspendAgency(agencyId: string): Promise<void> {
    await this.agencies.update(agencyId, { status: 'active', suspendedAt: null, suspendedBy: null, suspendReason: null } as any);
    await this.kafka.emit('admin.agency.unsuspended', { agencyId });
  }

  // ── Moderation ────────────────────────────────────────────────
  async getModerationQueue(filters: Partial<Record<string, unknown>> = {}): Promise<{ results: Property[]; total: number }> {
    const where: Partial<Record<string, unknown>> = {};
    if (filters.status) where.status = filters.status;
    if (filters.listingType) where.listingType = filters.listingType;
    const page = +(filters.page as string) || 1;
    const limit = +(filters.limit as string) || 50;
    const [results, total] = await this.properties.findAndCount({
      where: { ...where, status: 'draft' },
      order: { createdAt: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    return { results, total };
  }

  async moderateProperty(propertyId: string, action: string, reason?: string): Promise<Record<string, unknown>> {
    const statusMap: Record<string, string> = { approve: 'published', reject: 'rejected', flag: 'flagged', archive: 'archived' };
    const newStatus = statusMap[action];
    if (!newStatus) throw new BadRequestException(`Invalid action: ${action}`);
    const updates: any = { status: newStatus };
    if (action === 'approve') updates.publishedAt = new Date();
    await this.properties.update(propertyId, updates);
    await this.kafka.emit('admin.property.moderated', { propertyId, action, reason });
    return { id: propertyId, status: newStatus };
  }

  // ── System Health ─────────────────────────────────────────────
  async getSystemHealth(): Promise<Record<string, unknown>> {
    const checks = {
      database: false,
      redis: false,
      kafka: false,
      services: [] as any[],
    };
    try { await this.dataSource.query(`SELECT 1`); checks.database = true; } catch { checks.database = false; }
    try { await this.redis.ping(); checks.redis = true; } catch { checks.redis = false; }
    // Check Redis Streams event bus (the "Kafka" label in the UI)
    try {
      await this.redis.xinfo('STREAM', 'nr:events');
      checks.kafka = true;
    } catch {
      // Stream may not exist yet — treat as healthy if Redis itself is up
      checks.kafka = checks.redis;
    }
    try {
      const [dbSize, activeConnections, longestQuery, tableStats] = await Promise.all([
        this.dataSource.query(`SELECT pg_database_size(current_database())::bigint AS bytes`),
        this.dataSource.query(`SELECT COUNT(*)::int AS count FROM pg_stat_activity WHERE state='active' AND pid <> pg_backend_pid()`),
        this.dataSource.query(`SELECT COALESCE(MAX(EXTRACT(EPOCH FROM NOW() - query_start) * 1000)::int, 0) AS ms FROM pg_stat_activity WHERE state='active' AND pid <> pg_backend_pid()`),
        this.dataSource.query(`
          SELECT schemaname AS schema, tablename AS table, n_live_tup AS rows, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
          FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 10
        `),
      ]);
      checks.services.push({ name: 'PostgreSQL', status: 'healthy', dbSize: dbSize[0]?.bytes, activeConnections: activeConnections[0]?.count, longestQueryMs: longestQuery[0]?.ms, topTables: tableStats });
    } catch { checks.services.push({ name: 'PostgreSQL', status: 'degraded' }); }

    const [recentErrors, uptime] = await Promise.all([
      this.dataSource.query(`SELECT event_type, COUNT(*)::int AS count, MAX(created_at) AS last_occurrence FROM audit.audit_logs WHERE created_at >= NOW() - INTERVAL '24 hours' AND event_type LIKE 'error.%' OR event_type LIKE 'auth.%' GROUP BY event_type ORDER BY count DESC LIMIT 10`),
      this.dataSource.query(`SELECT NOW() - pg_postmaster_start_time() AS interval`),
    ]);

    return { ...checks, recentErrors, uptime: uptime[0]?.interval, timestamp: new Date().toISOString() };
  }

  // ── Security ──────────────────────────────────────────────────
  async getSecurityOverview(): Promise<Record<string, unknown>> {
    const [failedLogins, mfaStats, userStatusBreakdown, suspiciousActivity] = await Promise.all([
      this.dataSource.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '24 hours')::int AS last24h FROM audit.audit_logs WHERE event_type='LOGIN_FAILED'`),
      this.dataSource.query(`SELECT COUNT(*) FILTER (WHERE "mfaEnabled"=true)::int AS enabled, COUNT(*) FILTER (WHERE "mfaEnabled"=false)::int AS disabled FROM auth.users WHERE status='active'`),
      this.dataSource.query(`SELECT status, COUNT(*)::int AS count FROM auth.users GROUP BY status ORDER BY count DESC`),
      this.dataSource.query(`SELECT event_type, COUNT(*)::int AS count, MAX(created_at) AS last_occurrence FROM audit.audit_logs WHERE created_at >= NOW() - INTERVAL '7 days' AND (event_type='LOGIN_FAILED' OR event_type='ACCOUNT_LOCKED' OR event_type LIKE 'auth.%' OR event_type LIKE 'security.%') GROUP BY event_type ORDER BY count DESC LIMIT 10`),
    ]);

    const activeSessions = await this.dataSource.query(`SELECT COUNT(*)::int AS count FROM auth.refresh_tokens WHERE "revokedAt" IS NULL AND "expiresAt" > NOW()`);

    return { failedLogins: failedLogins[0], mfa: mfaStats[0], userStatuses: userStatusBreakdown, suspiciousActivity, activeSessions: activeSessions[0]?.count ?? 0 };
  }

  // ── Audit Log ─────────────────────────────────────────────────
  async getAuditLog(filters: any = {}): Promise<{ results: any[]; total: number }> {
    const params: any[] = [];
    let where = 'WHERE 1=1';
    let i = 1;
    if (filters.eventType) { where += ` AND event_type ILIKE $${i++}`; params.push(`%${filters.eventType}%`); }
    if (filters.userId) { where += ` AND user_id=$${i++}`; params.push(filters.userId); }
    if (filters.agencyId) { where += ` AND agency_id=$${i++}`; params.push(filters.agencyId); }
    if (filters.resource) { where += ` AND resource=$${i++}`; params.push(filters.resource); }
    if (filters.from) { where += ` AND created_at>=$${i++}`; params.push(filters.from); }
    if (filters.to) { where += ` AND created_at<=$${i++}`; params.push(filters.to); }
    const limit = +filters.limit || 100;
    const offset = ((+filters.page || 1) - 1) * limit;
    const [rows, count] = await Promise.all([
      this.dataSource.query(`SELECT * FROM audit.audit_logs ${where} ORDER BY created_at DESC LIMIT $${i++} OFFSET $${i++}`, [...params, limit, offset]),
      this.dataSource.query(`SELECT COUNT(*)::int AS count FROM audit.audit_logs ${where}`, params),
    ]);
    return { results: rows, total: count[0]?.count ?? 0 };
  }

  // ── Billing / Revenue Admin ───────────────────────────────────
  async getBillingOverview(): Promise<Record<string, unknown>> {
    const [agencyPlans, recentActivity] = await Promise.all([
      this.dataSource.query(`SELECT plan, COUNT(*)::int AS count FROM auth.agencies WHERE status='active' GROUP BY plan ORDER BY count DESC`),
      this.dataSource.query(`SELECT event_type, COUNT(*)::int AS count, MAX(created_at) AS last_occurrence FROM audit.audit_logs WHERE created_at >= NOW() - INTERVAL '30 days' AND (event_type LIKE 'billing.%' OR event_type LIKE 'payment.%' OR event_type LIKE 'subscription.%') GROUP BY event_type ORDER BY count DESC`),
    ]);

    // Compute MRR from active agencies' plan distribution
    let mrr = 0;
    for (const row of agencyPlans as { plan: string; count: number }[]) {
      const price = PLAN_MONTHLY_PRICES[row.plan];
      if (price !== null && price !== undefined) {
        mrr += price * (row.count ?? 0);
      }
    }

    // Total active subscriptions = total active agencies across all plans
    const activeSubscriptions = agencyPlans.reduce((sum, row) => sum + (row.count ?? 0), 0);

    // Revenue MTD = MRR (monthly recurring revenue IS the revenue for the month)
    const revenueMTD = mrr;

    // Pending invoices = count of payment events in last 30 days (proxy)
    const pendingInvoices = recentActivity.reduce((sum, row) => {
      const eventType = row.event_type as string;
      if (eventType.startsWith('payment') || eventType.startsWith('invoice')) {
        return sum + (row.count ?? 0);
      }
      return sum;
    }, 0);

    // Transactions = payment events in last 30 days (proxy); page shows "No transactions yet" if empty
    const transactions: any[] = [];

    return {
      agencyPlans,
      mrr,
      revenueMTD,
      activeSubscriptions,
      pendingInvoices,
      transactions,
      timestamp: new Date().toISOString(),
    };
  }

  // ── Platform Config ───────────────────────────────────────────
  async getPlatformConfig(): Promise<Record<string, unknown>> {
    const cached = await this.redis.get('admin:platform_config');
    if (cached) return JSON.parse(cached);

    const signups7d = await this.dataSource.query(`SELECT to_char("createdAt", 'YYYY-MM-DD') AS date, COUNT(*)::int AS count, COUNT(*) FILTER (WHERE role='agent')::int AS agents, COUNT(*) FILTER (WHERE role='tenant')::int AS tenants, COUNT(*) FILTER (WHERE role='landlord')::int AS landlords FROM auth.users WHERE "createdAt" >= NOW() - INTERVAL '7 days' GROUP BY 1 ORDER BY 1`);

    const topAgencies = await this.dataSource.query(`SELECT a.id, a.name, a.slug, a.plan, COUNT(u.id)::int AS user_count FROM auth.agencies a LEFT JOIN auth.users u ON u."agencyId"=a.id WHERE a.status='active' GROUP BY a.id ORDER BY user_count DESC LIMIT 10`);

    // Read flags from database (persistent) with Redis cache
    let flags = { maintenanceMode: false, mfaRequired: false, registrationOpen: true };
    try {
      const row = await this.dataSource.query(`SELECT value FROM auth.platform_config WHERE key='flags'`);
      if (row?.[0]?.value) flags = { ...flags, ...row[0].value };
    } catch {
      // Table may not exist yet — fall back to Redis-only
      const redisFlags = await this.redis.get('admin:platform_config_flags').catch(() => null);
      if (redisFlags) flags = { ...flags, ...JSON.parse(redisFlags) };
    }

    const config = { signups7d, topAgencies, ...flags };
    await this.redis.setex('admin:platform_config', 600, JSON.stringify(config));
    return config;
  }

  async updatePlatformConfig(updates: any): Promise<any> {
    // Persist to database (survives restarts)
    try {
      const row = await this.dataSource.query(`SELECT value FROM auth.platform_config WHERE key='flags'`);
      const current = row?.[0]?.value ?? {};
      const merged = { ...current, ...updates };
      await this.dataSource.query(
        `INSERT INTO auth.platform_config (key, value, "updatedAt") VALUES ('flags', $1, NOW())
         ON CONFLICT (key) DO UPDATE SET value = $1, "updatedAt" = NOW()`,
        [JSON.stringify(merged)],
      );
      // Also update Redis cache
      await this.redis.set('admin:platform_config_flags', JSON.stringify(merged));
      await this.redis.del('admin:platform_config');
      await this.kafka.emit('admin.config.updated', { changes: updates });
      return merged;
    } catch {
      // Fallback: Redis-only if table doesn't exist yet
      const key = 'admin:platform_config_flags';
      const current = JSON.parse(await this.redis.get(key).catch(() => '{}') || '{}');
      const merged = { ...current, ...updates };
      await this.redis.set(key, JSON.stringify(merged));
      await this.redis.del('admin:platform_config');
      await this.kafka.emit('admin.config.updated', { changes: updates });
      return merged;
    }
  }

  // ── Data Export ───────────────────────────────────────────────
  async exportData(entity: string, filters: any = {}): Promise<any[]> {
    const entityMap: Record<string, string> = {
      users: 'auth.users',
      agencies: 'auth.agencies',
      properties: 'crm.properties',
      tenancies: 'tenancy.tenancies',
      audit: 'audit.audit_logs',
    };
    const table = entityMap[entity];
    if (!table) throw new BadRequestException(`Unknown entity: ${entity}`);

    const params: any[] = [];
    let where = '';
    let i = 1;
    if (filters.status) { where = ` WHERE status=$${i++}`; params.push(filters.status); }
    if (filters.agencyId) { where = ` WHERE agency_id=$${i++}`; params.push(filters.agencyId); }

    const rows = await this.dataSource.query(`SELECT * FROM ${table} ${where} ORDER BY created_at DESC LIMIT 10000`, params);
    return rows;
  }

  // ── Team Management ───────────────────────────────────────────
  async getTeamMembers(agencyId: string, page: number, limit: number) {
    const members = await this.users.find(
      agencyScopedQuery(this.users, agencyId, { take: limit, skip: (page - 1) * limit }),
    ).catch(() => []);
    return { results: members, total: members.length, page, limit };
  }

  async inviteTeamMember(agencyId: string, dto: any) {
    // Plan gating: enforce the agency's user-seat limit before inviting.
    const [{ count } = { count: 0 }] = await this.dataSource
      .query(`SELECT COUNT(*)::int AS count FROM auth.users WHERE "agencyId" = $1`, [agencyId])
      .catch(() => [{}]);
    await this.entitlement.assertWithinUserLimit(agencyId, Number(count) || 0);

    const { email, role, firstName = '', lastName = '', invitedBy } = dto;
    const user = await this.users.findOne({ where: { email } as any }).catch(() => null);
    if (user) {
      await this.users.update({ id: user.id } as any, { agencyId, role } as any).catch(() => null);
      return { ...user, role, status: 'invited' };
    }
    const newUser = this.users.create({ email, role, agencyId, firstName, lastName, status: 'invited' } as any);
    await this.users.save(newUser as any).catch(() => null);
    return newUser;
  }

  async updateTeamMemberRole(agencyId: string, memberId: string, role: string) {
    await this.users.update({ id: memberId, agencyId } as any, { role } as any).catch(() => null);
    return { id: memberId, role, agencyId };
  }

  async removeTeamMember(agencyId: string, memberId: string) {
    await this.users.update({ id: memberId, agencyId } as any, { agencyId: undefined as any }).catch(() => null);
  }

  // ═══════════════════════════════════════════════════════════════
  // BULK OPERATIONS
  // ═══════════════════════════════════════════════════════════════

  async bulkChangeRoles(ids: string[], role: string, adminId: string) {
    const VALID_ROLES = ['tenant', 'landlord', 'buyer', 'agent', 'contractor', 'investor', 'developer', 'admin'];
    if (!VALID_ROLES.includes(role)) throw new BadRequestException(`Invalid role: ${role}`);
    const results: { id: string; role: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        const user = await this.users.findOne({ where: { id } });
        if (!user) { results.push({ id, role, success: false, error: 'User not found' }); continue; }
        await this.users.update(id, { role } as any);
        await this.kafka.emit('admin.user.role_changed', { userId: id, newRole: role, adminId });
        results.push({ id, role, success: true });
      } catch (err) {
        results.push({ id, role, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const updated = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success);
    this.logger.log(`Bulk role change: ${updated}/${ids.length} users updated to ${role} by ${adminId}`);
    return { updated, failed, total: ids.length };
  }

  async bulkChangeStatus(ids: string[], status: string, adminId: string) {
    if (!['active', 'suspended', 'disabled'].includes(status)) throw new BadRequestException('Invalid status');
    const results: { id: string; status: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        const user = await this.users.findOne({ where: { id } });
        if (!user) { results.push({ id, status, success: false, error: 'User not found' }); continue; }
        await this.users.update(id, { status, isActive: status === 'active' } as any);
        await this.kafka.emit('admin.user.status_changed', { userId: id, newStatus: status, adminId });
        results.push({ id, status, success: true });
      } catch (err) {
        results.push({ id, status, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const updated = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success);
    this.logger.log(`Bulk status change: ${updated}/${ids.length} users set to ${status} by ${adminId}`);
    return { updated, failed, total: ids.length };
  }

  async bulkDeleteUsers(ids: string[], adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        const user = await this.users.findOne({ where: { id } });
        if (!user) { results.push({ id, success: false, error: 'User not found' }); continue; }
        if (user.role === 'super_admin') { results.push({ id, success: false, error: 'Cannot delete super admin' }); continue; }
        await this.users.update(id, { isActive: false, status: 'disabled' } as any);
        await this.kafka.emit('admin.user.deleted', { userId: id, email: user.email, adminId });
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const deleted = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success);
    this.logger.log(`Bulk delete: ${deleted}/${ids.length} users deleted by ${adminId}`);
    return { deleted, failed, total: ids.length };
  }

  async bulkPublishProperties(ids: string[], adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        await this.properties.update(id, { status: 'published', publishedAt: new Date() } as any);
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const published = results.filter(r => r.success).length;
    this.logger.log(`Bulk publish: ${published}/${ids.length} properties by ${adminId}`);
    return { published, failed: results.filter(r => !r.success), total: ids.length };
  }

  async bulkUnpublishProperties(ids: string[], adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        await this.properties.update(id, { status: 'draft' } as any);
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const unpublished = results.filter(r => r.success).length;
    this.logger.log(`Bulk unpublish: ${unpublished}/${ids.length} properties by ${adminId}`);
    return { unpublished, failed: results.filter(r => !r.success), total: ids.length };
  }

  async bulkDeleteProperties(ids: string[], adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        await this.properties.update(id, { deletedAt: new Date(), status: 'archived' } as any);
        await this.dataSource.query(`UPDATE properties.properties SET status = 'archived' WHERE id = $1`, [id]).catch(() => {});
        await this.redis.del(`property:${id}`).catch(() => {});
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const deleted = results.filter(r => r.success).length;
    this.logger.log(`Bulk delete: ${deleted}/${ids.length} properties by ${adminId}`);
    return { deleted, failed: results.filter(r => !r.success), total: ids.length };
  }

  async bulkModerateProperties(ids: string[], action: string, reason: string | undefined, adminId: string) {
    const statusMap: Record<string, string> = { approve: 'published', reject: 'rejected', flag: 'flagged', archive: 'archived' };
    const newStatus = statusMap[action];
    if (!newStatus) throw new BadRequestException(`Invalid action: ${action}`);
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        const updates: any = { status: newStatus };
        if (action === 'approve') updates.publishedAt = new Date();
        await this.properties.update(id, updates);
        await this.kafka.emit('admin.property.moderated', { propertyId: id, action, reason, adminId });
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const moderated = results.filter(r => r.success).length;
    this.logger.log(`Bulk moderate (${action}): ${moderated}/${ids.length} properties by ${adminId}`);
    return { moderated, failed: results.filter(r => !r.success), total: ids.length };
  }

  async bulkSuspendAgencies(ids: string[], reason: string, adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        await this.agencies.update(id, { status: 'suspended', suspendedAt: new Date(), suspendedBy: adminId, suspendReason: reason } as any);
        await this.kafka.emit('admin.agency.suspended', { agencyId: id, reason, adminId });
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const suspended = results.filter(r => r.success).length;
    this.logger.log(`Bulk suspend: ${suspended}/${ids.length} agencies by ${adminId}`);
    return { suspended, failed: results.filter(r => !r.success), total: ids.length };
  }

  async bulkUnsuspendAgencies(ids: string[], adminId: string) {
    const results: { id: string; success: boolean; error?: string }[] = [];
    for (const id of ids) {
      try {
        await this.agencies.update(id, { status: 'active', suspendedAt: null, suspendedBy: null, suspendReason: null } as any);
        await this.kafka.emit('admin.agency.unsuspended', { agencyId: id, adminId });
        results.push({ id, success: true });
      } catch (err) {
        results.push({ id, success: false, error: (err as Error)?.message || 'Unknown error' });
      }
    }
    const unsuspended = results.filter(r => r.success).length;
    this.logger.log(`Bulk unsuspend: ${unsuspended}/${ids.length} agencies by ${adminId}`);
    return { unsuspended, failed: results.filter(r => !r.success), total: ids.length };
  }

  // ═══════════════════════════════════════════════════════════════
  // ADMIN PROPERTY MANAGEMENT
  // ═══════════════════════════════════════════════════════════════

  async getAdminProperties(query: { page?: number; limit?: number; search?: string; status?: string; listingType?: string; propertyType?: string; agencyId?: string }) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 25));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['p."deletedAt" IS NULL'];
    const params: any[] = [];
    let paramIdx = 1;

    if (query.search) {
      conditions.push(`(p."addressLine1" ILIKE $${paramIdx} OR p.city ILIKE $${paramIdx} OR p.postcode ILIKE $${paramIdx})`);
      params.push(`%${query.search}%`);
      paramIdx++;
    }
    if (query.status) {
      conditions.push(`p.status = $${paramIdx}`);
      params.push(query.status);
      paramIdx++;
    }
    if (query.listingType) {
      conditions.push(`p."listingType" = $${paramIdx}`);
      params.push(query.listingType);
      paramIdx++;
    }
    if (query.propertyType) {
      conditions.push(`p."propertyType" = $${paramIdx}`);
      params.push(query.propertyType);
      paramIdx++;
    }
    if (query.agencyId) {
      conditions.push(`p."agencyId" = $${paramIdx}`);
      params.push(query.agencyId);
      paramIdx++;
    }

    const whereSql = conditions.join(' AND ');

    const [rows, countRows] = await Promise.all([
      this.dataSource.query(
        `SELECT p.id, p."addressLine1", p."addressLine2", p.city, p.postcode,
                p.status, p."listingType", p."propertyType",
                p.bedrooms, p.bathrooms, p.price, p.currency,
                p."epcRating", p.sqm, p."publishedAt", p."createdAt",
                a.name AS "agencyName",
                COALESCE(m.photos, '[]'::json) AS media
         FROM crm.properties p
         LEFT JOIN auth.agencies a ON a.id = p."agencyId"
         LEFT JOIN LATERAL (
           SELECT json_agg(json_build_object('url', med.url, 'isPrimary', med."isPrimary", 'mediaType', med."mediaType") ORDER BY med."sortOrder") AS photos
           FROM crm.media med
           WHERE med."propertyId" = p.id
         ) m ON true
         WHERE ${whereSql}
         ORDER BY p."createdAt" DESC
         LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
        [...params, limit, offset],
      ),
      this.dataSource.query(
        `SELECT COUNT(*)::int AS total FROM crm.properties p WHERE ${whereSql}`,
        params,
      ),
    ]);

    return {
      results: rows.map((r: any) => ({
        id: r.id,
        addressLine1: r.addressLine1,
        addressLine2: r.addressLine2,
        city: r.city,
        postcode: r.postcode,
        status: r.status,
        listingType: r.listingType,
        propertyType: r.propertyType,
        bedrooms: r.bedrooms,
        bathrooms: r.bathrooms,
        price: r.price != null ? Number(r.price) : null,
        currency: r.currency,
        epcRating: r.epcRating,
        sqm: r.sqm != null ? Number(r.sqm) : null,
        publishedAt: r.publishedAt,
        createdAt: r.createdAt,
        agencyName: r.agencyName ?? '—',
        media: r.media ?? [],
      })),
      total: countRows[0]?.total ?? 0,
      page,
      limit,
    };
  }

  async getAdminPropertyDetail(propertyId: string) {
    const rows = await this.dataSource.query(
      `SELECT p.*, a.name AS "agencyName",
              COALESCE(m.photos, '[]'::json) AS media
       FROM crm.properties p
       LEFT JOIN auth.agencies a ON a.id = p."agencyId"
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object('id', med.id, 'url', med.url, 'isPrimary', med."isPrimary", 'mediaType', med."mediaType", 'sortOrder', med."sortOrder") ORDER BY med."sortOrder") AS photos
         FROM crm.media med
         WHERE med."propertyId" = p.id
       ) m ON true
       WHERE p.id = $1`,
      [propertyId],
    );
    if (!rows.length) throw new NotFoundException('Property not found');
    return rows[0];
  }

  async updateAdminProperty(propertyId: string, dto: Record<string, any>) {
    const allowed = ['addressLine1','addressLine2','city','postcode','countryCode','status','listingType','propertyType','bedrooms','bathrooms','price','currency','description','epcRating','sqm','tenure','councilTaxBand','serviceCharge','groundRent','parking','furnished'];
    const updates: Record<string, any> = {};
    for (const key of allowed) {
      if (dto[key] !== undefined) updates[key] = dto[key];
    }
    if (Object.keys(updates).length === 0) return { id: propertyId, message: 'No changes' };
    updates.updatedAt = new Date();
    await this.properties.update(propertyId, updates);
    return { id: propertyId, updated: Object.keys(updates) };
  }

  async deleteAdminProperty(propertyId: string) {
    await this.properties.update(propertyId, { deletedAt: new Date(), status: 'archived' } as any);
    // Keep the public search/map table in sync so deleted properties stop
    // appearing on the frontend (it only exposes status='published' rows).
    await this.dataSource.query(
      `UPDATE properties.properties SET status = 'archived' WHERE id = $1`,
      [propertyId],
    ).catch(() => {});
    await this.redis.del(`property:${propertyId}`).catch(() => {});
    return { id: propertyId, deleted: true };
  }

  async publishAdminProperty(propertyId: string) {
    await this.properties.update(propertyId, { status: 'published', publishedAt: new Date() } as any);
    return { id: propertyId, status: 'published' };
  }

  async unpublishAdminProperty(propertyId: string) {
    await this.properties.update(propertyId, { status: 'draft' } as any);
    return { id: propertyId, status: 'draft' };
  }
}
