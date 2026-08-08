import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Bring the Inspections feature online.
 *
 * The dashboard calls GET/POST/PATCH `/properties/inspections` and expects
 * camelCase fields (`inspectionType`, `scheduledAt`, `status`, `inspector`,
 * `reportUrl`, `property.addressLine1`). The old InspectionsModule queried a
 * bare `inspections` table that never existed (silently returning []). This
 * creates the canonical `crm.inspections` table the rewritten module reads.
 */
export class InspectionsSchema1700000000118 implements MigrationInterface {
  name = 'InspectionsSchema1700000000118';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE TABLE IF NOT EXISTS crm.inspections (
      id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      agency_id      UUID NOT NULL,
      property_id    UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
      tenancy_id     UUID,
      inspection_type TEXT NOT NULL DEFAULT 'periodic',
      status         TEXT NOT NULL DEFAULT 'scheduled',
      scheduled_at   TIMESTAMPTZ,
      inspector      TEXT,
      notes          TEXT,
      report_url     TEXT,
      completed_at   TIMESTAMPTZ,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_inspections_agency
      ON crm.inspections(agency_id)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_inspections_property
      ON crm.inspections(property_id)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_inspections_status
      ON crm.inspections(status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_inspections_scheduled
      ON crm.inspections(scheduled_at)`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS crm.inspections`);
  }
}
