import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Create the final deferred table: `contractors.contractors`.
 *
 * Deferred from SchemaReconcile (1700000000113) because PostGIS was not
 * installed and `geoPoint geometry(Point,4326)` requires the extension.
 * PostGIS 3.6.2 is now available; this also adds the FK from
 * `contractors.jobs.contractorId` that was skipped alongside the table.
 */
export class ContractorsSchema1700000000115 implements MigrationInterface {
  name = 'ContractorsSchema1700000000115';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE "contractors"."contractors" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "userId" character varying NOT NULL,
        "walletId" character varying,
        "businessName" character varying NOT NULL,
        "trades" text array NOT NULL DEFAULT '{}',
        "regionCodes" text array NOT NULL DEFAULT '{}',
        "phone" character varying NOT NULL,
        "email" character varying NOT NULL,
        "addressLine1" character varying,
        "city" character varying,
        "postcode" character varying,
        "countryCode" character varying(2),
        "geoPoint" geometry(Point,4326),
        "status" character varying NOT NULL DEFAULT 'pending_verification',
        "rating" numeric(3,2),
        "ratingCount" integer NOT NULL DEFAULT '0',
        "jobsCompleted" integer NOT NULL DEFAULT '0',
        "hourlyRate" numeric(5,2),
        "currency" character varying(3),
        "insuranceRef" character varying,
        "insuranceExpiry" TIMESTAMP,
        "bio" text,
        "verifiedAt" TIMESTAMP,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_20f0a65703cf761f6d93dd8ca14" UNIQUE ("userId"),
        CONSTRAINT "PK_6dbfde8813cdc4c4689f1e1e503" PRIMARY KEY ("id")
      )
    `);
    await qr.query(`
      ALTER TABLE "contractors"."jobs" ADD CONSTRAINT "FK_a8a5179162d67741a165bdbd5dc" FOREIGN KEY ("contractorId") REFERENCES "contractors"."contractors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE "contractors"."jobs" DROP CONSTRAINT IF EXISTS "FK_a8a5179162d67741a165bdbd5dc"
    `);
    await qr.query(`
      DROP TABLE IF EXISTS contractors.contractors CASCADE
    `);
  }
}
