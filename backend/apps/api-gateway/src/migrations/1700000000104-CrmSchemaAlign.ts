import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrmSchemaAlign1700000000104 implements MigrationInterface {
  name = 'CrmSchemaAlign1700000000104';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE SCHEMA IF NOT EXISTS crm`);

    await qr.query(`CREATE TABLE IF NOT EXISTS crm.properties (
      "id"              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      "agencyId"        UUID NOT NULL,
      "agentId"         UUID NOT NULL,
      "landlordId"      UUID,
      "externalRef"     TEXT NOT NULL,
      "listingType"     TEXT NOT NULL,
      "propertyType"    TEXT NOT NULL,
      "bedrooms"        INTEGER NOT NULL,
      "bathrooms"       DOUBLE PRECISION NOT NULL,
      "price"           BIGINT NOT NULL,
      "currency"        VARCHAR(3) NOT NULL,
      "addressLine1"    TEXT NOT NULL,
      "addressLine2"    TEXT,
      "city"            TEXT NOT NULL,
      "postcode"        TEXT NOT NULL,
      "countryCode"     VARCHAR(2) NOT NULL,
      "regionCode"      TEXT NOT NULL,
      "geoPoint"        TEXT,
      "sqm"             DOUBLE PRECISION,
      "yearBuilt"       INTEGER,
      "epcRating"       TEXT,
      "features"        TEXT[] NOT NULL DEFAULT '{}',
      "description"     TEXT,
      "aiDescription"   TEXT,
      "complianceScore" INTEGER NOT NULL DEFAULT 0,
      "landlordWalletId" UUID,
      "tenantWalletId"  UUID,
      "status"          TEXT NOT NULL DEFAULT 'draft',
      "publishedAt"     TIMESTAMPTZ,
      "viewCount"       INTEGER NOT NULL DEFAULT 0,
      "virtualTourUrl"  TEXT,
      "metadata"        JSONB NOT NULL DEFAULT '{}',
      "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "deletedAt"       TIMESTAMPTZ
    )`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_props_agency_status ON crm.properties("agencyId", "status")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_props_postcode ON crm.properties("postcode")`);

    await qr.query(`CREATE TABLE IF NOT EXISTS crm.clients (
      "id"              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      "agencyId"        UUID NOT NULL,
      "userId"          UUID,
      "firstName"       TEXT NOT NULL,
      "lastName"        TEXT NOT NULL,
      "email"           TEXT NOT NULL,
      "phone"           TEXT,
      "kycStatus"       TEXT NOT NULL DEFAULT 'pending',
      "kycTier"         INTEGER NOT NULL DEFAULT 0,
      "kycApprovedAt"   TIMESTAMPTZ,
      "kycData"         JSONB NOT NULL DEFAULT '{}',
      "notes"           TEXT,
      "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_crm_clients_agency_email ON crm.clients("agencyId", "email")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS crm.clients`);
    await qr.query(`DROP TABLE IF EXISTS crm.properties`);
  }
}
