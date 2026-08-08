import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrmSchemaAlign21700000000105 implements MigrationInterface {
  name = 'CrmSchemaAlign21700000000105';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "agentId" UUID`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "clientId" UUID`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "propertyId" UUID`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "scoredAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'new'`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "priority" TEXT NOT NULL DEFAULT 'normal'`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "budgetCurrency" VARCHAR(3)`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "currency" TEXT`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "propertyRef" TEXT`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "firstContactAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "lastContactAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "wonAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "lostAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "lostReason" TEXT`);
    await qr.query(`ALTER TABLE crm.leads ADD COLUMN IF NOT EXISTS "metadata" JSONB NOT NULL DEFAULT '{}'`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_leads_agency_stage ON crm.leads("agencyId", "stage")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_leads_agency_agent ON crm.leads("agencyId", "agentId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_leads_score ON crm.leads("score")`);

    await qr.query(`ALTER TABLE crm.viewings ADD COLUMN IF NOT EXISTS "viewingType" TEXT NOT NULL DEFAULT 'inPerson'`);
    await qr.query(`ALTER TABLE crm.viewings ADD COLUMN IF NOT EXISTS "virtualUrl" TEXT`);
    await qr.query(`ALTER TABLE crm.viewings ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE crm.viewings ADD COLUMN IF NOT EXISTS "reminderSent" BOOLEAN NOT NULL DEFAULT FALSE`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_viewings_agency_agent_date ON crm.viewings("agencyId", "agentId", "scheduledAt")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    const leadCols = ['agentId','clientId','propertyId','scoredAt','status','priority','budgetCurrency','currency','propertyRef','firstContactAt','lastContactAt','wonAt','lostAt','lostReason','metadata'];
    for (const c of leadCols) await qr.query(`ALTER TABLE crm.leads DROP COLUMN IF EXISTS "${c}"`);
    for (const c of ['viewingType','virtualUrl','completedAt','reminderSent']) await qr.query(`ALTER TABLE crm.viewings DROP COLUMN IF EXISTS "${c}"`);
  }
}
