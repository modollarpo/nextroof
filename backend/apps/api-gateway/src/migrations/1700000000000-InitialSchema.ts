import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(qr: QueryRunner): Promise<void> {
    // ── Schemas ──────────────────────────────────────────────
    await qr.query(`CREATE SCHEMA IF NOT EXISTS auth`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS crm`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS properties`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS payments`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS tenancy`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS contracts`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS compliance`);
    await qr.query(`CREATE SCHEMA IF NOT EXISTS iot`);

    // ── Extensions ───────────────────────────────────────────
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "pg_trgm"`);
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "btree_gin"`);

    // ════════════════════════════════════════════════════════
    // AUTH SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.agencies (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name            TEXT NOT NULL,
        slug            TEXT UNIQUE NOT NULL,
        "logoUrl"       TEXT,
        status          TEXT NOT NULL DEFAULT 'active',
        plan            TEXT NOT NULL DEFAULT 'starter',
        website         TEXT,
        phone           TEXT,
        settings        JSONB NOT NULL DEFAULT '{}',
        "suspendedAt"   TIMESTAMPTZ,
        "suspendedBy"   UUID,
        "suspendReason" TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.users (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL REFERENCES auth.agencies(id) ON DELETE CASCADE,
        email           TEXT UNIQUE NOT NULL,
        "passwordHash"  TEXT NOT NULL DEFAULT '',
        role            TEXT NOT NULL DEFAULT 'agent',
        "firstName"     TEXT,
        "lastName"      TEXT,
        phone           TEXT,
        "avatarUrl"     TEXT,
        "googleId"      TEXT,
        status          TEXT NOT NULL DEFAULT 'active',
        "mfaEnabled"    BOOLEAN NOT NULL DEFAULT FALSE,
        "mfaSecret"     TEXT,
        "walletId"      UUID,
        "regionCode"    TEXT,
        "lastLoginAt"   TIMESTAMPTZ,
        "lastLoginIp"   TEXT,
        "fcmTokens"     TEXT[] NOT NULL DEFAULT '{}',
        preferences     JSONB NOT NULL DEFAULT '{}',
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_users_agency ON auth.users("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_users_email  ON auth.users(email)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.refresh_tokens (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId"    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
        token       TEXT UNIQUE NOT NULL,
        jti         TEXT UNIQUE NOT NULL,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "revokedAt" TIMESTAMPTZ,
        "ipAddress" TEXT,
        "userAgent" TEXT,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_rt_user ON auth.refresh_tokens("userId")`);

    // ════════════════════════════════════════════════════════
    // PROPERTIES SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS properties.properties (
        id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"          UUID NOT NULL,
        "agentId"           UUID,
        "listingType"       TEXT NOT NULL DEFAULT 'rent',
        "propertyType"      TEXT NOT NULL DEFAULT 'flat',
        status              TEXT NOT NULL DEFAULT 'draft',
        title               TEXT,
        description         TEXT,
        "addressLine1"      TEXT,
        "addressLine2"      TEXT,
        city                TEXT,
        county              TEXT,
        postcode            TEXT,
        country             TEXT NOT NULL DEFAULT 'GB',
        "regionCode"        TEXT NOT NULL DEFAULT 'GB',
        lat                 NUMERIC(10,7),
        lng                 NUMERIC(10,7),
        bedrooms            SMALLINT NOT NULL DEFAULT 0,
        bathrooms           SMALLINT NOT NULL DEFAULT 0,
        "receptionRooms"    SMALLINT NOT NULL DEFAULT 0,
        "floorAreaSqm"      NUMERIC(8,2),
        price               NUMERIC(12,2),
        "rentAmount"        NUMERIC(10,2),
        "rentFrequency"     TEXT NOT NULL DEFAULT 'monthly',
        "depositAmount"     NUMERIC(10,2),
        currency            TEXT NOT NULL DEFAULT 'GBP',
        "epcRating"         TEXT,
        "councilTaxBand"    TEXT,
        features            TEXT[] NOT NULL DEFAULT '{}',
        photos              JSONB NOT NULL DEFAULT '[]',
        "floorplans"        JSONB NOT NULL DEFAULT '[]',
        "virtualTourUrl"    TEXT,
        "altoRef"           TEXT,
        "rightmoveId"       TEXT,
        "zooplaPropId"      TEXT,
        "publishedAt"       TIMESTAMPTZ,
        "viewCount"         INTEGER NOT NULL DEFAULT 0,
        "enquiryCount"      INTEGER NOT NULL DEFAULT 0,
        "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_prop_agency   ON properties.properties("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_prop_postcode ON properties.properties(postcode)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_prop_status   ON properties.properties(status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_prop_type     ON properties.properties("listingType", "propertyType")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_prop_coords   ON properties.properties(lat, lng) WHERE lat IS NOT NULL`);

    // ════════════════════════════════════════════════════════
    // CRM SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.leads (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "assignedTo"    UUID,
        "firstName"     TEXT NOT NULL,
        "lastName"      TEXT NOT NULL,
        email           TEXT NOT NULL,
        phone           TEXT,
        source          TEXT NOT NULL DEFAULT 'portal',
        intent          TEXT NOT NULL DEFAULT 'rent',
        stage           TEXT NOT NULL DEFAULT 'new',
        score           SMALLINT NOT NULL DEFAULT 50,
        "scoreTier"     TEXT NOT NULL DEFAULT 'warm',
        budget          JSONB NOT NULL DEFAULT '{}',
        requirements    JSONB NOT NULL DEFAULT '{}',
        "kycStatus"     TEXT NOT NULL DEFAULT 'pending',
        "kycTier"       SMALLINT NOT NULL DEFAULT 0,
        notes           TEXT,
        tags            TEXT[] NOT NULL DEFAULT '{}',
        "convertedAt"   TIMESTAMPTZ,
        "convertedToId" UUID,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_leads_agency ON crm.leads("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_leads_stage  ON crm.leads(stage)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_leads_email  ON crm.leads(email)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.viewings (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "propertyId"    UUID NOT NULL,
        "leadId"        UUID,
        "clientId"      UUID,
        "agentId"       UUID NOT NULL,
        "scheduledAt"   TIMESTAMPTZ NOT NULL,
        duration        SMALLINT NOT NULL DEFAULT 30,
        status          TEXT NOT NULL DEFAULT 'scheduled',
        type            TEXT NOT NULL DEFAULT 'in_person',
        notes           TEXT,
        feedback        TEXT,
        "cancelledAt"   TIMESTAMPTZ,
        "cancelReason"  TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_viewings_agency    ON crm.viewings("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_viewings_scheduled ON crm.viewings("scheduledAt")`);

    // ════════════════════════════════════════════════════════
    // PAYMENTS SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS payments.wallets (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "ownerId"       UUID NOT NULL,
        "ownerType"     TEXT NOT NULL DEFAULT 'user',
        "agencyId"      UUID NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'GBP',
        balance         NUMERIC(14,2) NOT NULL DEFAULT 0,
        "frozenBalance" NUMERIC(14,2) NOT NULL DEFAULT 0,
        status          TEXT NOT NULL DEFAULT 'active',
        "pspCustomerId" TEXT,
        "bankAccountId" TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_owner ON payments.wallets("ownerId", currency)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS payments.transactions (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "walletId"      UUID NOT NULL REFERENCES payments.wallets(id),
        "propertyId"    UUID,
        "tenancyId"     UUID,
        type            TEXT NOT NULL,
        direction       TEXT NOT NULL DEFAULT 'debit',
        amount          NUMERIC(14,2) NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'GBP',
        status          TEXT NOT NULL DEFAULT 'pending',
        psp             TEXT,
        "pspRef"        TEXT,
        reference       TEXT,
        description     TEXT,
        metadata        JSONB NOT NULL DEFAULT '{}',
        "settledAt"     TIMESTAMPTZ,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tx_wallet  ON payments.transactions("walletId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tx_agency  ON payments.transactions("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tx_created ON payments.transactions("createdAt" DESC)`);

    // ════════════════════════════════════════════════════════
    // TENANCY SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS tenancy.tenancies (
        id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"          UUID NOT NULL,
        "propertyId"        UUID NOT NULL,
        "agentId"           UUID NOT NULL,
        "landlordId"        UUID,
        status              TEXT NOT NULL DEFAULT 'draft',
        "tenancyType"       TEXT NOT NULL DEFAULT 'ast',
        "startDate"         DATE NOT NULL,
        "endDate"           DATE,
        "rentAmount"        NUMERIC(10,2) NOT NULL,
        "rentFrequency"     TEXT NOT NULL DEFAULT 'monthly',
        "depositAmount"     NUMERIC(10,2),
        "depositScheme"     TEXT,
        "depositRef"        TEXT,
        currency            TEXT NOT NULL DEFAULT 'GBP',
        "contractId"        UUID,
        "noticePeriodDays"  SMALLINT NOT NULL DEFAULT 56,
        "breakClauseDate"   DATE,
        "renewedFrom"       UUID,
        "arrearsBalance"    NUMERIC(10,2) NOT NULL DEFAULT 0,
        "arrearsDays"       SMALLINT NOT NULL DEFAULT 0,
        "openBankingDataUsed" BOOLEAN NOT NULL DEFAULT FALSE,
        notes               TEXT,
        "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ten_agency   ON tenancy.tenancies("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ten_property ON tenancy.tenancies("propertyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ten_status   ON tenancy.tenancies(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS tenancy.tenancy_tenants (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenancyId" UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
        "userId"    UUID NOT NULL,
        "agencyId"  UUID NOT NULL,
        status      TEXT NOT NULL DEFAULT 'active',
        "isPrimary" BOOLEAN NOT NULL DEFAULT TRUE,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tt_tenancy ON tenancy.tenancy_tenants("tenancyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tt_user    ON tenancy.tenancy_tenants("userId")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS tenancy.rent_schedule (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "tenancyId"     UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
        "agencyId"      UUID NOT NULL,
        "propertyId"    UUID NOT NULL,
        "dueDate"       DATE NOT NULL,
        amount          NUMERIC(10,2) NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'GBP',
        status          TEXT NOT NULL DEFAULT 'pending',
        "paidAt"        TIMESTAMPTZ,
        "transactionId" UUID,
        "lateFeesApplied" BOOLEAN NOT NULL DEFAULT FALSE,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_rs_tenancy ON tenancy.rent_schedule("tenancyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_rs_due     ON tenancy.rent_schedule("dueDate") WHERE status = 'pending'`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS tenancy.maintenance_requests (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "tenancyId"     UUID,
        "propertyId"    UUID NOT NULL,
        "reportedByTenantId" UUID,
        "assignedContractorId" UUID,
        "assignedJobId" UUID,
        title           TEXT NOT NULL,
        description     TEXT,
        category        TEXT NOT NULL DEFAULT 'other',
        priority        TEXT NOT NULL DEFAULT 'routine',
        urgency         TEXT NOT NULL DEFAULT 'routine',
        status          TEXT NOT NULL DEFAULT 'open',
        reference       TEXT,
        "quotedAmount"  NUMERIC(10,2),
        "actualAmount"  NUMERIC(10,2),
        photos          TEXT[] NOT NULL DEFAULT '{}',
        "completedAt"   TIMESTAMPTZ,
        "resolvedAt"    TIMESTAMPTZ,
        notes           TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_mr_agency   ON tenancy.maintenance_requests("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_mr_tenancy  ON tenancy.maintenance_requests("tenancyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_mr_status   ON tenancy.maintenance_requests(status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_mr_priority ON tenancy.maintenance_requests(priority) WHERE status = 'open'`);

    // ════════════════════════════════════════════════════════
    // CONTRACTS SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS contracts.contracts (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "tenancyId"     UUID,
        "propertyId"    UUID,
        type            TEXT NOT NULL DEFAULT 'ast',
        jurisdiction    TEXT NOT NULL DEFAULT 'GB',
        status          TEXT NOT NULL DEFAULT 'draft',
        title           TEXT,
        "rentAmount"    NUMERIC(10,2),
        "depositAmount" NUMERIC(10,2),
        "startDate"     DATE,
        "endDate"       DATE,
        "noticePeriod"  SMALLINT,
        "breakClause"   BOOLEAN NOT NULL DEFAULT FALSE,
        "breakClauseDate" DATE,
        "specialClauses" JSONB NOT NULL DEFAULT '[]',
        "documentHash"  TEXT,
        "ipfsCid"       TEXT,
        "blockchainTxHash" TEXT,
        "blockchainTokenId" TEXT,
        "executedAt"    TIMESTAMPTZ,
        "voidedAt"      TIMESTAMPTZ,
        "voidReason"    TEXT,
        "pdfUrl"        TEXT,
        metadata        JSONB NOT NULL DEFAULT '{}',
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_con_agency  ON contracts.contracts("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_con_status  ON contracts.contracts(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS contracts.signatures (
        id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "contractId"  UUID NOT NULL REFERENCES contracts.contracts(id) ON DELETE CASCADE,
        "signerId"    UUID NOT NULL,
        role          TEXT NOT NULL,
        "signedAt"    TIMESTAMPTZ,
        "ipAddress"   TEXT,
        "signatureHash" TEXT,
        "walletAddress" TEXT,
        status        TEXT NOT NULL DEFAULT 'pending'
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_sig_contract ON contracts.signatures("contractId")`);

    // ════════════════════════════════════════════════════════
    // COMPLIANCE SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS compliance.checks (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "entityId"      UUID NOT NULL,
        "entityType"    TEXT NOT NULL,
        "checkType"     TEXT NOT NULL,
        status          TEXT NOT NULL DEFAULT 'pending',
        result          JSONB NOT NULL DEFAULT '{}',
        "expiresAt"     TIMESTAMPTZ,
        "performedAt"   TIMESTAMPTZ,
        "performedBy"   UUID,
        notes           TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_comp_agency ON compliance.checks("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_comp_entity ON compliance.checks("entityId", "entityType")`);

    // ════════════════════════════════════════════════════════
    // IOT SCHEMA
    // ════════════════════════════════════════════════════════
    await qr.query(`
      CREATE TABLE IF NOT EXISTS iot.devices (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "deviceId"      TEXT UNIQUE NOT NULL,
        "propertyId"    UUID NOT NULL,
        "agencyId"      UUID NOT NULL,
        "deviceType"    TEXT NOT NULL,
        manufacturer    TEXT,
        model           TEXT,
        "firmwareVersion" TEXT,
        protocol        TEXT NOT NULL DEFAULT 'mqtt',
        location        TEXT,
        status          TEXT NOT NULL DEFAULT 'online',
        "lastSeenAt"    TIMESTAMPTZ,
        "lastReadingAt" TIMESTAMPTZ,
        "batteryPct"    SMALLINT,
        "signalStrength" SMALLINT,
        config          JSONB NOT NULL DEFAULT '{}',
        "commissionedBy" UUID,
        "installedAt"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS iot.telemetry (
        id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "deviceId"  TEXT NOT NULL,
        "propertyId" UUID NOT NULL,
        ts          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        metric      TEXT NOT NULL,
        value       NUMERIC(14,4) NOT NULL,
        unit        TEXT NOT NULL,
        quality     SMALLINT DEFAULT 100,
        metadata    JSONB
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_telemetry_device ON iot.telemetry("deviceId", ts DESC)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_telemetry_metric ON iot.telemetry(metric, ts DESC)`);

    // Hypertable for time-series if TimescaleDB is available (graceful fallback)
    const hasHypertable = await qr.query(
      `SELECT EXISTS(SELECT 1 FROM pg_proc WHERE proname = 'create_hypertable') AS ok`,
    );
    if (hasHypertable[0]?.ok) {
      try {
        await qr.query(`SELECT create_hypertable('iot.telemetry', 'ts', if_not_exists => TRUE)`);
      } catch (_e) {
        // TimescaleDB not available — standard PostgreSQL index-based partitioning is fine
      }
    }
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP SCHEMA IF EXISTS iot CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS compliance CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS contracts CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS tenancy CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS payments CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS properties CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS crm CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS auth CASCADE`);
  }
}
// ── appended in v2 migration pass ──────────────────────────

// Run this as a second migration file: 1700000000001-ExtendedSchema.ts
