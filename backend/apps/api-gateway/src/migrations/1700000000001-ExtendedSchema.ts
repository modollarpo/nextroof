import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendedSchema1700000000001 implements MigrationInterface {
  name = 'ExtendedSchema1700000000001';

  public async up(qr: QueryRunner): Promise<void> {

    // ── Developer module ──────────────────────────────────
    await qr.query(`CREATE SCHEMA IF NOT EXISTS developer`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS developer.projects (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "developerId"   UUID NOT NULL,
        name            TEXT NOT NULL,
        slug            TEXT UNIQUE NOT NULL,
        description     TEXT,
        status          TEXT NOT NULL DEFAULT 'planning',
        type            TEXT NOT NULL DEFAULT 'residential',
        location        TEXT,
        city            TEXT,
        country         TEXT NOT NULL DEFAULT 'GB',
        lat             NUMERIC(10,7),
        lng             NUMERIC(10,7),
        "totalUnits"    INTEGER NOT NULL DEFAULT 0,
        "completionDate" DATE,
        "launchDate"    DATE,
        "minPrice"      NUMERIC(12,2),
        "maxPrice"      NUMERIC(12,2),
        currency        TEXT NOT NULL DEFAULT 'GBP',
        "brochureUrl"   TEXT,
        photos          JSONB NOT NULL DEFAULT '[]',
        amenities       TEXT[] NOT NULL DEFAULT '{}',
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_proj_agency ON developer.projects("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_proj_status ON developer.projects(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS developer.units (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "projectId"     UUID NOT NULL REFERENCES developer.projects(id) ON DELETE CASCADE,
        "agencyId"      UUID NOT NULL,
        "unitNumber"    TEXT NOT NULL,
        type            TEXT NOT NULL DEFAULT 'apartment',
        floor           SMALLINT,
        bedrooms        SMALLINT NOT NULL DEFAULT 1,
        bathrooms       SMALLINT NOT NULL DEFAULT 1,
        "floorAreaSqm"  NUMERIC(8,2),
        price           NUMERIC(12,2) NOT NULL,
        currency        TEXT NOT NULL DEFAULT 'GBP',
        status          TEXT NOT NULL DEFAULT 'available',
        "reservedBy"    UUID,
        "reservedAt"    TIMESTAMPTZ,
        "soldAt"        TIMESTAMPTZ,
        "buyerId"       UUID,
        "completionDate" DATE,
        features        TEXT[] NOT NULL DEFAULT '{}',
        floorplan       TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_unit_project ON developer.units("projectId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_unit_status  ON developer.units(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS developer.sales_pipeline (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "unitId"        UUID NOT NULL REFERENCES developer.units(id),
        "projectId"     UUID NOT NULL,
        "agencyId"      UUID NOT NULL,
        "buyerId"       UUID NOT NULL,
        "agentId"       UUID,
        stage           TEXT NOT NULL DEFAULT 'enquiry',
        "offerAmount"   NUMERIC(12,2),
        "depositPaid"   BOOLEAN NOT NULL DEFAULT FALSE,
        "depositAmount" NUMERIC(12,2),
        "exchangeDate"  DATE,
        "completionDate" DATE,
        notes           TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS tenancy.applications (
        id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"          UUID NOT NULL,
        "propertyId"        UUID NOT NULL,
        "applicantId"       UUID NOT NULL,
        "leadId"            UUID,
        status              TEXT NOT NULL DEFAULT 'submitted',
        "screeningStatus"   TEXT NOT NULL DEFAULT 'pending',
        "screeningScore"    SMALLINT,
        "screeningReport"   JSONB NOT NULL DEFAULT '{}',
        "affordabilityPass" BOOLEAN,
        "creditScore"       SMALLINT,
        "referenceStatus"   TEXT NOT NULL DEFAULT 'pending',
        "identityVerified"  BOOLEAN NOT NULL DEFAULT FALSE,
        "rightToRentPass"   BOOLEAN,
        notes               TEXT,
        "submittedAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "decidedAt"         TIMESTAMPTZ,
        "decidedBy"         UUID,
        "decisionReason"    TEXT,
        "createdAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"         TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_app_agency   ON tenancy.applications("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_app_property ON tenancy.applications("propertyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_app_status   ON tenancy.applications(status)`);

    await qr.query(`CREATE SCHEMA IF NOT EXISTS ai`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS ai.agent_logs (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID,
        "agentName"     TEXT NOT NULL,
        "entityType"    TEXT,
        "entityId"      UUID,
        "inputSummary"  TEXT,
        "outputSummary" TEXT,
        "modelUsed"     TEXT NOT NULL DEFAULT 'claude-sonnet-4-5',
        "tokensIn"      INTEGER,
        "tokensOut"     INTEGER,
        "latencyMs"     INTEGER,
        success         BOOLEAN NOT NULL DEFAULT TRUE,
        "errorMessage"  TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_agent   ON ai.agent_logs("agentName")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_entity  ON ai.agent_logs("entityId") WHERE "entityId" IS NOT NULL`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_created ON ai.agent_logs("createdAt" DESC)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS ai.predictions (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID,
        "entityType"    TEXT NOT NULL,
        "entityId"      UUID NOT NULL,
        "predictionType" TEXT NOT NULL,
        score           NUMERIC(5,4),
        band            TEXT,
        factors         JSONB NOT NULL DEFAULT '[]',
        recommendation  TEXT,
        "modelVersion"  TEXT NOT NULL DEFAULT '1.0.0',
        "expiresAt"     TIMESTAMPTZ,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_pred_entity ON ai.predictions("entityId", "predictionType")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS ai.recommendations (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId"        UUID NOT NULL,
        "agencyId"      UUID,
        type            TEXT NOT NULL,
        "itemType"      TEXT NOT NULL,
        "itemId"        UUID NOT NULL,
        score           NUMERIC(5,4),
        reason          TEXT,
        shown           BOOLEAN NOT NULL DEFAULT FALSE,
        clicked         BOOLEAN NOT NULL DEFAULT FALSE,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_rec_user ON ai.recommendations("userId")`);

    await qr.query(`CREATE SCHEMA IF NOT EXISTS marketplace`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS marketplace.services (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "contractorId"  UUID NOT NULL,
        "agencyId"      UUID,
        name            TEXT NOT NULL,
        description     TEXT,
        category        TEXT NOT NULL,
        "subCategory"   TEXT,
        "priceType"     TEXT NOT NULL DEFAULT 'fixed',
        "fixedPrice"    NUMERIC(10,2),
        "hourlyRate"    NUMERIC(8,2),
        currency        TEXT NOT NULL DEFAULT 'GBP',
        "leadTime"      TEXT,
        "takeRate"      NUMERIC(4,3) NOT NULL DEFAULT 0.12,
        "leadFee"       NUMERIC(8,2),
        "preferredBadge" BOOLEAN NOT NULL DEFAULT FALSE,
        active          BOOLEAN NOT NULL DEFAULT TRUE,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_svc_contractor ON marketplace.services("contractorId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_svc_category   ON marketplace.services(category)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS properties.boosted_listings (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "propertyId"    UUID NOT NULL,
        "agencyId"      UUID NOT NULL,
        "boostType"     TEXT NOT NULL DEFAULT 'featured',
        "startDate"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "endDate"       TIMESTAMPTZ NOT NULL,
        "dailyBudget"   NUMERIC(8,2),
        "totalSpend"    NUMERIC(10,2) NOT NULL DEFAULT 0,
        "impressions"   INTEGER NOT NULL DEFAULT 0,
        "clicks"        INTEGER NOT NULL DEFAULT 0,
        status          TEXT NOT NULL DEFAULT 'active',
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_boost_property ON properties.boosted_listings("propertyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_boost_active   ON properties.boosted_listings(status, "endDate")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.audit_log (
        id              BIGSERIAL PRIMARY KEY,
        "agencyId"      UUID,
        "userId"        UUID,
        action          TEXT NOT NULL,
        "entityType"    TEXT,
        "entityId"      TEXT,
        "oldValues"     JSONB,
        "newValues"     JSONB,
        "ipAddress"     TEXT,
        "userAgent"     TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_user   ON auth.audit_log("userId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_entity ON auth.audit_log("entityType", "entityId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_ts     ON auth.audit_log("createdAt" DESC)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.notification_log (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId"        UUID NOT NULL,
        "agencyId"      UUID,
        type            TEXT NOT NULL,
        channel         TEXT NOT NULL,
        subject         TEXT,
        body            TEXT,
        status          TEXT NOT NULL DEFAULT 'sent',
        "externalId"    TEXT,
        "errorMessage"  TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_notif_user ON auth.notification_log("userId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_notif_ts   ON auth.notification_log("createdAt" DESC)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS payments.ltv_snapshots (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "agencyId"      UUID NOT NULL,
        "userId"        UUID NOT NULL,
        "userRole"      TEXT NOT NULL,
        "totalRevenue"  NUMERIC(14,2) NOT NULL DEFAULT 0,
        "totalCost"     NUMERIC(14,2) NOT NULL DEFAULT 0,
        "subscriptionRevenue" NUMERIC(14,2) NOT NULL DEFAULT 0,
        "transactionRevenue"  NUMERIC(14,2) NOT NULL DEFAULT 0,
        "commissionRevenue"   NUMERIC(14,2) NOT NULL DEFAULT 0,
        "snapshotDate"  DATE NOT NULL DEFAULT CURRENT_DATE,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_ltv_user_date ON payments.ltv_snapshots("userId", "snapshotDate")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.sync_queue (
        id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId"        UUID NOT NULL,
        "agencyId"      UUID,
        "deviceId"      TEXT,
        action          TEXT NOT NULL,
        payload         JSONB NOT NULL DEFAULT '{}',
        status          TEXT NOT NULL DEFAULT 'pending',
        attempts        SMALLINT NOT NULL DEFAULT 0,
        "processedAt"   TIMESTAMPTZ,
        "errorMessage"  TEXT,
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_sync_user   ON auth.sync_queue("userId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_sync_status ON auth.sync_queue(status) WHERE status = 'pending'`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP SCHEMA IF EXISTS ai CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS marketplace CASCADE`);
    await qr.query(`DROP SCHEMA IF EXISTS developer CASCADE`);
    await qr.query(`DROP TABLE IF EXISTS properties.boosted_listings`);
    await qr.query(`DROP TABLE IF EXISTS tenancy.applications`);
    await qr.query(`DROP TABLE IF EXISTS auth.audit_log`);
    await qr.query(`DROP TABLE IF EXISTS auth.notification_log`);
    await qr.query(`DROP TABLE IF EXISTS auth.sync_queue`);
    await qr.query(`DROP TABLE IF EXISTS payments.ltv_snapshots`);
  }
}
