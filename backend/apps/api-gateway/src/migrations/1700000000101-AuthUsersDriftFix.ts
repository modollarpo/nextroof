import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuthUsersDriftFix1700000000101 implements MigrationInterface {
  name = 'AuthUsersDriftFix1700000000101';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT TRUE`);
    await qr.query(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS "loginCount" INTEGER NOT NULL DEFAULT 0`);
    await qr.query(`ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMPTZ`);

    await qr.query(`CREATE TABLE IF NOT EXISTS crm.offers (
      id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      "agencyId"   UUID NOT NULL,
      "leadId"     UUID,
      "propertyId" UUID,
      "clientId"   UUID,
      amount       NUMERIC(14,2),
      currency     TEXT NOT NULL DEFAULT 'GBP',
      "depositAmount" NUMERIC(14,2),
      status       TEXT NOT NULL DEFAULT 'submitted',
      "financingType" TEXT,
      conditions   JSONB NOT NULL DEFAULT '[]',
      "expiresAt"  TIMESTAMPTZ,
      "respondedAt" TIMESTAMPTZ,
      "respondedBy" UUID,
      "counterAmount" NUMERIC(14,2),
      "submittedBy" UUID,
      "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "createdAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt"  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS crm.offers`);
    await qr.query(`ALTER TABLE auth.users DROP COLUMN IF EXISTS "deletedAt"`);
    await qr.query(`ALTER TABLE auth.users DROP COLUMN IF EXISTS "loginCount"`);
    await qr.query(`ALTER TABLE auth.users DROP COLUMN IF EXISTS "isActive"`);
  }
}
