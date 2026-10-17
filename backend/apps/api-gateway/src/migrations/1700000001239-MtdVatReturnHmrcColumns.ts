import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * nextroof — MtdVatReturn HMRC columns
 *
 * The `MtdVatReturn` entity declares HMRC submission fields that were never
 * added by SchemaReconcile (1700000000113) to compliance.mtd_vat_returns,
 * causing repeated `column MtdVatReturn.hmrcSubmissionId does not exist`
 * QueryFailedErrors whenever a VAT return is read or submitted. Additive only.
 */
export class MtdVatReturnHmrcColumns1700000001239 implements MigrationInterface {
  name = 'MtdVatReturnHmrcColumns1700000001239';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE "compliance"."mtd_vat_returns"
        ADD COLUMN IF NOT EXISTS "hmrcSubmissionId" character varying,
        ADD COLUMN IF NOT EXISTS "hmrcStatus"       character varying,
        ADD COLUMN IF NOT EXISTS "hmrcProcessedAt"  TIMESTAMP,
        ADD COLUMN IF NOT EXISTS "correlationId"    character varying,
        ADD COLUMN IF NOT EXISTS "vrn"              character varying,
        ADD COLUMN IF NOT EXISTS "hmrcResponse"     jsonb
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE "compliance"."mtd_vat_returns"
        DROP COLUMN IF EXISTS "hmrcSubmissionId",
        DROP COLUMN IF EXISTS "hmrcStatus",
        DROP COLUMN IF EXISTS "hmrcProcessedAt",
        DROP COLUMN IF EXISTS "correlationId",
        DROP COLUMN IF EXISTS "vrn",
        DROP COLUMN IF EXISTS "hmrcResponse"
    `);
  }
}
