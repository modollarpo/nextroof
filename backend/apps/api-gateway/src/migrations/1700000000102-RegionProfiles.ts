import { MigrationInterface, QueryRunner } from 'typeorm';

export class RegionProfiles1700000000102 implements MigrationInterface {
  name = 'RegionProfiles1700000000102';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE SCHEMA IF NOT EXISTS region`);

    await qr.query(`CREATE TABLE IF NOT EXISTS region.profiles (
      id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      code              VARCHAR(2) UNIQUE NOT NULL,
      name              TEXT NOT NULL,
      currency          VARCHAR(3) NOT NULL,
      locale            TEXT NOT NULL,
      timezone          TEXT NOT NULL,
      "rentFrequency"   TEXT NOT NULL,
      "depositCapWeeks" FLOAT,
      "depositCapMonths" FLOAT,
      "noticeMinDaysLandlord" INTEGER NOT NULL,
      "noticeMinDaysTenant"   INTEGER NOT NULL,
      "allowedPsps"     TEXT[] NOT NULL DEFAULT '{}',
      "defaultPsp"      TEXT NOT NULL,
      "kycTierRequirements" JSONB NOT NULL DEFAULT '{}',
      "contractTemplates"   JSONB NOT NULL DEFAULT '{}',
      "evictionNoticeDays"  INTEGER NOT NULL,
      "rentControlled"      BOOLEAN NOT NULL DEFAULT FALSE,
      "rightToRentCheck"    BOOLEAN NOT NULL DEFAULT FALSE,
      "depositSchemes"      TEXT[] NOT NULL DEFAULT '{}'
    )`);

    await qr.query(`CREATE TABLE IF NOT EXISTS region.tax_rules (
      id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      "profileId"   UUID NOT NULL REFERENCES region.profiles(id) ON DELETE CASCADE,
      name          TEXT NOT NULL,
      type          TEXT NOT NULL,
      "applicableTo" TEXT[] NOT NULL DEFAULT '{}',
      brackets      JSONB,
      "flatRate"    FLOAT,
      notes         TEXT
    )`);

    await qr.query(`
      INSERT INTO region.profiles (
        id, code, name, currency, locale, timezone, "rentFrequency",
        "depositCapWeeks", "depositCapMonths", "noticeMinDaysLandlord", "noticeMinDaysTenant",
        "allowedPsps", "defaultPsp", "kycTierRequirements", "contractTemplates",
        "evictionNoticeDays", "rentControlled", "rightToRentCheck", "depositSchemes"
      ) VALUES (
        '00000000-0000-0000-0000-000000000001', 'GB', 'United Kingdom', 'GBP', 'en-GB', 'Europe/London',
        'monthly', 5.0, NULL, 30, 30,
        ARRAY['stripe', 'gocardless', 'paypal'], 'stripe',
        '{"10000":1,"50000":2,"250000":3}'::jsonb,
        '{"AST_2024":"GB_AST_2024","MEMO_2024":"GB_MEMO_2024"}'::jsonb,
        60, FALSE, TRUE,
        ARRAY['DPS','TDS','mydeposits']
      ) ON CONFLICT (code) DO NOTHING
    `);

    await qr.query(`
      INSERT INTO region.tax_rules ("profileId", name, type, "applicableTo", brackets, "flatRate", notes)
      VALUES (
        '00000000-0000-0000-0000-000000000001',
        'UK Stamp Duty Land Tax (SDLT)',
        'stamp_duty',
        ARRAY['buyer'],
        '[{"upTo":250000,"rate":0},{"upTo":925000,"rate":0.05},{"upTo":1500000,"rate":0.1},{"upTo":null,"rate":0.12}]'::jsonb,
        NULL,
        'Residential rates for England & NI'
      ) ON CONFLICT DO NOTHING
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS region.tax_rules`);
    await qr.query(`DROP TABLE IF EXISTS region.profiles`);
    await qr.query(`DROP SCHEMA IF EXISTS region`);
  }
}
