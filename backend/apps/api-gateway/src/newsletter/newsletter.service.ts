import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NewsletterSubscriber } from './newsletter.entity';
import { SubscribeNewsletterDto } from './dto/newsletter.dto';

@Injectable()
export class NewsletterService {
  private readonly logger = new Logger(NewsletterService.name);

  constructor(
    @InjectRepository(NewsletterSubscriber)
    private readonly subscribers: Repository<NewsletterSubscriber>,
  ) {}

  async subscribe(
    dto: SubscribeNewsletterDto,
    ip?: string,
    userAgent?: string,
  ): Promise<{ id: string; status: 'subscribed' | 'already_subscribed' }> {
    const existing = await this.subscribers.findOne({
      where: { email: dto.email.toLowerCase().trim() },
    });

    if (existing && existing.status === 'subscribed') {
      return { id: existing.id, status: 'already_subscribed' };
    }

    if (existing) {
      existing.status = 'subscribed';
      existing.firstName = dto.firstName ?? existing.firstName;
      existing.source = dto.source ?? existing.source;
      existing.unsubscribedAt = null;
      existing.confirmedAt = new Date();
      existing.metadata = { ...existing.metadata, ip, userAgent };
      const saved = await this.subscribers.save(existing);
      return { id: saved.id, status: 'subscribed' };
    }

    const subscriber = this.subscribers.create({
      email: dto.email.toLowerCase().trim(),
      firstName: dto.firstName ?? null,
      source: dto.source ?? 'blog',
      status: 'subscribed',
      confirmedAt: new Date(),
      metadata: { ip, userAgent },
    });
    const saved = await this.subscribers.save(subscriber);
    this.logger.log(`New subscriber: ${saved.email} via ${saved.source}`);
    return { id: saved.id, status: 'subscribed' };
  }
}
