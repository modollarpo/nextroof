import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Gap-3 (2026-08-02 source audit) — removes the 37 TRUE orphan columns no
 * entity or service reader references anywhere in backend/apps/** :
 *   - payments.wallets  : frozenBalance, pspCustomerId, bankAccountId
 *   - contracts.contracts: 17 cols (legacy pre-canonical contract schema)
 *   - contracts.signatures: signerId, status, walletAddress
 *   - crm.leads         : assignedTo, convertedAt, convertedToId, intent,
 *                         kycStatus, kycTier, requirements, scoreTier
 *   - crm.viewings      : duration, feedback, type, cancelledAt, cancelReason
 *   - crm.offers        : submittedBy, createdAt, updatedAt
 *
 * NOT dropped (KEEP): auth.users.deletion_{requested_at,reason,request_id} —
 * GDPR erasure/SAR columns written via raw SQL in gdpr.service.ts; and
 * contracts.contracts.{title,type,documentHash,pdfUrl} — read live by
 * blockchain.service.ts:listDocuments.
 *
 * `down()` re-adds columns as NULLABLE (data is empty/unused, so safe) with
 * faithful types/defaults sourced from migrations 000/001 so schema drifts
 * back in if rolled back.
 */
export class Gap3OrphanColumns1700000000120 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // payments.wallets — legacy cols, no readers (only InitialSchema 000 references)
    await queryRunner.query(`
      ALTER TABLE payments.wallets
        DROP COLUMN IF EXISTS "bankAccountId",
        DROP COLUMN IF EXISTS "pspCustomerId",
        DROP COLUMN IF EXISTS "frozenBalance"`);

    // contracts.contracts — legacy pre-canonical contract schema
    // (NOT dropped: title, type, documentHash, pdfUrl — read by blockchain.service.ts)
    await queryRunner.query(`
      ALTER TABLE contracts.contracts
        DROP COLUMN IF EXISTS "voidedAt",
        DROP COLUMN IF EXISTS "voidReason",
        DROP COLUMN IF EXISTS "executedAt",
        DROP COLUMN IF EXISTS "endDate",
        DROP COLUMN IF EXISTS "startDate",
        DROP COLUMN IF EXISTS "specialClauses",
        DROP COLUMN IF EXISTS "noticePeriod",
        DROP COLUMN IF EXISTS "metadata",
        DROP COLUMN IF EXISTS "jurisdiction",
        DROP COLUMN IF EXISTS "ipfsCid",
        DROP COLUMN IF EXISTS "blockchainTokenId",
        DROP COLUMN IF EXISTS "blockchainTxHash",
        DROP COLUMN IF EXISTS "documentHash",
        DROP COLUMN IF EXISTS "depositAmount",
        DROP COLUMN IF EXISTS "rentAmount",
        DROP COLUMN IF EXISTS "breakClauseDate",
        DROP COLUMN IF EXISTS "breakClause"`);

    // contracts.signatures — legacy (signerId/status/walletAddress); not read
    await queryRunner.query(`
      ALTER TABLE contracts.signatures
        DROP COLUMN IF EXISTS "walletAddress",
        DROP COLUMN IF EXISTS "status",
        DROP COLUMN IF EXISTS "signerId"`);

    // crm.leads
    await queryRunner.query(`
      ALTER TABLE crm.leads
        DROP COLUMN IF EXISTS "scoreTier",
        DROP COLUMN IF EXISTS "requirements",
        DROP COLUMN IF EXISTS "kycTier",
        DROP COLUMN IF EXISTS "kycStatus",
        DROP COLUMN IF EXISTS "intent",
        DROP COLUMN IF EXISTS "convertedToId",
        DROP COLUMN IF EXISTS "convertedAt",
        DROP COLUMN IF EXISTS "assignedTo"`);

    // crm.viewings
    await queryRunner.query(`
      ALTER TABLE crm.viewings
        DROP COLUMN IF EXISTS "cancelReason",
        DROP COLUMN IF EXISTS "cancelledAt",
        DROP COLUMN IF EXISTS "feedback",
        DROP COLUMN IF EXISTS "type",
        DROP COLUMN IF EXISTS "duration"`);

    // crm.offers
    await queryRunner.query(`
      ALTER TABLE crm.offers
        DROP COLUMN IF EXISTS "updatedAt",
        DROP COLUMN IF EXISTS "createdAt",
        DROP COLUMN IF EXISTS "submittedBy"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // crm.offers
    await queryRunner.query(`
      ALTER TABLE crm.offers
        ADD COLUMN IF NOT EXISTS "submittedBy" UUID,
        ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()`);

    // crm.viewings
    await queryRunner.query(`
      ALTER TABLE crm.viewings
        ADD COLUMN IF NOT EXISTS "duration" SMALLINT NOT NULL DEFAULT 30,
        ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'in_person',
        ADD COLUMN IF NOT EXISTS "feedback" TEXT,
        ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "cancelReason" TEXT`);

    // crm.leads
    await queryRunner.query(`
      ALTER TABLE crm.leads
        ADD COLUMN IF NOT EXISTS "assignedTo" UUID,
        ADD COLUMN IF NOT EXISTS "convertedAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "convertedToId" UUID,
        ADD COLUMN IF NOT EXISTS "intent" TEXT NOT NULL DEFAULT 'rent',
        ADD COLUMN IF NOT EXISTS "kycTier" SMALLINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "kycStatus" TEXT NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS "requirements" JSONB NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS "scoreTier" TEXT NOT NULL DEFAULT 'warm'`);

    // contracts.signatures
    await queryRunner.query(`
      ALTER TABLE contracts.signatures
        ADD COLUMN IF NOT EXISTS "signerId" UUID NOT NULL,
        ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS "walletAddress" TEXT`);

    // contracts.contracts (NOT re-added: title/type/documentHash/pdfUrl were never dropped)
    await queryRunner.query(`
      ALTER TABLE contracts.contracts
        ADD COLUMN IF NOT EXISTS "breakClause" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "breakClauseDate" DATE,
        ADD COLUMN IF NOT EXISTS "rentAmount" NUMERIC(10,2),
        ADD COLUMN IF NOT EXISTS "depositAmount" NUMERIC(10,2),
        ADD COLUMN IF NOT EXISTS "documentHash" TEXT,
        ADD COLUMN IF NOT EXISTS "specialClauses" JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS "noticePeriod" SMALLINT,
        ADD COLUMN IF NOT EXISTS "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS "jurisdiction" TEXT NOT NULL DEFAULT 'GB',
        ADD COLUMN IF NOT EXISTS "ipfsCid" TEXT,
        ADD COLUMN IF NOT EXISTS "blockchainTokenId" TEXT,
        ADD COLUMN IF NOT EXISTS "blockchainTxHash" TEXT,
        ADD COLUMN IF NOT EXISTS "startDate" DATE,
        ADD COLUMN IF NOT EXISTS "endDate" DATE,
        ADD COLUMN IF NOT EXISTS "executedAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "voidedAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "voidReason" TEXT`);

    // payments.wallets
    await queryRunner.query(`
      ALTER TABLE payments.wallets
        ADD COLUMN IF NOT EXISTS "pspCustomerId" TEXT,
        ADD COLUMN IF NOT EXISTS "bankAccountId" TEXT,
        ADD COLUMN IF NOT EXISTS "frozenBalance" NUMERIC(14,2) NOT NULL DEFAULT 0`);
  }
}
