import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds property-detail fields the public portal detail page renders:
 *   - tenure (freehold/leasehold)
 *   - serviceCharge, groundRent (numeric, for the Key Facts grid)
 *   - documents (jsonb array of { id, name, url })
 *   - completionDate / completionYear / unitsAvailable / developer
 *     (used by the New Homes listing + detail pages)
 * All idempotent ADD COLUMN IF NOT EXISTS so re-runs are safe.
 */
export class PropertyDetailFields1700000000124 implements MigrationInterface {
  name = 'PropertyDetailFields1700000000124';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE properties.properties
        ADD COLUMN IF NOT EXISTS "tenure"            TEXT,
        ADD COLUMN IF NOT EXISTS "serviceCharge"     NUMERIC(12,2),
        ADD COLUMN IF NOT EXISTS "groundRent"        NUMERIC(12,2),
        ADD COLUMN IF NOT EXISTS "documents"         jsonb NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS "completionDate"    TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "completionYear"    SMALLINT,
        ADD COLUMN IF NOT EXISTS "unitsAvailable"    SMALLINT,
        ADD COLUMN IF NOT EXISTS "developer"         TEXT;
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE properties.properties
        DROP COLUMN IF EXISTS "tenure",
        DROP COLUMN IF EXISTS "serviceCharge",
        DROP COLUMN IF EXISTS "groundRent",
        DROP COLUMN IF EXISTS "documents",
        DROP COLUMN IF EXISTS "completionDate",
        DROP COLUMN IF EXISTS "completionYear",
        DROP COLUMN IF EXISTS "unitsAvailable",
        DROP COLUMN IF EXISTS "developer";
    `);
  }
}
