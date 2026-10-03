import { MigrationInterface, QueryRunner } from 'typeorm';

export class WidgetConfigs1700000001238 implements MigrationInterface {
  name = 'WidgetConfigs1700000001238';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.widget_configs (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"      UUID NOT NULL,
        token           VARCHAR(64) NOT NULL,
        config          JSONB NOT NULL DEFAULT '{}'::jsonb,
        "requestedById" UUID,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_widget_configs_agency ON crm.widget_configs("agencyId")`);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_widget_configs_token ON crm.widget_configs(token)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.widget_events (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"   UUID,
        type         VARCHAR(40) NOT NULL,
        "propertyId" UUID,
        metadata     JSONB NOT NULL DEFAULT '{}'::jsonb,
        referrer     VARCHAR(512),
        "userAgent"  VARCHAR(512),
        "createdAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_widget_events_agency_type ON crm.widget_events("agencyId", type)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_widget_events_property ON crm.widget_events("propertyId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS crm.widget_events CASCADE`);
    await qr.query(`DROP TABLE IF EXISTS crm.widget_configs CASCADE`);
  }
}