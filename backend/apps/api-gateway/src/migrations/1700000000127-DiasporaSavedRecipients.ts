import { MigrationInterface, QueryRunner } from 'typeorm';

export class DiasporaSavedRecipients1700000000127 implements MigrationInterface {
  name = 'DiasporaSavedRecipients1700000000127';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS diaspora.saved_recipients (
        id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId"          VARCHAR(255) NOT NULL,
        name              VARCHAR(255) NOT NULL,
        "bankName"        VARCHAR(255),
        swift             VARCHAR(32),
        "accountNumberEnc" TEXT,
        "accountMasked"   VARCHAR(32),
        currency          VARCHAR(3),
        meta              JSONB DEFAULT '{}',
        "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_saved_recipients_user ON diaspora.saved_recipients ("userId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS diaspora.saved_recipients`);
  }
}
