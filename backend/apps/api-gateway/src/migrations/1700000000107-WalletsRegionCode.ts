import { MigrationInterface, QueryRunner } from 'typeorm';

export class WalletsRegionCode1700000000107 implements MigrationInterface {
  name = 'WalletsRegionCode1700000000107';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "regionCode" VARCHAR(10) NOT NULL DEFAULT 'GB'`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE payments.wallets DROP COLUMN IF EXISTS "regionCode"`);
  }
}
