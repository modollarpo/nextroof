import { MigrationInterface, QueryRunner } from 'typeorm';

export class WalletsAgencyIdNullable1700000000109 implements MigrationInterface {
  name = 'WalletsAgencyIdNullable1700000000109';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE payments.wallets ALTER COLUMN "agencyId" DROP NOT NULL`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE payments.wallets ALTER COLUMN "agencyId" SET NOT NULL`);
  }
}
