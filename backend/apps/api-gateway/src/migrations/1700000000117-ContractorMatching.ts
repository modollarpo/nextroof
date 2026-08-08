import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Performance plumbing for verified local contractor matching.
 *
 * - GIST index on `contractors.contractors."geoPoint"` so the spatial
 *   proximity query (`ST_DWithin` + `ST_Distance`) can use an index instead
 *   of a full table scan.
 * - GIN indexes on the `trades` and `regionCodes` text arrays so the
 *   overlap filters (`&&`) used by the matching query stay fast as the
 *   marketplace grows.
 */
export class ContractorMatching1700000000117 implements MigrationInterface {
  name = 'ContractorMatching1700000000117';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contractors_geoPoint_gist"
      ON "contractors"."contractors" USING GIST ("geoPoint")
    `);
    await qr.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contractors_trades_gin"
      ON "contractors"."contractors" USING GIN ("trades")
    `);
    await qr.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contractors_regionCodes_gin"
      ON "contractors"."contractors" USING GIN ("regionCodes")
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP INDEX IF EXISTS "contractors"."IDX_contractors_geoPoint_gist"`);
    await qr.query(`DROP INDEX IF EXISTS "contractors"."IDX_contractors_trades_gin"`);
    await qr.query(`DROP INDEX IF EXISTS "contractors"."IDX_contractors_regionCodes_gin"`);
  }
}
