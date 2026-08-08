import { MigrationInterface, QueryRunner } from 'typeorm';

export class SchemaAlign1700000000103 implements MigrationInterface {
  name = 'SchemaAlign1700000000103';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE SCHEMA IF NOT EXISTS audit`);

    await qr.query(`CREATE TABLE IF NOT EXISTS audit.audit_logs (
      id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      event_type     TEXT NOT NULL,
      user_id        UUID,
      agency_id      UUID,
      resource       TEXT NOT NULL,
      resource_id    TEXT,
      region         VARCHAR(2),
      ip_address     TEXT,
      user_agent     TEXT,
      before_state   JSONB,
      after_state    JSONB,
      metadata       JSONB,
      severity       TEXT NOT NULL DEFAULT 'low',
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_event ON audit.audit_logs(event_type)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_user ON audit.audit_logs(user_id)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_audit_created ON audit.audit_logs(created_at)`);

    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS "sessionId" TEXT`);
    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS "tokenHash" TEXT`);
    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS "isUsed" BOOLEAN NOT NULL DEFAULT FALSE`);
    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS "replacedBy" TEXT`);

    const legacy = await qr.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema='auth' AND table_name='refresh_tokens' AND column_name IN ('token','jti')`,
    );
    if (legacy.length > 0) {
      await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS token`);
      await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS jti`);
    }
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS token TEXT`);
    await qr.query(`ALTER TABLE auth.refresh_tokens ADD COLUMN IF NOT EXISTS jti TEXT`);
    await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS "replacedBy"`);
    await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS "isUsed"`);
    await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS "tokenHash"`);
    await qr.query(`ALTER TABLE auth.refresh_tokens DROP COLUMN IF EXISTS "sessionId"`);
    await qr.query(`DROP TABLE IF EXISTS audit.audit_logs`);
  }
}
