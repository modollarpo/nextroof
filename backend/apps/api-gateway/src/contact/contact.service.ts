import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { EmailClient } from '@azure/communication-email';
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
    const metadata: Record<string, any> = { ip, userAgent };
    if (dto.propertyId) metadata.propertyId = dto.propertyId;
    if (dto.agentId) metadata.agentId = dto.agentId;

    const subject =
      dto.subject ??
      (dto.source === 'property' && dto.propertyId
        ? `Enquiry about property ${dto.propertyId}`
        : null);

    const message = this.messages.create({
      source: dto.source,
      name: dto.name,
      email: dto.email,
      company: dto.company ?? null,
      subject: subject ?? null,
      message: dto.message,
      phone: dto.phone ?? null,
      metadata,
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

    const subject = `${this.subjectLabel(msg.source)}: ${msg.subject || msg.name}`;
    const propId = msg.metadata?.propertyId as string | undefined;
    const agentId = msg.metadata?.agentId as string | undefined;
    const body = [
      `Source: ${msg.source}`,
      `From: ${msg.name} <${msg.email}>${msg.company ? ` (${msg.company})` : ''}${msg.phone ? ` / ${msg.phone}` : ''}`,
      propId ? `Property: https://nextroof.co.uk/properties/${propId}` : null,
      agentId ? `Agent: ${agentId}` : null,
      ``,
      msg.message,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const client = new EmailClient(this.acsConnectionString);
      const poller = await client.beginSend({
        senderAddress: this.config.get('ACS_SENDER_EMAIL', 'notify@nextroof.co.uk'),
        content: {
          subject: subject.slice(0, 100),
          plainText: body,
          html: `<html><body style="font-family:Arial,sans-serif;padding:20px"><h3>${subject}</h3><pre style="white-space:pre-wrap">${body.replace(/</g, '&lt;')}</pre></body></html>`,
        },
        recipients: { to: [{ address: this.supportEmail, displayName: 'NextRoof Support' }] },
      });
      const result = await poller.pollUntilDone();
      if (result.status !== 'Succeeded') {
        this.logger.warn(`ACS email status ${result.status}: ${result.error?.message ?? ''}`);
      }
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
}
