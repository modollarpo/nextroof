import { MigrationInterface, QueryRunner } from 'typeorm';

export class PlatformConfig1700000000126 implements MigrationInterface {
  name = 'PlatformConfig1700000000126';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS auth.platform_config (
        key         VARCHAR(255) PRIMARY KEY,
        value       JSONB NOT NULL DEFAULT '{}',
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    // Seed default flags
    await qr.query(`
      INSERT INTO auth.platform_config (key, value) VALUES
        ('flags', '{"registrationOpen":true,"mfaRequired":false,"maintenanceMode":false}'::jsonb)
      ON CONFLICT (key) DO NOTHING
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS auth.platform_config`);
  }
}
