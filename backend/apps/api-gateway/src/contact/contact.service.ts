import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { ContactMessage } from './contact.entity';
import { SubmitContactDto } from './dto/contact.dto';

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);
  private readonly supportEmail: string;
  private readonly acsConnectionString: string;

  constructor(
    @InjectRepository(ContactMessage) private readonly messages: Repository<ContactMessage>,
    @InjectRedis() private readonly redis: Redis,
    private readonly config: ConfigService,
  ) {
    this.supportEmail = this.config.get('SUPPORT_EMAIL', 'support@nextroof.co.uk');
    this.acsConnectionString = this.config.get('ACS_CONNECTION_STRING', '');
  }

  async submit(dto: SubmitContactDto, ip?: string, userAgent?: string): Promise<{ id: string; status: string }> {
    const message = this.messages.create({
      source: dto.source,
      name: dto.name,
      email: dto.email,
      company: dto.company ?? null,
      subject: dto.subject ?? null,
      message: dto.message,
      phone: dto.phone ?? null,
      metadata: { ip, userAgent },
      status: 'new',
    });
    const saved = await this.messages.save(message);
    this.notifySupport(saved).catch(err =>
      this.logger.warn(`Support notification failed: ${err.message}`),
    );
    return { id: saved.id, status: saved.status };
  }

  private async notifySupport(msg: ContactMessage): Promise<void> {
    if (!this.acsConnectionString) return;
    const endpoint = this.acsConnectionString.match(/endpoint=https:\/\/([^/]+)/)?.[1] ?? '';
    if (!endpoint) return;

    const subject = `${this.subjectLabel(msg.source)}: ${msg.subject || msg.name}`;
    const body = [
      `Source: ${msg.source}`,
      `From: ${msg.name} <${msg.email}>${msg.company ? ` (${msg.company})` : ''}${msg.phone ? ` / ${msg.phone}` : ''}`,
      ``,
      msg.message,
    ].join('\n');

    try {
      const url = `https://${endpoint}/emails:send?api-version=2023-03-31`;
      const token = await this.getAcsAccessToken();
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          senderAddress: this.config.get('ACS_SENDER_EMAIL', 'notify@nextroof.co.uk'),
          senderDisplayName: this.config.get('ACS_SENDER_NAME', 'NextRoof'),
          recipients: { to: [{ email: this.supportEmail, displayName: 'NextRoof Support' }] },
          content: {
            subject: subject.slice(0, 100),
            plainText: body,
            html: `<html><body style="font-family:Arial,sans-serif;padding:20px"><h3>${subject}</h3><pre style="white-space:pre-wrap">${body.replace(/</g, '&lt;')}</pre></body></html>`,
          },
        }),
      });
      if (!res.ok) this.logger.warn(`ACS email status ${res.status}`);
    } catch (err: any) {
      this.logger.warn(`ACS email error: ${err.message}`);
    }
  }

  private subjectLabel(source: string): string {
    switch (source) {
      case 'careers': return 'Job application';
      case 'help': return 'Support request';
      case 'demo': return 'Demo request';
      default: return 'Website enquiry';
    }
  }

  private async getAcsAccessToken(): Promise<string> {
    const cached = await this.redis.get('acs:access_token');
    if (cached) return cached;

    const connParts = Object.fromEntries(
      this.acsConnectionString.split(';').map(p => p.split('=').map(s => s.trim())),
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
}
