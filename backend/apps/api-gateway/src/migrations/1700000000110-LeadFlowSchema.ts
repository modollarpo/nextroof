import { MigrationInterface, QueryRunner } from 'typeorm';

export class LeadFlowSchema1700000000110 implements MigrationInterface {
  name = 'LeadFlowSchema1700000000110';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.lead_flow_rules (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"   UUID NOT NULL,
        name         VARCHAR(255) NOT NULL,
        priority     INT NOT NULL DEFAULT 1,
        "isActive"   BOOLEAN NOT NULL DEFAULT TRUE,
        conditions   JSONB NOT NULL DEFAULT '{}',
        actions      JSONB NOT NULL DEFAULT '{}',
        "createdBy"  UUID,
        "createdAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_rules_agency_active ON crm.lead_flow_rules("agencyId", "isActive")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_rules_agency_priority ON crm.lead_flow_rules("agencyId", priority)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.lead_flow_executions (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "ruleId"         UUID NOT NULL,
        "leadId"         UUID NOT NULL,
        "matchedAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "actionsApplied" JSONB NOT NULL DEFAULT '[]',
        "responseTimeMs" INT,
        "slaMet"         BOOLEAN NOT NULL DEFAULT TRUE,
        "createdAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_exec_rule_matched ON crm.lead_flow_executions("ruleId", "matchedAt")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_exec_lead ON crm.lead_flow_executions("leadId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_exec_sla ON crm.lead_flow_executions("slaMet")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.lead_flow_assignments (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "leadId"          UUID NOT NULL,
        "agentId"         UUID NOT NULL,
        "assignedAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "acceptedAt"      TIMESTAMPTZ,
        "responseTimeMs"  INT,
        "slaDeadline"     TIMESTAMPTZ NOT NULL,
        "slaStatus"       VARCHAR(255) NOT NULL DEFAULT 'pending',
        "escalationLevel" INT NOT NULL DEFAULT 0,
        notes             TEXT,
        "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_assign_lead ON crm.lead_flow_assignments("leadId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_assign_agent_sla ON crm.lead_flow_assignments("agentId", "slaStatus")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.lead_flow_auto_responses (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "leadId"     UUID NOT NULL,
        channel      VARCHAR(255) NOT NULL,
        subject      VARCHAR(255),
        body         TEXT NOT NULL,
        "sentAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "aiGenerated" BOOLEAN NOT NULL DEFAULT TRUE,
        "templateId" UUID,
        metadata     JSONB NOT NULL DEFAULT '{}',
        "createdAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_auto_lead ON crm.lead_flow_auto_responses("leadId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_lf_auto_lead_channel ON crm.lead_flow_auto_responses("leadId", channel)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.lead_flow_sla_configs (
        id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"               UUID NOT NULL,
        "responseTimeMinutes"    INT NOT NULL DEFAULT 15,
        "escalationTimeMinutes"  INT NOT NULL DEFAULT 30,
        "maxEscalations"         INT NOT NULL DEFAULT 3,
        "isActive"               BOOLEAN NOT NULL DEFAULT TRUE,
        "createdAt"              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"              TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_lf_sla_agency ON crm.lead_flow_sla_configs("agencyId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    for (const t of ['lead_flow_rules','lead_flow_executions','lead_flow_assignments','lead_flow_auto_responses','lead_flow_sla_configs']) {
      await qr.query(`DROP TABLE IF EXISTS crm.${t}`);
    }
  }
}
