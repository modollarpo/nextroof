import { MigrationInterface, QueryRunner } from 'typeorm';

export class ContractorMarketplace1700000000002 implements MigrationInterface {
  name = 'ContractorMarketplace1700000000002';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS contractors (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name            TEXT NOT NULL,
        trade           TEXT NOT NULL,
        "specialities"  TEXT[] NOT NULL DEFAULT '{}',
        "qualifications" JSONB,
        insurance       JSONB,
        "serviceAreas"  TEXT[] NOT NULL DEFAULT '{}',
        rating          NUMERIC(3,2) NOT NULL DEFAULT 0,
        "totalJobs"     INTEGER NOT NULL DEFAULT 0,
        "responseTime"  TEXT,
        "hourlyRate"    NUMERIC(10,2),
        "fixedRates"    JSONB,
        photos          TEXT[] NOT NULL DEFAULT '{}',
        availability    JSONB,
        verified        BOOLEAN NOT NULL DEFAULT false,
        featured        BOOLEAN NOT NULL DEFAULT false,
        postcode        TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_contractors_trade ON contractors(trade)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_contractors_postcode ON contractors(postcode)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_contractors_verified ON contractors(verified)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS maintenance_jobs (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "propertyId"    UUID NOT NULL,
        "contractorId"  UUID,
        trade           TEXT NOT NULL,
        category        TEXT NOT NULL,
        description     TEXT NOT NULL,
        priority        TEXT NOT NULL DEFAULT 'scheduled',
        status          TEXT NOT NULL DEFAULT 'open',
        "quotedAmount"  NUMERIC(12,2),
        "finalAmount"   NUMERIC(12,2),
        "scheduledDate" TEXT,
        "completedDate" TEXT,
        photos          TEXT[] NOT NULL DEFAULT '{}',
        rating          NUMERIC(3,2),
        review          TEXT,
        quotes          JSONB NOT NULL DEFAULT '[]',
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_jobs_property ON maintenance_jobs("propertyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_jobs_contractor ON maintenance_jobs("contractorId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_jobs_status ON maintenance_jobs(status)`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS maintenance_jobs`);
    await qr.query(`DROP TABLE IF EXISTS contractors`);
  }
}
