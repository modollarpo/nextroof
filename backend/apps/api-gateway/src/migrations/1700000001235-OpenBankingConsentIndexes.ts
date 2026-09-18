import { MigrationInterface, QueryRunner } from 'typeorm';

export class OpenBankingConsentIndexes1700000001235 implements MigrationInterface {
  name = 'OpenBankingConsentIndexes1700000001235';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='arrears.open_banking_consents'::regclass AND contype='p') THEN
        ALTER TABLE arrears.open_banking_consents ADD CONSTRAINT open_banking_consents_pkey PRIMARY KEY (id);
      END IF;
    END $$`);
    await qr.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_open_banking_consents_user_tenancy ON arrears.open_banking_consents ("userId", "tenancyId")`,
    );
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP INDEX IF EXISTS uq_open_banking_consents_user_tenancy`);
  }
}