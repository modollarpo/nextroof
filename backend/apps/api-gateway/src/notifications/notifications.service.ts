// ============================================================
// NextRoof — Notifications Service
// Azure Communication Services (email, SMS)
// Azure Notification Hubs (push)
// Redis (in-app, preferences, WebSocket pub/sub)
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { EmailClient } from '@azure/communication-email';
import { SmsClient } from '@azure/communication-sms';
import * as webpush from 'web-push';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { OnEvent } from '@nestjs/event-emitter';

export interface NotificationPayload {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  channels?: Array<'email' | 'sms' | 'push' | 'inapp' | 'whatsapp'>;
  agencyId?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  scheduledAt?: Date;
  templateId?: string;
  templateData?: Record<string, any>;
}

export interface UserPreferences {
  emailEnabled: boolean;
  smsEnabled: boolean;
  pushEnabled: boolean;
  whatsappEnabled: boolean;
  inAppEnabled: boolean;
  quietHoursStart?: number;
  quietHoursEnd?: number;
  timezone?: string;
  language?: string;
  unsubscribedTopics?: string[];
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly acsConnectionString: string;
  private readonly nhConnectionString: string;
  private readonly nhHubName: string;
  private readonly nhHubNsHost: string;
  private readonly nhKeyName: string;
  private readonly nhKey: string;

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private dataSource: DataSource,
  ) {
    this.acsConnectionString = config.get('ACS_CONNECTION_STRING', '');
    this.nhConnectionString = config.get('NOTIFICATION_HUB_CONNECTION_STRING', '');
    this.nhHubName = config.get('NOTIFICATION_HUB_NAME', 'nextroof-hub');
    this.nhHubNsHost = this.nhConnectionString.match(/Endpoint=sb:\/\/([^/]+)/)?.[1] ?? '';
    this.nhKeyName = this.nhConnectionString.match(/SharedAccessKeyName=([^;]+)/)?.[1] ?? 'RootManageSharedAccessKey';
    this.nhKey = this.nhConnectionString.match(/SharedAccessKey=([^;]+)/)?.[1] ?? '';
  }

  getVapidPublicKey(): string {
    return this.normalizeVapidPublicKey(this.config.get('VAPID_PUBLIC_KEY', ''));
  }

  private normalizeVapidPrivateKey(raw: string): string {
    if (!raw) return '';
    try {
      const pad = '='.repeat((4 - (raw.length % 4)) % 4);
      const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
      if (decoded.length === 32) return decoded.toString('base64url');
      const marker = Buffer.from([0x04, 0x20]);
      const idx = decoded.indexOf(marker);
      if (idx !== -1 && decoded.length >= idx + 34) return decoded.subarray(idx + 2, idx + 34).toString('base64url');
      if (decoded.length > 32) return decoded.subarray(decoded.length - 32).toString('base64url');
    } catch { /* keep original value */ }
    return raw;
  }

  private normalizeVapidPublicKey(raw: string): string {
    if (!raw) return '';
    try {
      const pad = '='.repeat((4 - (raw.length % 4)) % 4);
      const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
      if (decoded[0] === 0x04) return raw;
      if (decoded[0] === 0x30 && decoded.length >= 65) {
        const point = decoded.subarray(decoded.length - 65);
        if (point[0] === 0x04) return Buffer.from(point).toString('base64url');
      }
    } catch { /* keep original value */ }
    return raw;
  }

  // ── Web Push subscription registry (persisted on auth.users.fcmTokens) ──
  async registerPushDevice(uid: string, sub: { endpoint: string; p256dh: string; auth: string; platform: string }): Promise<boolean> {
    if (!this.nhHubNsHost) {
      this.logger.warn('Notification Hub connection string not configured');
      return false;
    }

    const installId = this.installationId(uid, sub.endpoint);
    try {
      // Upsert a Notification Hubs installation — honest push until PNS credentials are attached
      await this.upsertNhInstallation(installId, sub);
    } catch (err) {
      this.logger.warn(`NH installation upsert failed (non-fatal): ${err instanceof Error ? err.message : err}`);
    }

    const stored = await this.getUserInfo(uid);
    const tokens = stored?.fcmTokens ?? [];
    const subJson = JSON.stringify({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, platform: sub.platform });
    if (!tokens.includes(subJson)) {
      tokens.push(subJson);
      await this.updateUserTokens(uid, tokens);
    }

    await this.redis.setex(`push:sub:${uid}:${this.hashEndpoint(sub.endpoint)}`, 604800, subJson);
    await this.redis.del(`user:info:${uid}`);
    return true;
  }

  async unregisterPushDevice(uid: string, endpoint?: string): Promise<void> {
    if (!endpoint) return;
    const info = await this.getUserInfo(uid);
    const stored = info?.fcmTokens ?? [];
    const tokens = stored.filter(t => {
      try { const o = JSON.parse(t); return o.endpoint !== endpoint; }
      catch { return t !== endpoint; }
    });
    await this.updateUserTokens(uid, tokens);
    await this.redis.del(`user:info:${uid}`);
    await this.redis.del(`push:sub:${uid}:${this.hashEndpoint(endpoint)}`);
    try {
      await this.deleteNhInstallation(this.installationId(uid, endpoint));
    } catch (err) {
      this.logger.warn(`NH installation delete failed (non-fatal): ${err instanceof Error ? err.message : err}`);
    }
  }

  private installationId(uid: string, endpoint: string): string {
    return `nextroof:${uid}:${this.hashEndpoint(endpoint).slice(0, 16)}`;
  }

  private hashEndpoint(endpoint: string): string {
    let h = 0;
    for (let i = 0; i < endpoint.length; i++) h = ((h << 5) - h + endpoint.charCodeAt(i)) | 0;
    return (h >>> 0).toString(16);
  }

  private async updateUserTokens(uid: string, tokens: string[]): Promise<void> {
    await this.dataSource.query(
      `UPDATE auth.users SET "fcmTokens" = $1::text[] WHERE id = $2`,
      [tokens, uid],
    );
  }

  // ── Notification Hubs REST helpers ─────────────────────────
  private async upsertNhInstallation(installId: string, sub: { endpoint: string; p256dh: string; auth: string; platform: string }): Promise<void> {
    const body = {
      installationId: installId,
      platform: sub.platform === 'browser' ? 'browser' : 'gcm',
      pushChannel: sub.platform === 'browser'
        ? { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }
        : sub.endpoint,
      tags: ['nextroof'],
    } as any;
    const resp = await fetch(`https://${this.nhHubNsHost}/${this.nhHubName}/installations/${encodeURIComponent(installId)}?api-version=2015-01`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: await this.getNhAccessToken() },
      body: JSON.stringify(body),
    });
    if (!resp.ok && resp.status !== 201) {
      this.logger.warn(`NH installation PUT ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
    }
  }

  private async deleteNhInstallation(installId: string): Promise<void> {
    const resp = await fetch(`https://${this.nhHubNsHost}/${this.nhHubName}/installations/${encodeURIComponent(installId)}?api-version=2015-01`, {
      method: 'DELETE',
      headers: { Authorization: await this.getNhAccessToken() },
    });
    if (!resp.ok && resp.status !== 200 && resp.status !== 404) {
      this.logger.warn(`NH installation DELETE ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
    }
  }

  async send(payload: NotificationPayload): Promise<void> {
    const { userId, channels = ['inapp', 'push'], priority = 'normal' } = payload;

    const prefs = await this.getUserPreferences(userId);
    const isQuietHours = prefs ? this.isQuietHours(prefs) : false;

    const effectiveChannels = channels.filter(ch => {
      if (!prefs) return true;
      if (ch === 'email' && !prefs.emailEnabled) return false;
      if (ch === 'sms' && !prefs.smsEnabled) return false;
      if (ch === 'push' && !prefs.pushEnabled) return false;
      if (ch === 'whatsapp' && !prefs.whatsappEnabled) return false;
      if (ch === 'inapp' && !prefs.inAppEnabled) return false;
      if (isQuietHours && priority !== 'urgent' && ch !== 'inapp') return false;
      return true;
    });

    const userInfo = await this.getUserInfo(userId);
    const tasks: Promise<void>[] = [];

    for (const channel of effectiveChannels) {
      switch (channel) {
        case 'email':
          if (userInfo?.email) tasks.push(this.sendEmail(payload, userInfo.email));
          break;
        case 'sms':
          if (userInfo?.phone) tasks.push(this.sendSms(payload, userInfo.phone));
          break;
        case 'push':
          if (userInfo?.fcmTokens?.length) tasks.push(this.sendPush(payload, userInfo.fcmTokens));
          break;
        case 'whatsapp':
          if (userInfo?.phone) tasks.push(this.sendWhatsApp(payload, userInfo.phone));
          break;
        case 'inapp':
          tasks.push(this.storeInApp(payload, userId));
          break;
      }
    }

    await Promise.allSettled(tasks);

    await this.kafka.emit('notifications.sent', {
      userId, type: payload.type, channels: effectiveChannels,
    });
  }

  async sendBulk(userIds: string[], payload: Omit<NotificationPayload, 'userId'>): Promise<void> {
    const chunkSize = 500;
    for (let i = 0; i < userIds.length; i += chunkSize) {
      const chunk = userIds.slice(i, i + chunkSize);
      await Promise.allSettled(chunk.map(userId => this.send({ ...payload, userId })));
    }
  }

  // ── Email via Azure Communication Services (official SDK, HMAC-signed) ─
  private async sendEmail(payload: NotificationPayload, email: string): Promise<void> {
    if (!this.acsConnectionString) {
      this.logger.warn('ACS connection string not configured — email skipped');
      return;
    }

    try {
      const senderEmail = this.config.get('ACS_SENDER_EMAIL', 'notify@nextroof.co.uk');

      const poller = await new EmailClient(this.acsConnectionString).beginSend({
        senderAddress: senderEmail,
        content: {
          subject: payload.title,
          plainText: payload.body,
          html: this.buildEmailHtml(payload),
        },
        recipients: {
          to: [{ address: email, displayName: email.split('@')[0] }],
        },
        headers: {
          'X-Custom-Header': `nextroof-${payload.type}`,
        },
      });
      const result = await poller.pollUntilDone();
      if (result.status !== 'Succeeded') {
        this.logger.error(`ACS email send failed: ${result.status} ${result.error?.message ?? ''}`);
      }
    } catch (err) {
      this.logger.error(`Email send failed for ${email}:`, err);
    }
  }

  // ── SMS via Azure Communication Services (official SDK, HMAC-signed) ───
  private async sendSms(payload: NotificationPayload, phone: string): Promise<void> {
    if (!this.acsConnectionString) {
      this.logger.warn('ACS connection string not configured — SMS skipped');
      return;
    }

    try {
      const from = this.config.get('ACS_SMS_FROM', '+447700000000');
      const results = await new SmsClient(this.acsConnectionString).send(
        { from, to: [phone], message: `${payload.title}\n${payload.body}` },
        { enableDeliveryReport: true, tag: `nextroof-${payload.type}` },
      );
      if (!results[0]?.successful) {
        this.logger.error(`ACS SMS send failed: ${results[0]?.errorMessage ?? 'unknown'}`);
      }
    } catch (err) {
      this.logger.error(`SMS send failed for ${phone}:`, err);
    }
  }

  // ── Push via Azure Notification Hubs ───────────────────────
  private async sendPush(payload: NotificationPayload, tokens: string[]): Promise<void> {
    if (!this.nhHubNsHost || !tokens.length) return;

    const browserSubs = this.loadBrowserSubscriptions(tokens);
    const firebaseTokens = tokens.filter(t => !t.startsWith('{') && !t.startsWith('https://'));

    const tasks: Promise<void>[] = [];
    for (const sub of browserSubs) {
      tasks.push(this.sendBrowserPush(payload, sub));
    }
    if (firebaseTokens.length) {
      tasks.push(this.sendFirebasePush(payload, firebaseTokens));
    }
    await Promise.allSettled(tasks);
  }

  private loadBrowserSubscriptions(tokens: string[]): Array<{ endpoint: string; p256dh: string; auth: string }> {
    const subs: Array<{ endpoint: string; p256dh: string; auth: string }> = [];
    for (const t of tokens) {
      if (!t.startsWith('{')) continue;
      try {
        const o = JSON.parse(t);
        if (o?.endpoint) subs.push({ endpoint: o.endpoint, p256dh: o.p256dh ?? '', auth: o.auth ?? '' });
      } catch { /* ignore malformed */ }
    }
    return subs;
  }

  // Browser (Web Push) — direct send via the Web Push protocol with our own VAPID keys.
  // Azure Notification Hubs silently drops browser sends (no credential-less VAPID signing),
  // so we deliver straight to the browser push service using the stored subscription keys.
  private async sendBrowserPush(payload: NotificationPayload, sub: { endpoint: string; p256dh: string; auth: string }): Promise<void> {
    try {
      const vapidPrivateKey = this.normalizeVapidPrivateKey(this.config.get('VAPID_PRIVATE_KEY', ''));
      const vapidPublicKey = this.normalizeVapidPublicKey(this.config.get('VAPID_PUBLIC_KEY', ''));
      if (!vapidPrivateKey) {
        this.logger.warn('Web push skipped: VAPID_PRIVATE_KEY not configured');
        return;
      }
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({ title: payload.title, body: payload.body, data: payload.data ?? {} }),
        {
          vapidDetails: {
            subject: 'mailto:notify@nextroof.co.uk',
            publicKey: vapidPublicKey,
            privateKey: vapidPrivateKey,
          },
          TTL: 60 * 60,
        },
      );
    } catch (err) {
      const anyErr = err as { statusCode?: number; body?: string; message?: string };
      const detail = anyErr?.statusCode
        ? `#${anyErr.statusCode} ${(anyErr.body ?? anyErr.message ?? '').slice(0, 120)}`
        : (anyErr?.message ?? String(err));
      if (anyErr?.statusCode === 404 || anyErr?.statusCode === 410) {
        this.logger.warn(`Web push stale subscription (${detail}) — token can be cleaned up`);
      } else {
        this.logger.error(`Web push failed: ${detail}`);
      }
    }
  }

  // Android (FCM) — sends via NH gcm format (fails gracefully until FCM creds attached)
  private async sendFirebasePush(payload: NotificationPayload, tokens: string[]): Promise<void> {
    try {
      const resp = await fetch(`https://${this.nhHubNsHost}/${this.nhHubName}/messages/?api-version=2015-01`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: await this.getNhAccessToken(),
          'ServiceBusNotification-Format': 'gcm',
        },
        body: JSON.stringify({
          data: { title: payload.title, body: payload.body, type: payload.type, ...payload.data },
          registration_ids: tokens,
        }),
      });
      if (!resp.ok) {
        const err = await resp.text();
        this.logger.error(`NH gcm push #${resp.status}: ${err.slice(0, 220)}`);
      }
    } catch (err) {
      this.logger.error(`gcm push failed: ${err instanceof Error ? err.message : err}`);
    }
  }

  // ── WhatsApp via 360dialog (kept — cheapest provider) ──────
  private async sendWhatsApp(payload: NotificationPayload, phone: string): Promise<void> {
    const apiKey = this.config.get('DIALOG360_API_KEY');
    if (!apiKey) {
      this.logger.warn('360dialog API key not configured — WhatsApp skipped');
      return;
    }

    try {
      const url = 'https://waba.360dialog.io/v1/messages';
      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'D360-API-KEY': apiKey,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.replace('+', ''),
          type: 'text',
          text: { body: `*${payload.title}*\n${payload.body}` },
        }),
      });
    } catch (err) {
      this.logger.error(`WhatsApp send failed for ${phone}:`, err);
    }
  }

  // ── In-App (Redis) ─────────────────────────────────────────
  private async storeInApp(payload: NotificationPayload, userId: string): Promise<void> {
    const key = `notif:inapp:${userId}`;
    const notification = {
      id: Date.now().toString(),
      type: payload.type,
      title: payload.title,
      body: payload.body,
      data: payload.data,
      priority: payload.priority ?? 'normal',
      urgent: payload.priority === 'urgent' || payload.priority === 'high',
      actionLabel: payload.data?.ctaLabel ?? null,
      actionHref: payload.data?.ctaUrl ?? null,
      read: false,
      createdAt: new Date().toISOString(),
      time: new Date().toISOString(),
    };
    await this.redis.lpush(key, JSON.stringify(notification));
    await this.redis.ltrim(key, 0, 99);
    await this.redis.expire(key, 30 * 86400);
    await this.redis.publish(`ws:user:${userId}`, JSON.stringify({ type: 'notification', payload: notification }));
  }

  async getInAppNotifications(userId: string, limit = 20): Promise<any[]> {
    const items = await this.redis.lrange(`notif:inapp:${userId}`, 0, limit - 1);
    return items.map(item => {
      const n = JSON.parse(item);
      // Back-fill legacy items that were stored without these fields
      return {
        ...n,
        time: n.time ?? n.createdAt,
        urgent: n.urgent ?? (n.priority === 'urgent' || n.priority === 'high'),
        actionLabel: n.actionLabel ?? n.data?.ctaLabel ?? null,
        actionHref: n.actionHref ?? n.data?.ctaUrl ?? null,
      };
    });
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const key = `notif:inapp:${userId}`;
    const items = await this.redis.lrange(key, 0, -1);
    for (let i = 0; i < items.length; i++) {
      const n = JSON.parse(items[i]);
      if (n.id === notificationId) {
        n.read = true;
        await this.redis.lset(key, i, JSON.stringify(n));
        break;
      }
    }
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const key = `notif:inapp:${userId}`;
    const items = await this.redis.lrange(key, 0, -1);
    let updated = 0;
    for (let i = 0; i < items.length; i++) {
      const n = JSON.parse(items[i]);
      if (!n.read) {
        n.read = true;
        await this.redis.lset(key, i, JSON.stringify(n));
        updated++;
      }
    }
    return { updated };
  }

  // ── Token helpers ──────────────────────────────────────────
  private async getNhAccessToken(): Promise<string> {
    const cached = await this.redis.get('nh:access_token');
    if (cached) return cached;

    // For Notification Hubs, we use the connection string's shared access signature
    // In production, generate SAS token from connection string
    const sasToken = await this.generateNhSasToken();
    return sasToken;
  }

  private async generateNhSasToken(): Promise<string> {
    // Extract from connection string
    const keyName = this.nhConnectionString.match(/SharedAccessKeyName=([^;]+)/)?.[1] ?? 'DefaultListenSharedAccessSignature';
    const key = this.nhConnectionString.match(/SharedAccessKey=([^;]+)/)?.[1] ?? '';
    const host = this.nhConnectionString.match(/Endpoint=sb:\/\/([^/]+)/)?.[1] ?? '';

    const expiry = Math.floor(Date.now() / 1000) + 3600; // 1 hour
    const stringToSign = encodeURIComponent(`https://${host}/${this.nhHubName}`) + '\n' + expiry;

    // Use crypto to sign
    const crypto = await import('crypto');
    const hmac = crypto.createHmac('sha256', key).update(stringToSign).digest('base64');
    const token = `SharedAccessSignature sr=${encodeURIComponent(`https://${host}/${this.nhHubName}`)}&sig=${encodeURIComponent(hmac)}&se=${expiry}&skn=${keyName}`;

    return token;
  }

  // ── Event Listeners ───────────────────────────────────────
  @OnEvent('tenancy.rent.due_soon')
  async onRentDueSoon({ userId, tenancyId, amount, currency, dueDate }: any) {
    await this.send({
      userId, type: 'rent_reminder',
      title: 'Rent Due Soon',
      body: `Your rent of ${currency} ${amount} is due on ${new Date(dueDate).toLocaleDateString('en-GB')}`,
      data: { tenancyId, amount, dueDate },
      channels: ['push', 'email', 'sms', 'inapp'],
      priority: 'high',
    });
  }

  @OnEvent('contracts.contract.executed')
  async onContractExecuted({ contractId, parties }: any) {
    for (const party of parties) {
      await this.send({
        userId: party.userId, type: 'contract_executed',
        title: 'Agreement Fully Executed',
        body: 'All parties have signed. Your agreement is now legally binding.',
        data: { contractId },
        channels: ['email', 'push', 'inapp'],
        priority: 'high',
      });
    }
  }

  @OnEvent('kiki.fraud.alert')
  async onFraudAlert({ entityId, entityType, fraudScore }: any) {
    const adminIds = await this.getAdminIds();
    for (const adminId of adminIds) {
      await this.send({
        userId: adminId, type: 'fraud_alert',
        title: 'Fraud Alert',
        body: `High fraud risk (${Math.round(fraudScore * 100)}%) detected on ${entityType} ${entityId}`,
        data: { entityId, entityType, fraudScore },
        channels: ['push', 'email', 'inapp'],
        priority: 'urgent',
      });
    }
  }

  @OnEvent('payments.wallet.frozen')
  async onWalletFrozen({ walletId, userId }: any) {
    await this.send({
      userId, type: 'wallet_frozen',
      title: 'Wallet Temporarily Frozen',
      body: 'Your wallet has been frozen pending security review. Contact support.',
      channels: ['email', 'sms', 'push', 'inapp'],
      priority: 'urgent',
    });
  }

  @OnEvent('notifications.job.offered')
  async onJobOffered({ contractorId, jobId, title, category, urgency }: any) {
    const userId = await this.getContractorUserId(contractorId);
    if (!userId) return;
    await this.send({
      userId, type: 'contractor_job_offered',
      title: 'New Job Offer',
      body: `You have been offered a ${category ?? 'property'} job: ${title ?? 'Maintenance job'} (${urgency ?? 'routine'}).`,
      data: { jobId, contractorId, category, urgency, ctaUrl: '/contractor/jobs', ctaLabel: 'View Job' },
      channels: ['push', 'email', 'inapp'],
      priority: 'high',
    });
  }

  @OnEvent('notifications.job.completed')
  async onJobCompleted({ agencyId, jobId, contractorId }: any) {
    const agencyUsers = await this.getAgencyUserIds(agencyId);
    for (const userId of agencyUsers) {
      await this.send({
        userId, type: 'contractor_job_completed',
        title: 'Job Completed — Verify & Pay',
        body: 'A contractor has completed a job and submitted an invoice for your approval.',
        data: { jobId, contractorId, ctaUrl: '/jobs', ctaLabel: 'Review Job' },
        channels: ['push', 'email', 'inapp'],
        priority: 'high',
      });
    }
  }

  @OnEvent('notifications.contractor.match_found')
  async onContractorMatchFound({ userId, contractorId, propertyId, propertyPostcode, category, distanceKm }: any) {
    if (!userId) return;
    await this.send({
      userId, type: 'contractor_match_found',
      title: 'New Maintenance Job Near You',
      body: `A ${category || 'property'} job needs attention ${propertyPostcode ? `near ${propertyPostcode}` : 'in your area'}${distanceKm != null ? ` (${distanceKm} km away)` : ''}. You are a top match.`,
      data: { contractorId, propertyId, distanceKm, ctaUrl: '/contractor/jobs', ctaLabel: 'View Job' },
      channels: ['push', 'email', 'inapp'],
      priority: 'high',
    });
  }

  // ── Contractors helpers ────────────────────────────────
  private async getContractorUserId(contractorId: string): Promise<string | null> {
    const rows = await this.dataSource.query(
      `SELECT "userId" FROM contractors.contractors WHERE id = $1`,
      [contractorId],
    );
    return rows[0]?.userId ?? null;
  }

  private async getAgencyUserIds(agencyId: string): Promise<string[]> {
    const rows = await this.dataSource.query(
      `SELECT id FROM auth.users WHERE "agencyId" = $1 AND status = 'active' LIMIT 5`,
      [agencyId],
    );
    return rows.map(r => r.id);
  }

  // ── Helpers ───────────────────────────────────────────────
  private buildEmailHtml(payload: NotificationPayload): string {
    const siteUrl = this.config.get('FRONTEND_URL', 'https://nextroof.co.uk').replace(/\/+$/, '');
    return `<!DOCTYPE html>
<html><body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px">
<div style="background:#050D1F;padding:20px;border-radius:8px 8px 0 0">
  <img src="${siteUrl}/logo-white.png" alt="nextroof" height="32">
</div>
<div style="background:white;padding:24px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px">
  <h2 style="color:#111827;margin:0 0 12px">${payload.title}</h2>
  <p style="color:#6B7280;line-height:1.6">${payload.body}</p>
  ${payload.data?.ctaUrl ? `<a href="${payload.data.ctaUrl}" style="display:inline-block;background:#2563EB;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">${payload.data.ctaLabel || 'View Details'}</a>` : ''}
</div>
<p style="color:#9CA3AF;font-size:12px;text-align:center;margin-top:16px">
  NextRoof Ltd · <a href="${siteUrl}/unsubscribe" style="color:#9CA3AF">Unsubscribe</a>
</p>
</body></html>`;
  }

  private isQuietHours(prefs: UserPreferences): boolean {
    if (!prefs.quietHoursStart || !prefs.quietHoursEnd) return false;
    const hour = new Date().getHours();
    return hour >= prefs.quietHoursStart || hour < prefs.quietHoursEnd;
  }

  private async getUserPreferences(userId: string): Promise<UserPreferences | null> {
    const cached = await this.redis.get(`notif:prefs:${userId}`);
    if (cached) return JSON.parse(cached);
    return null;
  }

  private async getUserInfo(userId: string): Promise<{ email: string; phone: string; fullName: string; fcmTokens: string[] } | null> {
    const cached = await this.redis.get(`user:info:${userId}`);
    if (cached) return JSON.parse(cached);

    const rows = await this.dataSource.query(
      `SELECT u.email, u.phone,
              CONCAT_WS(' ', u."firstName", u."lastName") AS full_name,
              COALESCE(u."fcmTokens", '{}') AS fcm_tokens
       FROM auth.users u
       WHERE u.id = $1
       GROUP BY u.id, u.email, u.phone, u."firstName", u."lastName", u."fcmTokens"`,
      [userId],
    );

    if (!rows.length) return null;
    const info = {
      email: rows[0].email, phone: rows[0].phone,
      fullName: rows[0].full_name, fcmTokens: rows[0].fcm_tokens ?? [],
    };
    await this.redis.setex(`user:info:${userId}`, 300, JSON.stringify(info));
    return info;
  }

  private async getAdminIds(): Promise<string[]> {
    return this.redis.smembers('users:admins');
  }
}
