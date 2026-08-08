import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Resolve the `payments.ledger_entries` dual-entity collision.
 *
 * Two distinct domains were mapped to the same table:
 *   - `LedgerEntry` (payments/payments.entities.ts)  -> wallet double-entry ledger
 *   - `ClientLedgerEntry` (client-accounting/...)    -> client accounting ledger
 *
 * The entity has been moved to its own table `payments.client_ledger_entries`,
 * consistent with its siblings (`client_ledgers`, `client_statements`). The
 * existing `payments.ledger_entries` table (created by SchemaReconcile, wallet
 * shape) is untouched.
 */
export class ClientLedgerEntries1700000000114 implements MigrationInterface {
  name = 'ClientLedgerEntries1700000000114';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE "payments"."client_ledger_entries" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "ledgerId" character varying NOT NULL,
        "type" character varying NOT NULL,
        "category" character varying NOT NULL,
        "reference" character varying,
        "description" character varying,
        "amount" numeric(18,6) NOT NULL,
        "currency" character varying(3) NOT NULL,
        "balanceAfter" numeric(18,6) NOT NULL,
        "propertyId" character varying,
        "tenancyId" character varying,
        "invoiceId" character varying,
        "createdBy" character varying,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_client_ledger_entries" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_a6e3f633d05e5f05cf1c44c441" ON "payments"."client_ledger_entries" ("ledgerId", "createdAt")
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      DROP TABLE IF EXISTS payments.client_ledger_entries CASCADE
    `);
  }
}
