import { MigrationInterface, QueryRunner } from 'typeorm';

export class WalletsDriftAlign1700000000108 implements MigrationInterface {
  name = 'WalletsDriftAlign1700000000108';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "ownerEmail" VARCHAR(255)`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "pendingIn" NUMERIC(18,6) NOT NULL DEFAULT 0`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "pendingOut" NUMERIC(18,6) NOT NULL DEFAULT 0`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "frozenReason" TEXT`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "frozenAt" TIMESTAMPTZ`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "dailyLimit" NUMERIC(18,6)`);
    await qr.query(`ALTER TABLE payments.wallets ADD COLUMN IF NOT EXISTS "ledgerRef" VARCHAR(255)`);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_wallets_ledger_ref ON payments.wallets("ledgerRef")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    for (const col of ['ownerEmail','pendingIn','pendingOut','frozenReason','frozenAt','dailyLimit','ledgerRef']) {
      await qr.query(`ALTER TABLE payments.wallets DROP COLUMN IF EXISTS "${col}"`);
    }
  }
}
