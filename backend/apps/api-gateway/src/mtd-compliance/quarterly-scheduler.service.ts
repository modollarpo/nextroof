import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { QuarterlyDeadline } from './mtd-compliance.entity';

interface QuarterConfig {
  quarter: string;
  periodStart: string;
  periodEnd: string;
  submissionDeadline: string;
}

function getQuarterConfigs(taxYear: string): QuarterConfig[] {
  const startYear = parseInt(taxYear.split('-')[0], 10);
  return [
    {
      quarter: 'Q1',
      periodStart: `${startYear}-04-06`,
      periodEnd: `${startYear}-08-05`,
      submissionDeadline: `${startYear}-08-07`,
    },
    {
      quarter: 'Q2',
      periodStart: `${startYear}-08-06`,
      periodEnd: `${startYear}-11-05`,
      submissionDeadline: `${startYear}-11-07`,
    },
    {
      quarter: 'Q3',
      periodStart: `${startYear}-11-06`,
      periodEnd: `${startYear + 1}-02-05`,
      submissionDeadline: `${startYear + 1}-02-07`,
    },
    {
      quarter: 'Q4',
      periodStart: `${startYear + 1}-02-06`,
      periodEnd: `${startYear + 1}-04-05`,
      submissionDeadline: `${startYear + 1}-05-07`,
    },
  ];
}

@Injectable()
export class QuarterlySchedulerService {
  private readonly logger = new Logger(QuarterlySchedulerService.name);

  constructor(
    @InjectRepository(QuarterlyDeadline) private deadlines: Repository<QuarterlyDeadline>,
    @InjectRedis() private redis: Redis,
  ) {}

  async ensureDeadlinesExist(agencyId: string, taxYear: string): Promise<QuarterlyDeadline[]> {
    const existing = await this.deadlines.find({ where: { agencyId, taxYear } });
    if (existing.length >= 4) return existing;

    const configs = getQuarterConfigs(taxYear);
    const created: QuarterlyDeadline[] = [];

    for (const config of configs) {
      const alreadyExists = existing.some((d) => d.quarter === config.quarter);
      if (alreadyExists) continue;

      const deadline = await this.deadlines.save({
        agencyId,
        taxYear,
        quarter: config.quarter,
        returnType: 'itsa-quarterly',
        periodStart: new Date(config.periodStart),
        periodEnd: new Date(config.periodEnd),
        submissionDeadline: new Date(config.submissionDeadline),
        status: 'pending',
        reminderConfig: { daysBefore: [30, 14, 7, 1], lastReminder: null },
      });
      created.push(deadline);
    }

    if (created.length) {
      this.logger.log(`Created ${created.length} quarterly deadlines for agency ${agencyId} tax year ${taxYear}`);
    }
    return [...existing, ...created];
  }

  async getDeadlines(agencyId: string, taxYear?: string): Promise<QuarterlyDeadline[]> {
    const where: any = { agencyId };
    if (taxYear) where.taxYear = taxYear;
    return this.deadlines.find({ where, order: { submissionDeadline: 'ASC' } });
  }

  async updateStatus(agencyId: string, deadlineId: string, status: string, submissionId?: string): Promise<QuarterlyDeadline> {
    const deadline = await this.deadlines.findOne({ where: { id: deadlineId, agencyId } });
    if (!deadline) throw new Error('Deadline not found');

    deadline.status = status;
    if (submissionId) deadline.submissionId = submissionId;
    return this.deadlines.save(deadline);
  }

  async getUpcomingDeadlines(agencyId: string, daysAhead = 30): Promise<QuarterlyDeadline[]> {
    const now = new Date();
    const cutoff = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);

    return this.deadlines.createQueryBuilder('d')
      .where('d.agencyId = :agencyId', { agencyId })
      .andWhere('d.status = :status', { status: 'pending' })
      .andWhere('d.submissionDeadline <= :cutoff', { cutoff })
      .andWhere('d.submissionDeadline >= :now', { now })
      .orderBy('d.submissionDeadline', 'ASC')
      .getMany();
  }

  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async checkUpcomingDeadlines(): Promise<void> {
    const agencies = await this.deadlines.createQueryBuilder('d')
      .select('DISTINCT d.agencyId', 'agencyId')
      .where('d.status = :status', { status: 'pending' })
      .getRawMany();

    for (const { agencyId } of agencies) {
      const upcoming = await this.getUpcomingDeadlines(agencyId, 30);
      if (upcoming.length === 0) continue;

      for (const deadline of upcoming) {
        const daysUntil = Math.ceil(
          (deadline.submissionDeadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000),
        );

        const reminderConfig = (deadline.reminderConfig as any) ?? {};
        const lastReminder = reminderConfig.lastReminder;
        const daysSinceLastReminder = lastReminder
          ? Math.ceil((Date.now() - new Date(lastReminder).getTime()) / (24 * 60 * 60 * 1000))
          : Infinity;

        if (daysUntil <= 30 && daysSinceLastReminder >= 30) {
          await this.sendReminder(agencyId, deadline, daysUntil);
          deadline.reminderConfig = { ...reminderConfig, lastReminder: new Date().toISOString() };
          await this.deadlines.save(deadline);
        } else if (daysUntil <= 14 && daysSinceLastReminder >= 14) {
          await this.sendReminder(agencyId, deadline, daysUntil);
          deadline.reminderConfig = { ...reminderConfig, lastReminder: new Date().toISOString() };
          await this.deadlines.save(deadline);
        } else if (daysUntil <= 7 && daysSinceLastReminder >= 7) {
          await this.sendReminder(agencyId, deadline, daysUntil);
          deadline.reminderConfig = { ...reminderConfig, lastReminder: new Date().toISOString() };
          await this.deadlines.save(deadline);
        } else if (daysUntil <= 1 && daysSinceLastReminder >= 1) {
          await this.sendReminder(agencyId, deadline, daysUntil);
          deadline.reminderConfig = { ...reminderConfig, lastReminder: new Date().toISOString() };
          await this.deadlines.save(deadline);
        }
      }
    }
  }

  private async sendReminder(agencyId: string, deadline: QuarterlyDeadline, daysUntil: number): Promise<void> {
    const urgency = daysUntil <= 1 ? 'URGENT' : daysUntil <= 7 ? 'HIGH' : 'MEDIUM';
    const cacheKey = `mtd:reminder:${agencyId}:${deadline.id}:${deadline.quarter}`;

    const existing = await this.redis.get(cacheKey);
    if (existing) return;

    await this.redis.setex(cacheKey, daysUntil * 24 * 60 * 60, JSON.stringify({
      type: 'quarterly_deadline',
      urgency,
      agencyId,
      deadlineId: deadline.id,
      quarter: deadline.quarter,
      taxYear: deadline.taxYear,
      deadline: deadline.submissionDeadline,
      daysUntil,
      message: `MTD quarterly update for ${deadline.quarter} ${deadline.taxYear} is due in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`,
    }));

    this.logger.log(`[${urgency}] Reminder: Agency ${agencyId} — ${deadline.quarter} ${deadline.taxYear} due in ${daysUntil} days`);
  }

  async getDeadlineStats(agencyId: string): Promise<{
    total: number;
    pending: number;
    submitted: number;
    overdue: number;
    nextDeadline: QuarterlyDeadline | null;
  }> {
    const all = await this.deadlines.find({ where: { agencyId } });
    const now = new Date();

    return {
      total: all.length,
      pending: all.filter((d) => d.status === 'pending').length,
      submitted: all.filter((d) => d.status === 'submitted').length,
      overdue: all.filter((d) => d.status === 'pending' && d.submissionDeadline < now).length,
      nextDeadline: all.find((d) => d.status === 'pending' && d.submissionDeadline >= now) ?? null,
    };
  }
}
