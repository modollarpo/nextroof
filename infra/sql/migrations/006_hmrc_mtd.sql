-- ============================================================
-- Migration 006: HMRC MTD Integration
--   1. hmrc_tokens       — OAuth token storage for HMRC
--   2. mtd_vat_returns    — new columns for HMRC response tracking
-- Depends on: 001–005
-- ============================================================

BEGIN;

-- ── 1. HMRC OAuth tokens ────────────────────────────────────
CREATE TABLE IF NOT EXISTS compliance.hmrc_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "agencyId" VARCHAR NOT NULL,
  "userId" VARCHAR NOT NULL,
  "accessToken" TEXT NOT NULL,
  "refreshToken" TEXT NOT NULL,
  "expiresAt" TIMESTAMP NOT NULL,
  scope VARCHAR,
  environment VARCHAR NOT NULL DEFAULT 'sandbox',
  "hmrcUserId" VARCHAR,
  "agentRef" VARCHAR,
  "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE ("agencyId", "userId")
);

CREATE INDEX IF NOT EXISTS idx_hmrc_tokens_agency_user
  ON compliance.hmrc_tokens ("agencyId", "userId");

-- ── 2. New columns on mtd_vat_returns ───────────────────────
ALTER TABLE compliance.mtd_vat_returns
  ADD COLUMN IF NOT EXISTS "hmrcSubmissionId" VARCHAR,
  ADD COLUMN IF NOT EXISTS "hmrcStatus" VARCHAR,
  ADD COLUMN IF NOT EXISTS "hmrcProcessedAt" TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "correlationId" VARCHAR,
  ADD COLUMN IF NOT EXISTS "vrn" VARCHAR,
  ADD COLUMN IF NOT EXISTS "hmrcResponse" JSONB;

-- ── 3. Update existing status values ────────────────────────
-- The old code used 'submitted' for both draft→submitted and HMRC acceptance.
-- Now 'submitted' means sent to HMRC, 'accepted' means HMRC accepted.
-- Update any old 'submitted' rows to clarify they were local-only.
UPDATE compliance.mtd_vat_returns
  SET "hmrcStatus" = 'local_only'
  WHERE status = 'submitted' AND "hmrcStatus" IS NULL;

COMMIT;
