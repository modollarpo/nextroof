import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lead, Client } from '../common/entities/entities';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { PortalLead } from './adapters/base.adapter';

@Injectable()
export class LeadMapperService {
  private readonly logger = new Logger(LeadMapperService.name);

  constructor(
    @InjectRepository(Lead) private leads: Repository<Lead>,
    @InjectRepository(Client) private clients: Repository<Client>,
    private kafka: KafkaProducerService,
  ) {}

  async mapPortalLead(portalLead: PortalLead, integrationId: string): Promise<Partial<Lead>> {
    const firstName = this.cleanName(portalLead.firstName);
    const lastName = this.cleanName(portalLead.lastName);

    return {
      source: `${integrationId}:${portalLead.externalId}`,
      stage: 'new',
      score: this.calculateInitialScore(portalLead),
      budget: portalLead.budget,
      budgetCurrency: portalLead.currency ?? 'GBP',
      notes: this.buildNotes(portalLead),
      tags: this.buildTags(portalLead, integrationId),
    };
  }

  async deduplicateLead(lead: Partial<Lead>, agencyId: string): Promise<boolean> {
    if (!lead.source) return false;

    const existing = await this.leads.findOne({
      where: {
        agencyId,
        source: lead.source,
      },
    });

    if (existing) {
      this.logger.debug(`Duplicate lead detected: ${lead.source}`);
      return true;
    }

    if (lead.notes) {
      const emailMatch = lead.notes.match(/Email: (\S+@\S+)/);
      if (emailMatch) {
        const emailLead = await this.leads.createQueryBuilder('lead')
          .where('lead.agencyId = :agencyId', { agencyId })
          .andWhere("lead.notes LIKE :email", { email: `%${emailMatch[1]}%` })
          .getOne();

        if (emailLead) {
          this.logger.debug(`Duplicate email lead detected: ${emailMatch[1]}`);
          return true;
        }
      }
    }

    return false;
  }

  async routeLead(lead: Partial<Lead>, agencyId: string): Promise<Lead> {
    const agents = await this.clients.find({ where: { agencyId } });

    let assignedAgentId = '';

    const savedLead = this.leads.create({
      agencyId,
      agentId: assignedAgentId,
      propertyId: lead.notes?.match(/Property: (\S+)/)?.[1],
      source: lead.source ?? 'unknown',
      stage: lead.stage ?? 'new',
      score: lead.score ?? 0,
      budget: lead.budget,
      budgetCurrency: lead.budgetCurrency ?? 'GBP',
      notes: lead.notes,
      tags: lead.tags ?? [],
    });

    const saved = await this.leads.save(savedLead);

    await this.kafka.emit('portal.lead.created', {
      agencyId,
      leadId: saved.id,
      source: saved.source,
      score: saved.score,
    });

    this.logger.log(`Lead routed: ${saved.id} from ${saved.source}`);
    return saved;
  }

  private calculateInitialScore(lead: PortalLead): number {
    let score = 50;

    if (lead.budget && lead.budget > 100000) score += 10;
    if (lead.budget && lead.budget > 250000) score += 10;
    if (lead.phone) score += 5;
    if (lead.message && lead.message.length > 20) score += 5;
    if (lead.propertyRef) score += 10;

    return Math.min(score, 100);
  }

  private cleanName(name: string): string {
    return (name ?? '').trim().replace(/[<>]/g, '');
  }

  private buildNotes(lead: PortalLead): string {
    const parts: string[] = [];
    parts.push(`Portal: ${lead.portal}`);
    parts.push(`Name: ${lead.firstName} ${lead.lastName}`);
    parts.push(`Email: ${lead.email}`);
    if (lead.phone) parts.push(`Phone: ${lead.phone}`);
    if (lead.message) parts.push(`Message: ${lead.message.substring(0, 500)}`);
    if (lead.propertyRef) parts.push(`Property: ${lead.propertyRef}`);
    if (lead.budget) parts.push(`Budget: ${lead.currency ?? 'GBP'} ${lead.budget}`);
    parts.push(`Received: ${lead.createdAt.toISOString()}`);
    return parts.join('\n');
  }

  private buildTags(lead: PortalLead, integrationId: string): string[] {
    const tags: string[] = [integrationId];
    if (lead.budget && lead.budget > 500000) tags.push('high-budget');
    if (lead.propertyRef) tags.push('property-specific');
    if (lead.message?.toLowerCase().includes('urgent')) tags.push('urgent');
    return tags;
  }
}
