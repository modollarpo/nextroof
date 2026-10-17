import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Adds a `facebookId` column to the auth.users table so accounts can be
 * linked to a Facebook OAuth identity (parity with googleId / linkedinId).
 */
export class FacebookId1700000000125 implements MigrationInterface {
  name = 'FacebookId1700000000125';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      ALTER TABLE auth.users
      ADD COLUMN IF NOT EXISTS "facebookId" varchar;
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE auth.users DROP COLUMN IF EXISTS "facebookId";`);
  }
}
