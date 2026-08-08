import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrmTasksSchema1700000000112 implements MigrationInterface {
  name = 'CrmTasksSchema1700000000112';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.tasks (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"          UUID NOT NULL,
        title               VARCHAR(255) NOT NULL,
        description         TEXT,
        priority            VARCHAR(255) NOT NULL DEFAULT 'medium',
        status              VARCHAR(255) NOT NULL DEFAULT 'todo',
        category            VARCHAR(255) NOT NULL DEFAULT 'other',
        "assignedTo"        UUID,
        "assignedBy"        UUID,
        "propertyId"        UUID,
        "leadId"            UUID,
        "tenancyId"         UUID,
        "contractId"        UUID,
        "dueDate"           TIMESTAMPTZ,
        "completedAt"       TIMESTAMPTZ,
        "estimatedMinutes"  INT,
        "actualMinutes"     INT,
        tags                JSONB NOT NULL DEFAULT '[]',
        "isRecurring"       BOOLEAN NOT NULL DEFAULT FALSE,
        "recurrenceRule"    TEXT,
        "recurrenceParentId" UUID,
        subtasks            JSONB NOT NULL DEFAULT '[]',
        attachments         JSONB NOT NULL DEFAULT '[]',
        comments            JSONB NOT NULL DEFAULT '[]',
        "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_agency_status ON crm.tasks("agencyId", status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_agency_assigned ON crm.tasks("agencyId", "assignedTo")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_agency_due ON crm.tasks("agencyId", "dueDate")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_agency_cat ON crm.tasks("agencyId", category)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_assigned_status ON crm.tasks("assignedTo", status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.task_comments (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "taskId"    UUID NOT NULL,
        "userId"    UUID NOT NULL,
        body        TEXT NOT NULL,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_comments_task ON crm.task_comments("taskId")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.task_activities (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "taskId"       UUID NOT NULL,
        "userId"       UUID NOT NULL,
        action         VARCHAR(255) NOT NULL,
        "previousValue" TEXT,
        "newValue"     TEXT,
        "createdAt"    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_task_activities_task ON crm.task_activities("taskId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    for (const t of ['task_activities','task_comments','tasks']) {
      await qr.query(`DROP TABLE IF EXISTS crm.${t}`);
    }
  }
}
