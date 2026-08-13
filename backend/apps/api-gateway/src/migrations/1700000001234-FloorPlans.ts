import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds a `floorPlans` jsonb column to the public portal table so property
 * listings can carry one or more floor-plan images, mirroring the Savills
 * Gallery "Floorplan" tab. Stored as an array of objects, e.g.
 * [{ url: 'https://.../plan.png', title: 'Ground Floor' }].
 */
export class PropertyFloorPlans1700000001234 implements MigrationInterface {
  name = 'PropertyFloorPlans1700000001234';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE properties.properties
      ADD COLUMN IF NOT EXISTS "floorPlans" jsonb NOT NULL DEFAULT '[]'::jsonb;
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE properties.properties DROP COLUMN IF EXISTS "floorPlans";`);
  }
}
