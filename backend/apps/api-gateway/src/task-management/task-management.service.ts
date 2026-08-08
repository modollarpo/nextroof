import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan, MoreThanOrEqual, Between, In } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Task, TaskComment, TaskActivity } from './task-management.entity';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  CreateTaskDto, UpdateTaskDto, BulkUpdateTasksDto,
  FilterTasksDto, AddTaskCommentDto,
} from './dto';

const PRIORITY_ORDER: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

@Injectable()
export class TaskManagementService {
  private readonly logger = new Logger(TaskManagementService.name);

  constructor(
    @InjectRepository(Task)
    private readonly taskRepo: Repository<Task>,
    @InjectRepository(TaskComment)
    private readonly commentRepo: Repository<TaskComment>,
    @InjectRepository(TaskActivity)
    private readonly activityRepo: Repository<TaskActivity>,
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
    private readonly kafka: KafkaProducerService,
    private readonly ai: AzureOpenAIClient,
  ) {}

  // ── CRUD ────────────────────────────────────────────────────

  async createTask(dto: CreateTaskDto, userId: string, agencyId: string): Promise<Task> {
    const task = this.taskRepo.create({
      agencyId,
      title: dto.title,
      description: dto.description,
      priority: dto.priority,
      status: 'todo',
      category: dto.category,
      assignedTo: dto.assignedTo,
      assignedBy: userId,
      propertyId: dto.propertyId,
      leadId: dto.leadId,
      tenancyId: dto.tenancyId,
      contractId: dto.contractId,
      dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      estimatedMinutes: dto.estimatedMinutes,
      tags: dto.tags ?? [],
      isRecurring: dto.isRecurring ?? false,
      recurrenceRule: dto.recurrenceRule,
    });

    const saved = await this.taskRepo.save(task);

    // Log activity
    await this.logActivity(saved.id, userId, 'created');

    // If assigned, log assignment
    if (dto.assignedTo) {
      await this.logActivity(saved.id, userId, 'assigned', null, dto.assignedTo);
    }

    await this.kafka.emit('task.created', {
      taskId: saved.id,
      agencyId,
      userId,
      category: dto.category,
      priority: dto.priority,
    });

    return saved;
  }

  async getTask(taskId: string, agencyId: string): Promise<Task> {
    const task = await this.taskRepo.findOne({
      where: { id: taskId, agencyId },
      relations: ['taskComments', 'taskActivities'],
    });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async getTasks(agencyId: string, filters: FilterTasksDto): Promise<{ tasks: Task[]; total: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const qb = this.taskRepo.createQueryBuilder('t')
      .where('t.agencyId = :agencyId', { agencyId });

    if (filters.status) qb.andWhere('t.status = :status', { status: filters.status });
    if (filters.priority) qb.andWhere('t.priority = :priority', { priority: filters.priority });
    if (filters.category) qb.andWhere('t.category = :category', { category: filters.category });
    if (filters.assignedTo) qb.andWhere('t.assignedTo = :assignedTo', { assignedTo: filters.assignedTo });
    if (filters.propertyId) qb.andWhere('t.propertyId = :propertyId', { propertyId: filters.propertyId });
    if (filters.leadId) qb.andWhere('t.leadId = :leadId', { leadId: filters.leadId });
    if (filters.dueFrom) qb.andWhere('t.dueDate >= :dueFrom', { dueFrom: filters.dueFrom });
    if (filters.dueTo) qb.andWhere('t.dueDate <= :dueTo', { dueTo: filters.dueTo });
    if (filters.tags?.length) {
      qb.andWhere('t.tags @> :tags', { tags: JSON.stringify(filters.tags) });
    }
    if (filters.search) {
      qb.andWhere('(t.title ILIKE :search OR t.description ILIKE :search)', { search: `%${filters.search}%` });
    }

    const total = await qb.getCount();

    const sortColumn = filters.sortBy === 'priority'
      ? 'CASE t.priority WHEN \'critical\' THEN 0 WHEN \'high\' THEN 1 WHEN \'medium\' THEN 2 ELSE 3 END'
      : `t.${filters.sortBy ?? 'dueDate'}`;

    const tasks = await qb
      .orderBy(sortColumn, filters.sortBy === 'priority' ? 'ASC' : 'ASC')
      .addOrderBy('t.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { tasks, total };
  }

  async updateTask(
    taskId: string, dto: UpdateTaskDto, userId: string, agencyId: string,
  ): Promise<Task> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, agencyId } });
    if (!task) throw new NotFoundException('Task not found');

    if (dto.status !== undefined && dto.status !== task.status) {
      await this.logActivity(taskId, userId, 'status_changed', task.status, dto.status);
      if (dto.status === 'done') {
        task.completedAt = new Date();
      }
    }

    if (dto.priority !== undefined && dto.priority !== task.priority) {
      await this.logActivity(taskId, userId, 'priority_changed', task.priority, dto.priority);
    }

    if (dto.assignedTo !== undefined && dto.assignedTo !== task.assignedTo) {
      await this.logActivity(taskId, userId, 'assigned', task.assignedTo, dto.assignedTo);
    }

    if (dto.title !== undefined) task.title = dto.title;
    if (dto.description !== undefined) task.description = dto.description;
    if (dto.priority !== undefined) task.priority = dto.priority;
    if (dto.status !== undefined) task.status = dto.status;
    if (dto.category !== undefined) task.category = dto.category;
    if (dto.assignedTo !== undefined) task.assignedTo = dto.assignedTo;
    if (dto.dueDate !== undefined) task.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    if (dto.estimatedMinutes !== undefined) task.estimatedMinutes = dto.estimatedMinutes;
    if (dto.tags !== undefined) task.tags = dto.tags;

    return this.taskRepo.save(task);
  }

  async bulkUpdateTasks(
    dto: BulkUpdateTasksDto, userId: string, agencyId: string,
  ): Promise<{ updated: number }> {
    const tasks = await this.taskRepo.find({
      where: { id: In(dto.taskIds), agencyId },
    });

    for (const task of tasks) {
      if (dto.updates.status !== undefined && dto.updates.status !== task.status) {
        await this.logActivity(task.id, userId, 'status_changed', task.status, dto.updates.status);
        if (dto.updates.status === 'done') task.completedAt = new Date();
      }
      if (dto.updates.priority !== undefined) task.priority = dto.updates.priority;
      if (dto.updates.status !== undefined) task.status = dto.updates.status;
      if (dto.updates.assignedTo !== undefined) task.assignedTo = dto.updates.assignedTo;
    }

    await this.taskRepo.save(tasks);
    return { updated: tasks.length };
  }

  async deleteTask(taskId: string, agencyId: string): Promise<void> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, agencyId } });
    if (!task) throw new NotFoundException('Task not found');
    await this.taskRepo.update(taskId, { status: 'cancelled' });
  }

  // ── Comments ────────────────────────────────────────────────

  async addComment(taskId: string, dto: AddTaskCommentDto, userId: string): Promise<TaskComment> {
    const task = await this.taskRepo.findOne({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Task not found');

    const comment = this.commentRepo.create({
      taskId,
      userId,
      body: dto.body,
    });

    const saved = await this.commentRepo.save(comment);
    await this.logActivity(taskId, userId, 'commented');
    return saved;
  }

  async getTaskComments(taskId: string): Promise<TaskComment[]> {
    return this.commentRepo.find({
      where: { taskId },
      order: { createdAt: 'ASC' },
    });
  }

  // ── Queries ─────────────────────────────────────────────────

  async getMyTasks(userId: string, agencyId: string): Promise<Task[]> {
    return this.taskRepo.find({
      where: {
        agencyId,
        assignedTo: userId,
        status: In(['todo', 'in_progress', 'in_review']),
      },
      order: { dueDate: 'ASC', createdAt: 'DESC' },
    });
  }

  async getOverdueTasks(agencyId: string): Promise<Task[]> {
    return this.taskRepo.find({
      where: {
        agencyId,
        dueDate: LessThan(new Date()),
        status: In(['todo', 'in_progress', 'in_review']),
      },
      order: { dueDate: 'ASC' },
    });
  }

  async getTaskStats(
    agencyId: string,
    agentId?: string,
  ): Promise<{
    total: number;
    todo: number;
    inProgress: number;
    inReview: number;
    done: number;
    cancelled: number;
    overdue: number;
    byCategory: Record<string, number>;
    byPriority: Record<string, number>;
    completionRate: number;
  }> {
    const where: any = { agencyId };
    if (agentId) where.assignedTo = agentId;

    const [total, todo, inProgress, inReview, done, cancelled, overdue] = await Promise.all([
      this.taskRepo.count({ where }),
      this.taskRepo.count({ where: { ...where, status: 'todo' } }),
      this.taskRepo.count({ where: { ...where, status: 'in_progress' } }),
      this.taskRepo.count({ where: { ...where, status: 'in_review' } }),
      this.taskRepo.count({ where: { ...where, status: 'done' } }),
      this.taskRepo.count({ where: { ...where, status: 'cancelled' } }),
      this.taskRepo.count({
        where: { ...where, dueDate: LessThan(new Date()), status: In(['todo', 'in_progress', 'in_review']) },
      }),
    ]);

    const categoryRows = await this.taskRepo.createQueryBuilder('t')
      .select('t.category', 'category')
      .addSelect('COUNT(*)', 'count')
      .where('t.agencyId = :agencyId', { agencyId })
      .groupBy('t.category')
      .getRawMany();

    const byCategory: Record<string, number> = {};
    for (const row of categoryRows) {
      byCategory[row.category] = parseInt(row.count, 10);
    }

    const priorityRows = await this.taskRepo.createQueryBuilder('t')
      .select('t.priority', 'priority')
      .addSelect('COUNT(*)', 'count')
      .where('t.agencyId = :agencyId', { agencyId })
      .groupBy('t.priority')
      .getRawMany();

    const byPriority: Record<string, number> = {};
    for (const row of priorityRows) {
      byPriority[row.priority] = parseInt(row.count, 10);
    }

    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    return { total, todo, inProgress, inReview, done, cancelled, overdue, byCategory, byPriority, completionRate };
  }

  async getTaskTimeline(
    agencyId: string,
    dateFrom: string,
    dateTo: string,
  ): Promise<Task[]> {
    return this.taskRepo.find({
      where: {
        agencyId,
        dueDate: Between(new Date(dateFrom), new Date(dateTo)),
      },
      order: { dueDate: 'ASC' },
    });
  }

  async reassignTask(
    taskId: string, newAssigneeId: string, userId: string, agencyId: string,
  ): Promise<Task> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, agencyId } });
    if (!task) throw new NotFoundException('Task not found');

    const oldAssignee = task.assignedTo;
    task.assignedTo = newAssigneeId;
    await this.taskRepo.save(task);

    await this.logActivity(taskId, userId, 'assigned', oldAssignee, newAssigneeId);
    return task;
  }

  async completeTask(taskId: string, userId: string, agencyId: string): Promise<Task> {
    const task = await this.taskRepo.findOne({ where: { id: taskId, agencyId } });
    if (!task) throw new NotFoundException('Task not found');

    task.status = 'done';
    task.completedAt = new Date();
    await this.taskRepo.save(task);

    await this.logActivity(taskId, userId, 'completed', 'in_progress', 'done');

    await this.kafka.emit('task.completed', {
      taskId: task.id,
      agencyId,
      category: task.category,
      completedBy: userId,
    });

    return task;
  }

  // ── Recurring Tasks ─────────────────────────────────────────

  async createRecurringTasks(): Promise<number> {
    const recurringTasks = await this.taskRepo.find({
      where: { isRecurring: true, status: 'done' },
    });

    let created = 0;
    for (const parent of recurringTasks) {
      if (!parent.recurrenceRule) continue;

      const nextDue = this.calculateNextDueDate(parent.dueDate, parent.recurrenceRule);
      if (!nextDue) continue;

      // Check if a child task already exists for this due date
      const existing = await this.taskRepo.findOne({
        where: { recurrenceParentId: parent.id, dueDate: nextDue },
      });
      if (existing) continue;

      const child = this.taskRepo.create({
        agencyId: parent.agencyId,
        title: parent.title,
        description: parent.description,
        priority: parent.priority,
        status: 'todo',
        category: parent.category,
        assignedTo: parent.assignedTo,
        assignedBy: parent.assignedBy,
        propertyId: parent.propertyId,
        leadId: parent.leadId,
        tenancyId: parent.tenancyId,
        dueDate: nextDue,
        estimatedMinutes: parent.estimatedMinutes,
        tags: parent.tags,
        isRecurring: true,
        recurrenceRule: parent.recurrenceRule,
        recurrenceParentId: parent.id,
      });

      await this.taskRepo.save(child);
      created++;
    }

    if (created > 0) {
      this.logger.log(`Created ${created} recurring tasks`);
    }
    return created;
  }

  private calculateNextDueDate(currentDue: Date | null, rule: string): Date | null {
    if (!currentDue) return null;
    const next = new Date(currentDue);

    // Parse simple rules like "FREQ=WEEKLY;INTERVAL=1"
    const parts = Object.fromEntries(rule.split(';').map(p => p.split('=')));
    const freq = parts.FREQ ?? 'WEEKLY';
    const interval = parseInt(parts.INTERVAL ?? '1', 10);

    switch (freq) {
      case 'DAILY': next.setDate(next.getDate() + interval); break;
      case 'WEEKLY': next.setDate(next.getDate() + 7 * interval); break;
      case 'MONTHLY': next.setMonth(next.getMonth() + interval); break;
      case 'QUARTERLY': next.setMonth(next.getMonth() + 3 * interval); break;
      case 'YEARLY': next.setFullYear(next.getFullYear() + interval); break;
      default: return null;
    }

    return next;
  }

  // ── AI Task Generation ──────────────────────────────────────

  async generateTaskFromAi(
    context: { entityType: string; entityId: string; data: Record<string, any> },
    agencyId: string,
  ): Promise<Partial<Task>[]> {
    if (!this.ai.isConfigured()) return [];

    try {
      const result = await this.ai.generateJson<{ tasks: Array<{
        title: string;
        description: string;
        priority: string;
        category: string;
        dueDateOffsetDays: number;
      }> }>(
        [
          {
            role: 'system',
            content: `You are a property management task generator. Based on the context, suggest relevant tasks.
Return JSON: { "tasks": [{ "title": "...", "description": "...", "priority": "high|medium|low", "category": "viewing|compliance|marketing|maintenance|admin|client|legal|financial|other", "dueDateOffsetDays": number }] }`,
          },
          {
            role: 'user',
            content: `Entity: ${context.entityType}\nID: ${context.entityId}\nData: ${JSON.stringify(context.data)}`,
          },
        ],
        { temperature: 0.2, maxTokens: 1000 },
      );

      return (result?.tasks ?? []).map(t => ({
        agencyId,
        title: t.title,
        description: t.description,
        priority: t.priority,
        status: 'todo',
        category: t.category,
        dueDate: new Date(Date.now() + (t.dueDateOffsetDays ?? 7) * 86400000),
      }));
    } catch {
      return [];
    }
  }

  // ── Helpers ─────────────────────────────────────────────────

  private async logActivity(
    taskId: string,
    userId: string,
    action: string,
    previousValue?: string,
    newValue?: string,
  ): Promise<void> {
    const activity = this.activityRepo.create({
      taskId,
      userId,
      action,
      previousValue: previousValue ?? null,
      newValue: newValue ?? null,
    });
    await this.activityRepo.save(activity);
  }

  // ── Cron Jobs ───────────────────────────────────────────────

  @Cron('0 6 * * *')
  async handleDailyTasks(): Promise<void> {
    this.logger.debug('Running daily task maintenance');

    // Generate recurring tasks
    await this.createRecurringTasks();

    // Send overdue reminders
    const overdueTasks = await this.taskRepo.find({
      where: {
        dueDate: LessThan(new Date()),
        status: In(['todo', 'in_progress', 'in_review']),
      },
    });

    for (const task of overdueTasks) {
      if (task.assignedTo) {
        await this.redis.lpush('notifications:queue', JSON.stringify({
          type: 'task_overdue',
          userId: task.assignedTo,
          data: { taskId: task.id, title: task.title, dueDate: task.dueDate },
        }));
      }
    }

    if (overdueTasks.length > 0) {
      this.logger.log(`Sent reminders for ${overdueTasks.length} overdue tasks`);
    }
  }

  @Cron('0 */2 * * *')
  async handleSlaCheck(): Promise<void> {
    this.logger.debug('Running SLA deadline check');

    // Check tasks approaching SLA (due within 2 hours)
    const imminentTasks = await this.taskRepo.find({
      where: {
        dueDate: Between(new Date(), new Date(Date.now() + 2 * 3600000)),
        status: In(['todo', 'in_progress']),
      },
    });

    for (const task of imminentTasks) {
      if (task.assignedTo && task.priority === 'critical') {
        await this.redis.lpush('notifications:queue', JSON.stringify({
          type: 'task_sla_warning',
          userId: task.assignedTo,
          data: { taskId: task.id, title: task.title, dueDate: task.dueDate },
        }));
      }
    }
  }
}
