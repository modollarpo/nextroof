import { MigrationInterface, QueryRunner } from 'typeorm';

export class AgencyIntegrations1700000000106 implements MigrationInterface {
  name = 'AgencyIntegrations1700000000106';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS marketplace.agency_integrations (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"       VARCHAR(255) NOT NULL,
        "integrationId"  VARCHAR(255) NOT NULL,
        config           TEXT,
        "webhookSecret"  TEXT NOT NULL,
        status           VARCHAR(255) NOT NULL DEFAULT 'pending',
        "connectedAt"    TIMESTAMPTZ,
        "disconnectedAt" TIMESTAMPTZ
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_agency_integrations_unique ON marketplace.agency_integrations("agencyId", "integrationId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS marketplace.agency_integrations`);
  }
}
