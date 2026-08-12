import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds a `videos` jsonb column to the public portal table so property
 * listings can carry zero or more video URLs (MP4) alongside their photos.
 * Stored as an array of strings, e.g. ['https://.../clip.mp4'].
 */
export class PropertyVideos1700000000123 implements MigrationInterface {
  name = 'PropertyVideos1700000000123';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE properties.properties
      ADD COLUMN IF NOT EXISTS "videos" jsonb NOT NULL DEFAULT '[]'::jsonb;
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE properties.properties DROP COLUMN IF EXISTS "videos";`);
  }
}
