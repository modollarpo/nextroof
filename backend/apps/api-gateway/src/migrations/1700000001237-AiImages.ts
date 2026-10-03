import { MigrationInterface, QueryRunner } from 'typeorm';

export class AiImages1700000001237 implements MigrationInterface {
  name = 'AiImages1700000001237';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS vision.ai_images (
        id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"         UUID NOT NULL,
        "propertyId"       UUID,
        action             VARCHAR(20) NOT NULL,
        style              VARCHAR(30) DEFAULT 'modern',
        "originalImageUrl" VARCHAR,
        "inputImages"      JSONB NOT NULL DEFAULT '[]'::jsonb,
        prompt             TEXT,
        "revisedPrompt"    TEXT,
        "aiDescription"    TEXT,
        status             VARCHAR NOT NULL DEFAULT 'pending',
        "resultUrl"        VARCHAR,
        "resultKey"        VARCHAR,
        frames             JSONB NOT NULL DEFAULT '[]'::jsonb,
        "errorMessage"     VARCHAR,
        "requestedById"    UUID,
        "completedAt"      TIMESTAMPTZ,
        "createdAt"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"        TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_images_agency_status ON vision.ai_images("agencyId", status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_images_agency_property ON vision.ai_images("agencyId", "propertyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ai_images_action ON vision.ai_images(action)`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS vision.ai_images CASCADE`);
  }
}