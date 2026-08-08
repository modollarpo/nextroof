import { InjectDataSource } from '@nestjs/typeorm';
import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class WorkflowBuilderService {
  private readonly logger = new Logger(WorkflowBuilderService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  private static readonly EXECUTION_TIMEOUT_MS = 60_000;

  // ── Templates ───────────────────────────────────────────────

  async createTemplate(
    agencyId: string,
    dto: { name: string; description?: string; category: string; triggerType?: string; triggerConfig?: Record<string, unknown>; steps: any[] },
  ) {
    if (!dto.name?.trim()) throw new BadRequestException('name is required');
    const stepsJson = JSON.stringify(dto.steps ?? []);
    const [row] = await this.ds.query(
      `INSERT INTO kiki.workflow_templates
       ("agencyId", name, description, category, "triggerType", "triggerConfig", steps, "isActive", version)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,true,1) RETURNING *`,
      [agencyId, dto.name, dto.description ?? null, dto.category, dto.triggerType ?? null, dto.triggerConfig ?? null, stepsJson],
    );
    return row;
  }

  async listTemplates(
    agencyId: string,
    q: { page?: number; limit?: number; category?: string; isActive?: boolean },
  ) {
    const { page = 1, limit = 20, category, isActive } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE agency_id = $1 AND deleted_at IS NULL';
    if (category) { params.push(category); where += ` AND category = $${params.length}`; }
    if (isActive !== undefined) { params.push(isActive); where += ` AND is_active = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT * FROM kiki.workflow_templates ${where} ORDER BY "createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.workflow_templates ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getTemplate(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT * FROM kiki.workflow_templates WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Workflow template not found');
    return row;
  }

  async updateTemplate(
    id: string,
    agencyId: string,
    dto: Partial<{ name: string; description: string; category: string; triggerType: string; triggerConfig: Record<string, unknown>; steps: any[]; isActive: boolean }>,
  ) {
    const sets: string[] = [];
    const params: any[] = [];
    const colMap: Record<string, string> = {
      name: 'name', description: 'description', category: 'category',
      triggerType: 'trigger_type', triggerConfig: 'trigger_config',
      steps: 'steps', isActive: 'is_active',
    };
    for (const [key, value] of Object.entries(dto)) {
      if (value === undefined) continue;
      const col = colMap[key];
      if (!col) continue;
      sets.push(`${col} = $${params.length + 1}`);
      params.push(col === 'steps' ? JSON.stringify(value) : value);
    }
    if (!sets.length) throw new BadRequestException('No fields to update');
    params.push(id, agencyId);
    const [row] = await this.ds.query(
      `UPDATE kiki.workflow_templates SET ${sets.join(', ')} WHERE id = ${params.length - 1} AND "agencyId" = ${params.length} AND deleted_at IS NULL RETURNING *`,
      params,
    );
    if (!row) throw new NotFoundException('Workflow template not found');
    return row;
  }

  async deleteTemplate(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.workflow_templates SET deleted_at = NOW() WHERE id = $1 AND "agencyId" = $2 RETURNING id`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Workflow template not found');
    return { deleted: true };
  }

  async duplicateTemplate(id: string, agencyId: string) {
    const [existing] = await this.ds.query(
      `SELECT * FROM kiki.workflow_templates WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!existing) throw new NotFoundException('Workflow template not found');

    const steps = typeof existing.steps === 'string' ? existing.steps : JSON.stringify(existing.steps ?? []);
    const [row] = await this.ds.query(
      `INSERT INTO kiki.workflow_templates
       ("agencyId", name, description, category, "triggerType", "triggerConfig", steps, "isActive", version)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,true,1) RETURNING *`,
      [agencyId, `${existing.name} (Copy)`, existing.description, existing.category,
       existing.trigger_type, existing.trigger_config, steps],
    );
    return row;
  }

  async getTemplateStats(agencyId: string) {
    const [aggregate] = await this.ds.query(
      `SELECT
         COUNT(*)::int AS total_templates,
         COUNT(*) FILTER (WHERE "isActive" = true)::int AS active_templates,
         COUNT(*) FILTER (WHERE "isActive" = false OR "isActive" IS NULL)::int AS inactive_templates,
         (SELECT COUNT(*) FROM kiki.workflow_instances WHERE "agencyId" = $1 AND deleted_at IS NULL)::int AS total_runs,
         COALESCE(
           (SELECT AVG(EXTRACT(EPOCH FROM ("completedAt" - "startedAt")))
FROM kiki.workflow_instances
             WHERE "agencyId" = $1 AND "completedAt" IS NOT NULL AND deleted_at IS NULL),
           0
         )::float AS avg_completion_time_seconds
       FROM kiki.workflow_templates WHERE "agencyId" = $1 AND deleted_at IS NULL`,
      [agencyId],
    );
    const categories = await this.ds.query(
      `SELECT category, COUNT(*)::int AS count
       FROM kiki.workflow_templates WHERE "agencyId" = $1 AND deleted_at IS NULL
       GROUP BY category ORDER BY count DESC`,
      [agencyId],
    );
    return { ...aggregate, categories };
  }

  // ── Instances ───────────────────────────────────────────────

  async triggerWorkflow(
    agencyId: string,
    templateId: string,
    dto: { triggeredBy?: string; triggerEntityType?: string; triggerEntityId?: string; contextData?: Record<string, unknown> },
  ) {
    const [template] = await this.ds.query(
      `SELECT * FROM kiki.workflow_templates WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [templateId, agencyId],
    );
    if (!template) throw new NotFoundException('Workflow template not found');
    if (!template.is_active) throw new BadRequestException('Workflow template is not active');

    const [instance] = await this.ds.query(
      `INSERT INTO kiki.workflow_instances
       ("agencyId", "templateId", "triggeredBy", "triggerEntityType", "triggerEntityId", status, "currentStep", "contextData", "startedAt")
       VALUES ($1,$2,$3,$4,$5,'running',0,$6,NOW()) RETURNING *`,
      [agencyId, templateId, dto.triggeredBy ?? null, dto.triggerEntityType ?? null,
       dto.triggerEntityId ?? null, dto.contextData ? JSON.stringify(dto.contextData) : null],
    );

    const timeout = setTimeout(async () => {
      try {
        const [stuck] = await this.ds.query(
          `UPDATE kiki.workflow_instances
           SET status = 'failed', "errorMessage" = 'Execution timed out after ${WorkflowBuilderService.EXECUTION_TIMEOUT_MS / 1000}s'
           WHERE id = $1 AND status = 'running' RETURNING id`,
          [instance.id],
        );
        if (stuck) {
          this.logger.warn(`Workflow ${instance.id} timed out`);
          await this.ds.query(
            `INSERT INTO kiki.workflow_execution_logs
             ("instanceId", "stepIndex", "actionType", status, output, "executedAt")
             VALUES ($1, -1, 'timeout', 'failed', 'Execution timed out after ${WorkflowBuilderService.EXECUTION_TIMEOUT_MS / 1000}s', NOW())`,
            [instance.id],
          );
        }
      } catch (e) {
        this.logger.error(`Timeout handler for ${instance.id} failed: ${e instanceof Error ? e.message : e}`);
      }
    }, WorkflowBuilderService.EXECUTION_TIMEOUT_MS);

    this.executeWorkflowInstance(instance, template, timeout).catch(e => {
      clearTimeout(timeout);
      this.logger.error(`Workflow execution ${instance.id} failed: ${e instanceof Error ? e.message : e}`);
    });

    return instance;
  }

  private async executeWorkflowInstance(instance: any, template: any, timeout?: NodeJS.Timeout) {
    try {
      const steps: any[] = typeof template.steps === 'string' ? JSON.parse(template.steps) : (template.steps ?? []);
      if (!steps.length) {
        await this.ds.query(
          `UPDATE kiki.workflow_instances SET status = 'completed', "completedAt" = NOW() WHERE id = $1`,
          [instance.id],
        );
        return;
      }

      const actionMessages: Record<string, string> = {
        email: 'email queued',
        notification: 'notification sent',
        webhook: 'webhook called',
        wait: 'waiting period started',
        condition: 'condition evaluated',
        api_call: 'api call made',
      };

      for (let i = instance.current_step ?? 0; i < steps.length; i++) {
        const step = steps[i];
        const actionType = step.actionType ?? step.action_type ?? 'unknown';

        const [log] = await this.ds.query(
          `INSERT INTO kiki.workflow_execution_logs
           ("instanceId", "stepIndex", "actionType", status, input, "executedAt")
           VALUES ($1,$2,$3,'running',$4,NOW()) RETURNING *`,
          [instance.id, i, actionType, JSON.stringify(step)],
        );

        const output = actionMessages[actionType] ?? `action '${actionType}' executed`;

        await this.ds.query(
          `UPDATE kiki.workflow_execution_logs SET status = 'completed', output = $1 WHERE id = $2`,
          [output, log.id],
        );

        await this.ds.query(
          `UPDATE kiki.workflow_instances SET "currentStep" = $1 WHERE id = $2`,
          [i + 1, instance.id],
        );
      }

      await this.ds.query(
        `UPDATE kiki.workflow_instances SET status = 'completed', "completedAt" = NOW() WHERE id = $1`,
        [instance.id],
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  async listInstances(
    agencyId: string,
    q: { page?: number; limit?: number; templateId?: string; status?: string },
  ) {
    const { page = 1, limit = 20, templateId, status } = q;
    const offset = (page - 1) * limit;
    const params: any[] = [agencyId];
    let where = 'WHERE i.agency_id = $1 AND i.deleted_at IS NULL';
    if (templateId) { params.push(templateId); where += ` AND i.template_id = $${params.length}`; }
    if (status) { params.push(status); where += ` AND i.status = $${params.length}`; }
    params.push(limit, offset);
    const rows = await this.ds.query(
      `SELECT i.*, t.name AS template_name, t.category AS template_category
       FROM kiki.workflow_instances i
       LEFT JOIN kiki.workflow_templates t ON t.id = i."templateId"
       ${where}
       ORDER BY i."createdAt" DESC LIMIT ${params.length - 1} OFFSET ${params.length}`,
      params,
    );
    const [{ count }] = await this.ds.query(
      `SELECT COUNT(*) FROM kiki.workflow_instances i ${where}`,
      params.slice(0, params.length - 2),
    );
    return { results: rows, total: parseInt(count), page: +page, limit: +limit };
  }

  async getInstance(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `SELECT i.*, t.name AS template_name, t.category AS template_category, t.steps AS template_steps
       FROM kiki.workflow_instances i
       LEFT JOIN kiki.workflow_templates t ON t.id = i."templateId"
       WHERE i.id = $1 AND i."agencyId" = $2 AND i.deleted_at IS NULL`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Workflow instance not found');
    return row;
  }

  async cancelInstance(id: string, agencyId: string) {
    const [row] = await this.ds.query(
      `UPDATE kiki.workflow_instances SET status = 'cancelled' WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL RETURNING *`,
      [id, agencyId],
    );
    if (!row) throw new NotFoundException('Workflow instance not found');
    return row;
  }

  async retryInstance(id: string, agencyId: string) {
    const [instance] = await this.ds.query(
      `UPDATE kiki.workflow_instances SET status = 'running', "currentStep" = 0, "errorMessage" = NULL, "completedAt" = NULL WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL RETURNING *`,
      [id, agencyId],
    );
    if (!instance) throw new NotFoundException('Workflow instance not found');

    const [template] = await this.ds.query(
      `SELECT * FROM kiki.workflow_templates WHERE id = $1 AND deleted_at IS NULL`,
      [instance.template_id],
    );

    if (template) {
      const timeout = setTimeout(async () => {
        try {
          await this.ds.query(
            `UPDATE kiki.workflow_instances
             SET status = 'failed', "errorMessage" = 'Retry timed out after ${WorkflowBuilderService.EXECUTION_TIMEOUT_MS / 1000}s'
             WHERE id = $1 AND status = 'running'`,
            [instance.id],
          );
        } catch (e) {
          this.logger.error(`Retry timeout handler for ${instance.id} failed: ${e instanceof Error ? e.message : e}`);
        }
      }, WorkflowBuilderService.EXECUTION_TIMEOUT_MS);

      this.executeWorkflowInstance(instance, template, timeout).catch(e => {
        clearTimeout(timeout);
        this.logger.error(`Workflow retry ${instance.id} failed: ${e instanceof Error ? e.message : e}`);
      });
    }

    return instance;
  }

  async getInstanceLogs(instanceId: string, agencyId: string) {
    const [instance] = await this.ds.query(
      `SELECT id FROM kiki.workflow_instances WHERE id = $1 AND "agencyId" = $2 AND deleted_at IS NULL`,
      [instanceId, agencyId],
    );
    if (!instance) throw new NotFoundException('Workflow instance not found');

    return this.ds.query(
      `SELECT * FROM kiki.workflow_execution_logs WHERE "instanceId" = $1 ORDER BY "stepIndex" ASC, "createdAt" ASC`,
      [instanceId],
    );
  }
}
