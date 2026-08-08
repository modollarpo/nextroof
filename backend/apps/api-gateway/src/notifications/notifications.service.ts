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
  private readonly acsEndpoint: string;
  private readonly acsConnectionString: string;
  private readonly nhConnectionString: string;
  private readonly nhHubName: string;

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
    private kafka: KafkaProducerService,
    private dataSource: DataSource,
  ) {
    this.acsConnectionString = config.get('ACS_CONNECTION_STRING', '');
    this.acsEndpoint = this.acsConnectionString.match(/endpoint=https:\/\/([^/]+)/)?.[1] ?? '';
    this.nhConnectionString = config.get('NOTIFICATION_HUB_CONNECTION_STRING', '');
    this.nhHubName = config.get('NOTIFICATION_HUB_NAME', 'nextroof-hub');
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

  // ── Email via Azure Communication Services ─────────────────
  private async sendEmail(payload: NotificationPayload, email: string): Promise<void> {
    if (!this.acsConnectionString) {
      this.logger.warn('ACS connection string not configured — email skipped');
      return;
    }

    try {
      const senderEmail = this.config.get('ACS_SENDER_EMAIL', 'notify@nextroof.co.uk');
      const senderName = this.config.get('ACS_SENDER_NAME', 'NextRoof');

      const url = `https://${this.acsEndpoint}/emails:send?api-version=2023-03-31`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAcsAccessToken()}`,
        },
        body: JSON.stringify({
          senderAddress: senderEmail,
          recipients: {
            to: [{ email, displayName: email.split('@')[0] }],
          },
          content: {
            subject: payload.title,
            plainText: payload.body,
            html: this.buildEmailHtml(payload),
          },
          headers: {
            'X-Custom-Header': `nextroof-${payload.type}`,
          },
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`ACS email send failed: ${response.status} ${err}`);
      }
    } catch (err) {
      this.logger.error(`Email send failed for ${email}:`, err);
    }
  }

  // ── SMS via Azure Communication Services ───────────────────
  private async sendSms(payload: NotificationPayload, phone: string): Promise<void> {
    if (!this.acsConnectionString) {
      this.logger.warn('ACS connection string not configured — SMS skipped');
      return;
    }

    try {
      const url = `https://${this.acsEndpoint}/sms:send?api-version=2023-03-31`;
      const from = this.config.get('ACS_SMS_FROM', '+447700000000');

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAcsAccessToken()}`,
        },
        body: JSON.stringify({
          from,
          to: [phone],
          message: `${payload.title}\n${payload.body}`,
        }),
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`ACS SMS send failed: ${response.status} ${err}`);
      }
    } catch (err) {
      this.logger.error(`SMS send failed for ${phone}:`, err);
    }
  }

  // ── Push via Azure Notification Hubs ───────────────────────
  private async sendPush(payload: NotificationPayload, tokens: string[]): Promise<void> {
    if (!this.nhConnectionString || !tokens.length) return;

    try {
      const nhEndpoint = this.nhConnectionString.match(/Endpoint=sb:\/\/([^/]+)/)?.[1] ?? '';
      const nhNamespace = this.nhConnectionString.match(/Endpoint=sb:\/\/([^/]+\.servicebus)/)?.[1] ?? '';

      // Send via FCM platform (Android + Web) and APNs (iOS)
      // Notification Hubs handles platform routing automatically
      const url = `https://${nhNamespace}.servicebus.windows.net/${this.nhHubName}/messages/?api-version=2015-01`;

      const body = JSON.stringify({
        data: {
          title: payload.title,
          body: payload.body,
          type: payload.type,
          ...payload.data,
        },
        notification: {
          title: payload.title,
          body: payload.body,
        },
        tags: tokens, // Direct tag expression for device tokens
      });

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': await this.getNhAccessToken(),
          'ServiceBusNotification-Format': 'gcm', // FCM format
        },
        body,
      });

      if (!response.ok) {
        const err = await response.text();
        this.logger.error(`Notification Hub push failed: ${response.status} ${err}`);
      }
    } catch (err) {
      this.logger.error('Push notification failed:', err);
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
      const url = 'https://waba-api.360dialog.io/v1/messages';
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
      read: false,
      createdAt: new Date().toISOString(),
    };
    await this.redis.lpush(key, JSON.stringify(notification));
    await this.redis.ltrim(key, 0, 99);
    await this.redis.expire(key, 30 * 86400);
    await this.redis.publish(`ws:user:${userId}`, JSON.stringify({ type: 'notification', payload: notification }));
  }

  async getInAppNotifications(userId: string, limit = 20): Promise<any[]> {
    const items = await this.redis.lrange(`notif:inapp:${userId}`, 0, limit - 1);
    return items.map(item => JSON.parse(item));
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
  private async getAcsAccessToken(): Promise<string> {
    // Cache token for 50 minutes (expires in 60)
    const cached = await this.redis.get('acs:access_token');
    if (cached) return cached;

    const connParts = Object.fromEntries(
      this.acsConnectionString.split(';').map(p => p.split('=').map(s => s.trim()))
    );

    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: connParts.accesskey ?? '',
        client_secret: connParts.accesskey ?? '',
        scope: 'https://communication.azure.com/.default',
      }),
    });

    const data = await response.json() as any;
    const token = data.access_token ?? '';
    if (token) await this.redis.setex('acs:access_token', 3000, token);
    return token;
  }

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
