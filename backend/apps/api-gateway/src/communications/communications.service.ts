// ============================================================
// NextRoof — Communications Service
// Azure Communication Services (email, SMS)
// 360dialog WhatsApp Business API (cheapest per-conversation)
// ============================================================
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';

export type Channel = 'whatsapp' | 'sms' | 'email' | 'push';
export type TemplateKey =
  | 'viewing_confirmation' | 'offer_received' | 'offer_accepted' | 'offer_rejected'
  | 'rent_due_reminder' | 'rent_overdue' | 'maintenance_update' | 'contract_ready'
  | 'application_update' | 'welcome_agent' | 'welcome_tenant' | 'property_match';

export interface SendOptions {
  userId?: string;
  to: string;
  channel: Channel;
  template: TemplateKey;
  variables: Record<string, string>;
  agencyId?: string;
}

const TEMPLATES: Record<TemplateKey, { body: string; whatsappTemplateId?: string }> = {
  viewing_confirmation: { body: 'Hi {{name}}, your viewing at {{address}} is confirmed for {{datetime}}. — {{agency}}', whatsappTemplateId: 'viewing_confirmation_v1' },
  offer_received:       { body: 'New offer on {{address}}: {{currency}}{{amount}} from {{buyerName}}. Review: {{link}}', whatsappTemplateId: 'offer_received_v1' },
  offer_accepted:       { body: 'Congratulations {{name}}! Your offer of {{currency}}{{amount}} on {{address}} has been accepted. Next: {{link}}', whatsappTemplateId: 'offer_accepted_v1' },
  offer_rejected:       { body: 'Hi {{name}}, your offer on {{address}} was not accepted. Your agent will be in touch.', whatsappTemplateId: 'offer_rejected_v1' },
  rent_due_reminder:    { body: 'Reminder: Your rent of {{currency}}{{amount}} is due on {{dueDate}}. Pay: {{link}}', whatsappTemplateId: 'rent_due_v2' },
  rent_overdue:         { body: 'Your rent of {{currency}}{{amount}} due {{dueDate}} is unpaid. Please pay immediately or contact your agent.', whatsappTemplateId: 'rent_overdue_v2' },
  maintenance_update:   { body: 'Maintenance update for {{address}}: {{status}}. {{details}} — {{agency}}', whatsappTemplateId: 'maintenance_update_v1' },
  contract_ready:       { body: 'Your tenancy agreement is ready to sign: {{link}} — Expires {{expiry}}', whatsappTemplateId: 'contract_ready_v1' },
  application_update:   { body: 'Hi {{name}}, your application for {{address}} status: {{status}}. {{message}}', whatsappTemplateId: 'application_update_v1' },
  welcome_agent:        { body: 'Welcome to NextRoof, {{name}}! Your agent account is ready. Sign in: {{link}}', whatsappTemplateId: 'welcome_agent_v1' },
  welcome_tenant:       { body: 'Welcome to {{address}}, {{name}}! Your tenancy starts {{startDate}}. App: {{link}}', whatsappTemplateId: 'welcome_tenant_v1' },
  property_match:       { body: 'New match: {{address}} — {{currency}}{{price}}{{rentSuffix}}. {{beds}} bed {{type}}. View: {{link}}', whatsappTemplateId: 'property_match_v1' },
};

@Injectable()
export class CommunicationsService {
  private readonly logger = new Logger(CommunicationsService.name);
  private readonly acsEndpoint: string;
  private readonly acsConnectionString: string;
  private readonly dialog360Key: string;

  constructor(@InjectRedis() private redis: Redis, private config: ConfigService) {
    this.acsConnectionString = config.get('ACS_CONNECTION_STRING', '');
    this.acsEndpoint = this.acsConnectionString.match(/endpoint=https:\/\/([^/]+)/)?.[1] ?? '';
    this.dialog360Key = config.get('DIALOG360_API_KEY') ?? '';
  }

  async send(opts: SendOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const message = this.renderTemplate(opts.template, opts.variables);
    let result: { success: boolean; messageId?: string; error?: string };
    try {
      switch (opts.channel) {
        case 'whatsapp':
          result = this.dialog360Key
            ? await this.sendWhatsApp360(opts.to, opts.template, opts.variables)
            : { success: false, error: 'WhatsApp not configured' };
          break;
        case 'sms':   result = await this.sendSms(opts.to, message); break;
        case 'email': result = await this.sendEmail(opts.to, opts.template, message); break;
        default:      result = { success: false, error: `Unsupported channel: ${opts.channel}` };
      }
    } catch (err: any) {
      result = { success: false, error: err.message };
    }
    const key = `comms:sent:${opts.userId ?? 'anon'}:${opts.template}:${new Date().toISOString().slice(0,10)}`;
    await this.redis.incr(key);
    await this.redis.expire(key, 86400 * 7);
    return result;
  }

  // ── WhatsApp via 360dialog (cheapest provider) ──────────────
  private async sendWhatsApp360(to: string, template: TemplateKey, variables: Record<string,string>) {
    const components = Object.values(variables).map(v => ({ type: 'text', text: v }));
    const res = await fetch('https://waba-api.360dialog.io/v1/messages', {
      method: 'POST',
      headers: { 'D360-API-KEY': this.dialog360Key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: to.replace(/^\+/, ''),
        type: 'template',
        template: {
          namespace: 'nextroof_notifications',
          name: TEMPLATES[template].whatsappTemplateId ?? template,
          language: { policy: 'deterministic', code: 'en' },
          components: [{ type: 'body', parameters: components }],
        },
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      this.logger.error(`WhatsApp 360dialog error: ${res.status} ${err}`);
      return { success: false, error: err };
    }
    const data = await res.json() as any;
    return { success: true, messageId: data.messages?.[0]?.id };
  }

  // ── SMS via Azure Communication Services ───────────────────
  private async sendSms(to: string, body: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.acsConnectionString) return { success: false, error: 'ACS not configured' };

    try {
      const url = `https://${this.acsEndpoint}/sms:send?api-version=2023-03-31`;
      const from = this.config.get('ACS_SMS_FROM', '+447700000000');
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAcsAccessToken()}`,
        },
        body: JSON.stringify({ from, to: [to], message: body }),
      });
      if (!res.ok) {
        const err = await res.text();
        this.logger.error(`ACS SMS error: ${res.status} ${err}`);
        return { success: false, error: err };
      }
      const data = await res.json() as any;
      return { success: true, messageId: data.messages?.[0]?.id };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ── Email via Azure Communication Services ─────────────────
  private async sendEmail(to: string, template: TemplateKey, body: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.acsConnectionString) return { success: false, error: 'ACS not configured' };

    const subjects: Record<string, string> = {
      viewing_confirmation: 'Your Viewing is Confirmed', offer_received: 'New Offer Received',
      offer_accepted: 'Offer Accepted!', rent_due_reminder: 'Rent Payment Reminder',
      rent_overdue: 'Overdue Rent Payment', contract_ready: 'Tenancy Agreement Ready to Sign',
      welcome_tenant: 'Welcome to Your New Home', property_match: 'New Property Match',
    };

    try {
      const url = `https://${this.acsEndpoint}/emails:send?api-version=2023-03-31`;
      const senderEmail = this.config.get('ACS_SENDER_EMAIL', 'notify@nextroof.co.uk');
      const senderName = this.config.get('ACS_SENDER_NAME', 'NextRoof');

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAcsAccessToken()}`,
        },
        body: JSON.stringify({
          senderAddress: senderEmail,
          senderDisplayName: senderName,
          recipients: { to: [{ email: to, displayName: to.split('@')[0] }] },
          content: {
            subject: subjects[template] ?? 'NextRoof Notification',
            plainText: body,
            html: `<html><body style="font-family:Arial,sans-serif;padding:20px"><p>${body}</p></body></html>`,
          },
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        this.logger.error(`ACS email error: ${res.status} ${err}`);
        return { success: false, error: err };
      }
      const data = await res.json() as any;
      return { success: true, messageId: data.id };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ── Token helper ──────────────────────────────────────────
  private async getAcsAccessToken(): Promise<string> {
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

  // ── Helpers ───────────────────────────────────────────────
  private renderTemplate(template: TemplateKey, vars: Record<string,string>): string {
    let body = TEMPLATES[template]?.body ?? '';
    for (const [k, v] of Object.entries(vars)) body = body.replace(new RegExp(`{{${k}}}`, 'g'), v);
    return body;
  }

  async sendPropertyMatchAlert(params: { userId: string; phone?: string; email?: string; property: any; agencyId?: string }): Promise<void> {
    const { property } = params;
    const variables = { address: property.address, currency: property.currency ?? '£', price: property.price.toLocaleString(), rentSuffix: '/mo', beds: String(property.beds), type: property.type, link: `${this.config.get('FRONTEND_URL', 'https://nextroof.co.uk').replace(/\/+$/, '')}/properties/${property.id}` };
    const sends: Promise<any>[] = [];
    if (params.phone) sends.push(this.send({ userId: params.userId, to: params.phone, channel: 'whatsapp', template: 'property_match', variables, agencyId: params.agencyId }));
    if (params.email) sends.push(this.send({ userId: params.userId, to: params.email, channel: 'email', template: 'property_match', variables, agencyId: params.agencyId }));
    await Promise.allSettled(sends);
  }

  async optOut(userId: string, channel: Channel): Promise<void> {
    await this.redis.sadd(`comms:optout:${channel}`, userId);
  }

  async isOptedOut(userId: string, channel: Channel): Promise<boolean> {
    return !!(await this.redis.sismember(`comms:optout:${channel}`, userId));
  }

  async getDeliveryStats(agencyId: string): Promise<any> {
    const keys = await this.redis.keys('comms:sent:*');
    return { totalSent: keys.length, agencyId };
  }
}
