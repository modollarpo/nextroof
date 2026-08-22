import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, Between, MoreThanOrEqual, LessThanOrEqual, Not, IsNull } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { CalendarConnection, CalendarEvent, CalendarSyncLog } from './calendar-sync.entity';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  ConnectCalendarDto, CreateCalendarEventDto, UpdateCalendarEventDto,
  SyncCalendarDto, CheckConflictsDto,
} from './dto';
import { googleExchangeCode, microsoftExchangeCode } from '../common/utils/oauth-utils';

@Injectable()
export class CalendarSyncService {
  private readonly logger = new Logger(CalendarSyncService.name);

  constructor(
    @InjectRepository(CalendarConnection)
    private readonly connRepo: Repository<CalendarConnection>,
    @InjectRepository(CalendarEvent)
    private readonly eventRepo: Repository<CalendarEvent>,
    @InjectRepository(CalendarSyncLog)
    private readonly syncLogRepo: Repository<CalendarSyncLog>,
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
    private readonly kafka: KafkaProducerService,
  ) {}

  // ── Connection Management ───────────────────────────────────

  async connectCalendar(userId: string, dto: ConnectCalendarDto): Promise<CalendarConnection> {
    const connection = this.connRepo.create({
      userId,
      provider: dto.provider,
      accessToken: dto.accessToken ?? '',
      refreshToken: dto.refreshToken ?? null,
      calendarId: dto.calendarId ?? null,
      syncDirection: dto.syncDirection ?? 'bidirectional',
      isActive: true,
    });
    const saved = await this.connRepo.save(connection);
    this.logger.log(`Calendar connected: ${saved.id} provider=${saved.provider} user=${userId}`);

    // Trigger initial sync in background (may fail if no valid tokens yet)
    this.syncCalendar(saved.id, userId).catch(err =>
      this.logger.error(`Initial sync failed for ${saved.id}: ${err.message}`),
    );

    return saved;
  }

  async oauthCallback(provider: string, userId: string, code: string): Promise<CalendarConnection> {
    const connection = await this.connRepo.findOne({ where: { userId, provider } });
    if (!connection) {
      throw new NotFoundException('Calendar connection not found');
    }

    let tokenData: { access_token: string; refresh_token?: string; expires_in?: number };

    if (provider === 'google') {
      tokenData = await googleExchangeCode(code);
    } else if (provider === 'microsoft') {
      tokenData = await microsoftExchangeCode(code);
    } else {
      throw new BadRequestException(`Unknown OAuth provider: ${provider}`);
    }

    connection.accessToken = tokenData.access_token;
    connection.refreshToken = tokenData.refresh_token ?? null;
    if (tokenData.expires_in) {
      connection.tokenExpiry = new Date(Date.now() + tokenData.expires_in * 1000);
    }
    connection.isActive = true;

    await this.connRepo.save(connection);
    this.logger.log(`${provider} OAuth tokens stored for connection ${connection.id}`);

    // Trigger sync with valid tokens
    await this.syncCalendar(connection.id, userId).catch(err =>
      this.logger.error(`Sync failed after OAuth callback: ${err.message}`),
    );

    return connection;
  }

  async disconnectCalendar(connectionId: string, userId: string): Promise<void> {
    const conn = await this.connRepo.findOne({ where: { id: connectionId } });
    if (!conn) throw new NotFoundException('Calendar connection not found');
    if (conn.userId !== userId) throw new ForbiddenException('Not your connection');

    await this.connRepo.update(connectionId, { isActive: false });
    this.logger.log(`Calendar disconnected: ${connectionId}`);
  }

  async getOAuthRedirectUrl(provider: string, token: string): Promise<string> {
    if (!token || token === 'null' || token === 'undefined') throw new BadRequestException('Token required for OAuth redirect');
    let userId: string;
    try {
      const decoded = jwt.verify(token, this.config.get<string>('JWT_SECRET')!) as any;
      userId = decoded.sub;
    } catch (err) {
      throw new ForbiddenException('Invalid token');
    }

    const state = Buffer.from(JSON.stringify({ userId, provider })).toString('base64');
    const redirectUri = `${this.config.get('NEXT_PUBLIC_API_URL')}/calendar/oauth/${provider}/callback`;

    if (provider === 'google') {
      const clientId = this.config.get('GOOGLE_CLIENT_ID');
      if (!clientId) throw new BadRequestException('Google OAuth not configured');
      return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=https://www.googleapis.com/auth/calendar&access_type=offline&prompt=consent&state=${state}`;
    } else if (provider === 'outlook') {
      const clientId = this.config.get('MICROSOFT_CLIENT_ID');
      if (!clientId) throw new BadRequestException('Microsoft OAuth not configured');
      return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=offline_access%20Calendars.ReadWrite&state=${state}`;
    }
    throw new BadRequestException('Unsupported provider');
  }

  async handleOAuthCallback(provider: string, code: string, state: string): Promise<void> {
    if (!code || !state) throw new BadRequestException('Missing code or state');
    
    let stateData: any;
    try {
      stateData = JSON.parse(Buffer.from(state, 'base64').toString('utf-8'));
    } catch (e) {
      throw new BadRequestException('Invalid state parameter');
    }
    const { userId } = stateData;
    const redirectUri = `${this.config.get('NEXT_PUBLIC_API_URL')}/calendar/oauth/${provider}/callback`;

    let accessToken = '';
    let refreshToken = null;

    if (provider === 'google') {
      const clientId = this.config.get('GOOGLE_CLIENT_ID');
      const clientSecret = this.config.get('GOOGLE_CLIENT_SECRET');
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId!,
          client_secret: clientSecret!,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      });
      const data = await res.json() as any;
      if (!res.ok) throw new BadRequestException(`Google OAuth error: ${data.error_description || data.error}`);
      accessToken = data.access_token;
      refreshToken = data.refresh_token || null;
    } else if (provider === 'outlook') {
      const clientId = this.config.get('MICROSOFT_CLIENT_ID');
      const clientSecret = this.config.get('MICROSOFT_CLIENT_SECRET');
      const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId!,
          client_secret: clientSecret!,
          code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      });
      const data = await res.json() as any;
      if (!res.ok) throw new BadRequestException(`Microsoft OAuth error: ${data.error_description || data.error}`);
      accessToken = data.access_token;
      refreshToken = data.refresh_token || null;
    } else {
      throw new BadRequestException('Unsupported provider');
    }

    // Upsert connection
    let connection = await this.connRepo.findOne({ where: { userId, provider } });
    if (connection) {
      connection.accessToken = accessToken;
      if (refreshToken) connection.refreshToken = refreshToken;
      connection.isActive = true;
      await this.connRepo.save(connection);
    } else {
      connection = this.connRepo.create({
        userId,
        provider,
        accessToken,
        refreshToken,
        syncDirection: 'bidirectional',
        isActive: true,
      });
      await this.connRepo.save(connection);
    }

    // Trigger initial sync
    this.syncCalendar(connection.id, userId).catch(err =>
      this.logger.error(`Initial sync failed for ${connection.id}: ${err.message}`),
    );
  }

  async getConnections(userId: string): Promise<CalendarConnection[]> {
    return this.connRepo.find({ where: { userId, isActive: true }, order: { createdAt: 'DESC' } });
  }

  // ── Sync Engine ─────────────────────────────────────────────

  async syncCalendar(connectionId?: string, userId?: string, forceFullSync = false): Promise<CalendarSyncLog> {
    const startTime = Date.now();
    const where: Record<string, unknown> = { isActive: true };
    if (connectionId) where.id = connectionId;
    if (userId) where.userId = userId;

    const connections = await this.connRepo.find({ where });
    let eventsSynced = 0;
    let eventsFailed = 0;
    const errors: Record<string, unknown>[] = [];

    for (const conn of connections) {
      try {
        const result = await this.syncProvider(conn, forceFullSync);
        eventsSynced += result.synced;
        eventsFailed += result.failed;
        errors.push(...result.errors);

        await this.connRepo.update(conn.id, { lastSyncedAt: new Date() });
      } catch (err) {
        eventsFailed++;
        errors.push({ connectionId: conn.id, error: err.message });
        this.logger.error(`Sync failed for connection ${conn.id}: ${err.message}`);
      }
    }

    const duration = Date.now() - startTime;
    const log = this.syncLogRepo.create({
      connectionId: connectionId ?? null,
      direction: 'inbound',
      eventsSynced,
      eventsFailed,
      errors,
      duration,
      syncedAt: new Date(),
    });
    const savedLog = await this.syncLogRepo.save(log);

    await this.kafka.emit('calendar.sync.completed', {
      eventsSynced,
      eventsFailed,
      duration,
      connectionCount: connections.length,
    });

    return savedLog;
  }

  private async syncProvider(
    conn: CalendarConnection,
    forceFull: boolean,
  ): Promise<{ synced: number; failed: number; errors: Record<string, unknown>[] }> {
    let synced = 0;
    let failed = 0;
    const errors: any[] = [];

    switch (conn.provider) {
      case 'google':
        return this.syncGoogle(conn);
      case 'outlook':
        return this.syncOutlook(conn);
      case 'caldav':
        return this.syncCalDAV(conn);
      default:
        return { synced: 0, failed: 0, errors: [{ provider: conn.provider, error: 'Unsupported provider' }] };
    }
  }

  private async syncGoogle(conn: CalendarConnection): Promise<{ synced: number; failed: number; errors: Record<string, unknown>[] }> {
    let synced = 0;
    let failed = 0;
    const errors: Record<string, unknown>[] = [];

    try {
      const calId = conn.calendarId ?? 'primary';
      let url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events?maxResults=250`;
      if (conn.syncToken && !conn.metadata?.forceFull) {
        url += `&syncToken=${encodeURIComponent(conn.syncToken)}`;
      } else {
        const timeMin = new Date(Date.now() - 30 * 86400000).toISOString();
        const timeMax = new Date(Date.now() + 90 * 86400000).toISOString();
        url += `&timeMin=${timeMin}&timeMax=${timeMax}`;
      }

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${conn.accessToken}` },
      });

      if (!res.ok) {
        const errText = await res.text();
        errors.push({ provider: 'google', error: `HTTP ${res.status}: ${errText}` });
        return { synced, failed: 1, errors };
      }

      const data = await res.json() as any;
      for (const item of data.items ?? []) {
        try {
          await this.upsertEventFromExternal(conn, item);
          synced++;
        } catch (err) {
          failed++;
          errors.push({ externalId: item.id, error: err.message });
        }
      }

      if (data.nextSyncToken) {
        await this.connRepo.update(conn.id, { syncToken: data.nextSyncToken });
      }
    } catch (err) {
      failed++;
      errors.push({ provider: 'google', error: err.message });
    }

    return { synced, failed, errors };
  }

  private async syncOutlook(conn: CalendarConnection): Promise<{ synced: number; failed: number; errors: Record<string, unknown>[] }> {
    let synced = 0;
    let failed = 0;
    const errors: Record<string, unknown>[] = [];

    try {
      const timeMin = new Date(Date.now() - 30 * 86400000).toISOString();
      const timeMax = new Date(Date.now() + 90 * 86400000).toISOString();
      let url = `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${timeMin}&endDateTime=${timeMax}&$top=250`;
      if (conn.syncToken) {
        url = `https://graph.microsoft.com/v1.0/me/calendarView?deltaToken=${encodeURIComponent(conn.syncToken)}&$top=250`;
      }

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${conn.accessToken}`,
          Prefer: 'outlook.timezone="UTC"',
        },
      });

      if (!res.ok) {
        const errText = await res.text();
        errors.push({ provider: 'outlook', error: `HTTP ${res.status}: ${errText}` });
        return { synced, failed: 1, errors };
      }

      const data = await res.json() as any;
      for (const item of data.value ?? []) {
        try {
          await this.upsertEventFromOutlook(conn, item);
          synced++;
        } catch (err) {
          failed++;
          errors.push({ externalId: item.id, error: err.message });
        }
      }

      // Handle delta links for incremental sync
      if (data['@odata.deltaLink']) {
        const deltaMatch = data['@odata.deltaLink'].match(/deltaToken=([^&]+)/);
        if (deltaMatch) {
          await this.connRepo.update(conn.id, { syncToken: deltaMatch[1] });
        }
      }
    } catch (err) {
      failed++;
      errors.push({ provider: 'outlook', error: err.message });
    }

    return { synced, failed, errors };
  }

  private async syncCalDAV(conn: CalendarConnection): Promise<{ synced: number; failed: number; errors: Record<string, unknown>[] }> {
    // CalDAV PROPFIND sync
    let synced = 0;
    let failed = 0;
    const errors: Record<string, unknown>[] = [];

    try {
      const caldavUrl = conn.calendarId ?? conn.metadata?.caldavUrl;
      if (!caldavUrl) {
        errors.push({ provider: 'caldav', error: 'No CalDAV URL configured' });
        return { synced, failed: 1, errors };
      }

      const propfindBody = `<?xml version="1.0" encoding="UTF-8"?>
        <d:propfind xmlns:d="DAV:">
          <d:prop><d:getetag/></d:prop>
        </d:propfind>`;

      const res = await fetch(caldavUrl, {
        method: 'PROPFIND',
        headers: {
          Authorization: `Basic ${Buffer.from(`${conn.userId}:${conn.accessToken}`).toString('base64')}`,
          'Content-Type': 'application/xml; charset=utf-8',
          Depth: '1',
        },
        body: propfindBody,
      });

      if (!res.ok) {
        errors.push({ provider: 'caldav', error: `HTTP ${res.status}` });
        return { synced, failed: 1, errors };
      }

      // Parse CalDAV XML responses and upsert events
      // Simplified: log sync attempt
      this.logger.log(`CalDAV sync completed for ${conn.id}`);
    } catch (err) {
      failed++;
      errors.push({ provider: 'caldav', error: err.message });
    }

    return { synced, failed, errors };
  }

  private async upsertEventFromExternal(conn: CalendarConnection, externalEvent: any): Promise<CalendarEvent> {
    const existing = await this.eventRepo.findOne({
      where: { externalId: externalEvent.id, calendarConnectionId: conn.id },
    });

    const start = externalEvent.start?.dateTime ?? externalEvent.start?.date;
    const end = externalEvent.end?.dateTime ?? externalEvent.end?.date;

    const eventData: Partial<CalendarEvent> = {
      userId: conn.userId,
      agencyId: conn.metadata?.agencyId ?? '',
      externalId: externalEvent.id,
      calendarConnectionId: conn.id,
      title: externalEvent.summary ?? 'Untitled',
      description: externalEvent.description ?? null,
      location: externalEvent.location ?? null,
      startTime: new Date(start),
      endTime: new Date(end),
      allDay: !!externalEvent.start?.date,
      status: externalEvent.status === 'cancelled' ? 'cancelled' : 'confirmed',
      attendees: (externalEvent.attendees ?? []).map((a: any) => ({
        email: a.email,
        name: a.displayName,
        status: a.responseStatus,
      })),
      metadata: { raw: externalEvent },
    };

    if (existing) {
      await this.eventRepo.update(existing.id, eventData);
      return { ...existing, ...eventData } as CalendarEvent;
    }

    const created = this.eventRepo.create(eventData);
    return this.eventRepo.save(created);
  }

  private async upsertEventFromOutlook(conn: CalendarConnection, outlookEvent: any): Promise<CalendarEvent> {
    const existing = await this.eventRepo.findOne({
      where: { externalId: outlookEvent.id, calendarConnectionId: conn.id },
    });

    const eventData: Partial<CalendarEvent> = {
      userId: conn.userId,
      agencyId: conn.metadata?.agencyId ?? '',
      externalId: outlookEvent.id,
      calendarConnectionId: conn.id,
      title: outlookEvent.subject ?? 'Untitled',
      description: outlookEvent.body?.content ?? null,
      location: outlookEvent.location?.displayName ?? null,
      startTime: new Date(outlookEvent.start?.dateTime ?? outlookEvent.start?.date),
      endTime: new Date(outlookEvent.end?.dateTime ?? outlookEvent.end?.date),
      allDay: outlookEvent.isAllDay ?? false,
      status: outlookEvent.showAs === 'free' ? 'tentative' : 'confirmed',
      attendees: (outlookEvent.attendees ?? []).map((a: any) => ({
        email: a.emailAddress?.address,
        name: a.emailAddress?.name,
        status: a.status?.response,
      })),
      metadata: { raw: outlookEvent },
    };

    if (existing) {
      await this.eventRepo.update(existing.id, eventData);
      return { ...existing, ...eventData } as CalendarEvent;
    }

    const created = this.eventRepo.create(eventData);
    return this.eventRepo.save(created);
  }

  // ── Event CRUD ──────────────────────────────────────────────

  async createEvent(dto: CreateCalendarEventDto, userId: string, agencyId: string): Promise<CalendarEvent> {
    const event = this.eventRepo.create({
      userId,
      agencyId,
      title: dto.title,
      description: dto.description,
      location: dto.location,
      startTime: new Date(dto.startTime),
      endTime: new Date(dto.endTime),
      allDay: dto.allDay ?? false,
      eventType: dto.eventType,
      propertyId: dto.propertyId,
      leadId: dto.leadId,
      tenancyId: dto.tenancyId,
      status: dto.status ?? 'confirmed',
      recurrenceRule: dto.recurrenceRule,
      reminderMinutes: dto.reminderMinutes,
      attendees: dto.attendees ?? [],
    });

    const saved = await this.eventRepo.save(event);

    // Push to external calendar
    const connections = await this.connRepo.find({
      where: { userId, isActive: true },
    });
    for (const conn of connections) {
      if (conn.syncDirection === 'pull') continue;
      try {
        await this.pushEventToProvider(conn, saved);
      } catch (err) {
        this.logger.error(`Push failed for connection ${conn.id}: ${err.message}`);
      }
    }

    await this.kafka.emit('calendar.event.created', {
      eventId: saved.id, userId, agencyId, eventType: dto.eventType,
    });

    return saved;
  }

  async updateEvent(eventId: string, dto: UpdateCalendarEventDto, userId: string): Promise<CalendarEvent> {
    const event = await this.eventRepo.findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Calendar event not found');
    if (event.userId !== userId) throw new ForbiddenException('Not your event');

    if (dto.title !== undefined) event.title = dto.title;
    if (dto.description !== undefined) event.description = dto.description;
    if (dto.location !== undefined) event.location = dto.location;
    if (dto.startTime !== undefined) event.startTime = new Date(dto.startTime);
    if (dto.endTime !== undefined) event.endTime = new Date(dto.endTime);
    if (dto.allDay !== undefined) event.allDay = dto.allDay;
    if (dto.eventType !== undefined) event.eventType = dto.eventType;
    if (dto.status !== undefined) event.status = dto.status;
    if (dto.recurrenceRule !== undefined) event.recurrenceRule = dto.recurrenceRule;
    if (dto.reminderMinutes !== undefined) event.reminderMinutes = dto.reminderMinutes;
    if (dto.attendees !== undefined) event.attendees = dto.attendees;

    const saved = await this.eventRepo.save(event);

    // Push update to external calendar
    if (event.externalId && event.calendarConnectionId) {
      const conn = await this.connRepo.findOne({ where: { id: event.calendarConnectionId } });
      if (conn?.isActive) {
        try {
          await this.pushEventToProvider(conn, saved);
        } catch (err) {
          this.logger.error(`Push update failed: ${err.message}`);
        }
      }
    }

    return saved;
  }

  async deleteEvent(eventId: string, userId: string): Promise<void> {
    const event = await this.eventRepo.findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Calendar event not found');
    if (event.userId !== userId) throw new ForbiddenException('Not your event');

    // Delete from external calendar
    if (event.externalId && event.calendarConnectionId) {
      const conn = await this.connRepo.findOne({ where: { id: event.calendarConnectionId } });
      if (conn?.isActive) {
        try {
          await this.deleteFromProvider(conn, event.externalId);
        } catch (err) {
          this.logger.error(`External delete failed: ${err.message}`);
        }
      }
    }

    await this.eventRepo.update(eventId, { status: 'cancelled' });

    await this.kafka.emit('calendar.event.deleted', {
      eventId, userId, agencyId: event.agencyId,
    });
  }

  // ── Provider Push/Delete ────────────────────────────────────

  private async pushEventToProvider(conn: CalendarConnection, event: CalendarEvent): Promise<void> {
    const calId = conn.calendarId ?? 'primary';

    if (conn.provider === 'google') {
      const body = {
        summary: event.title,
        description: event.description,
        location: event.location,
        start: event.allDay
          ? { date: event.startTime.toISOString().slice(0, 10) }
          : { dateTime: event.startTime.toISOString() },
        end: event.allDay
          ? { date: event.endTime.toISOString().slice(0, 10) }
          : { dateTime: event.endTime.toISOString() },
        attendees: (event.attendees ?? []).map((a: { email: string }) => ({ email: a.email })),
      };

      const url = event.externalId
        ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${event.externalId}`
        : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`;

      const res = await fetch(url, {
        method: event.externalId ? 'PUT' : 'POST',
        headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json() as any;
        if (!event.externalId) {
          await this.eventRepo.update(event.id, { externalId: data.id });
        }
      }
    } else if (conn.provider === 'outlook') {
      const body = {
        subject: event.title,
        body: { contentType: 'text', content: event.description ?? '' },
        location: { displayName: event.location ?? '' },
        start: { dateTime: event.startTime.toISOString(), timeZone: 'UTC' },
        end: { dateTime: event.endTime.toISOString(), timeZone: 'UTC' },
        isAllDay: event.allDay,
      };

      const url = event.externalId
        ? `https://graph.microsoft.com/v1.0/me/events/${event.externalId}`
        : `https://graph.microsoft.com/v1.0/me/events`;

      const res = await fetch(url, {
        method: event.externalId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${conn.accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok && !event.externalId) {
        const data = await res.json() as any;
        await this.eventRepo.update(event.id, { externalId: data.id });
      }
    }
  }

  private async deleteFromProvider(conn: CalendarConnection, externalId: string): Promise<void> {
    if (conn.provider === 'google') {
      const calId = conn.calendarId ?? 'primary';
      await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${externalId}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${conn.accessToken}` } },
      );
    } else if (conn.provider === 'outlook') {
      await fetch(`https://graph.microsoft.com/v1.0/me/events/${externalId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${conn.accessToken}` },
      });
    }
  }

  // ── Queries ─────────────────────────────────────────────────

  async getEvents(
    userId: string,
    dateFrom?: string,
    dateTo?: string,
    eventType?: string,
  ): Promise<CalendarEvent[]> {
    const qb = this.eventRepo.createQueryBuilder('e')
      .where('e.userId = :userId', { userId })
      .andWhere('e.status != :cancelled', { cancelled: 'cancelled' });

    if (dateFrom) qb.andWhere('e.startTime >= :dateFrom', { dateFrom });
    if (dateTo) qb.andWhere('e.startTime <= :dateTo', { dateTo });
    if (eventType) qb.andWhere('e.eventType = :eventType', { eventType });

    return qb.orderBy('e.startTime', 'ASC').getMany();
  }

  async checkConflicts(dto: CheckConflictsDto, agencyId: string): Promise<CalendarEvent[]> {
    const qb = this.eventRepo.createQueryBuilder('e')
      .where('e.agencyId = :agencyId', { agencyId })
      .andWhere('e.status != :cancelled', { cancelled: 'cancelled' })
      .andWhere('e.startTime < :endTime', { endTime: dto.endTime })
      .andWhere('e.endTime > :startTime', { startTime: dto.startTime });

    if (dto.excludeEventId) {
      qb.andWhere('e.id != :excludeId', { excludeId: dto.excludeEventId });
    }
    if (dto.agentId) {
      qb.andWhere('e.userId = :agentId', { agentId: dto.agentId });
    }

    return qb.getMany();
  }

  async getAgentSchedule(agentId: string, dateFrom: string, dateTo: string): Promise<CalendarEvent[]> {
    return this.eventRepo.find({
      where: {
        userId: agentId,
        startTime: Between(new Date(dateFrom), new Date(dateTo)),
        status: 'confirmed',
      },
      order: { startTime: 'ASC' },
    });
  }

  async getUpcomingEvents(userId: string, limit = 10): Promise<CalendarEvent[]> {
    return this.eventRepo.find({
      where: {
        userId,
        startTime: MoreThanOrEqual(new Date()),
        status: 'confirmed',
      },
      order: { startTime: 'ASC' },
      take: limit,
    });
  }

  // ── Cron Jobs ───────────────────────────────────────────────

  @Cron('*/15 * * * *')
  async handlePeriodicSync(): Promise<void> {
    this.logger.debug('Running periodic calendar sync');
    try {
      await this.syncCalendar();
    } catch (err) {
      this.logger.error(`Periodic sync failed: ${err.message}`);
    }
  }

  @Cron('0 3 * * *')
  async handleDailyCleanup(): Promise<void> {
    this.logger.debug('Running daily calendar cleanup');

    // Remove sync logs older than 30 days
    const cutoff = new Date(Date.now() - 30 * 86400000);
    await this.syncLogRepo.delete({ syncedAt: LessThan(cutoff) });

    // Refresh tokens for connections expiring within 1 hour
    const expiringConnections = await this.connRepo.find({
      where: {
        isActive: true,
        tokenExpiry: LessThanOrEqual(new Date(Date.now() + 3600000)),
        refreshToken: Not(IsNull()), // has refresh token
      },
    });

    for (const conn of expiringConnections) {
      try {
        await this.refreshToken(conn);
      } catch (err) {
        this.logger.error(`Token refresh failed for ${conn.id}: ${err.message}`);
      }
    }
  }

  private async refreshToken(conn: CalendarConnection): Promise<void> {
    if (conn.provider === 'google') {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.config.get('GOOGLE_CLIENT_ID', ''),
          client_secret: this.config.get('GOOGLE_CLIENT_SECRET', ''),
          refresh_token: conn.refreshToken,
          grant_type: 'refresh_token',
        }).toString(),
      });

      if (res.ok) {
        const data = await res.json() as any;
        await this.connRepo.update(conn.id, {
          accessToken: data.access_token,
          tokenExpiry: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
        });
      }
    } else if (conn.provider === 'outlook') {
      const res = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: this.config.get('OUTLOOK_CLIENT_ID', ''),
          client_secret: this.config.get('OUTLOOK_CLIENT_SECRET', ''),
          refresh_token: conn.refreshToken,
          grant_type: 'refresh_token',
        }).toString(),
      });

      if (res.ok) {
        const data = await res.json() as any;
        await this.connRepo.update(conn.id, {
          accessToken: data.access_token,
          tokenExpiry: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
        });
      }
    }
  }
}
