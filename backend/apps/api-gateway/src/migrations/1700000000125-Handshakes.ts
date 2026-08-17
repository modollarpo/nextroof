import { MigrationInterface, QueryRunner } from 'typeorm';

export class Handshakes1700000000125 implements MigrationInterface {
  name = 'Handshakes1700000000125';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS crm.handshakes (
        id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"       UUID NOT NULL,
        type             VARCHAR(255) NOT NULL,
        status           VARCHAR(255) NOT NULL DEFAULT 'pending',
        "initiatorId"    UUID,
        "initiatorName"  VARCHAR(255),
        "responderId"    UUID,
        "responderName"  VARCHAR(255),
        summary          TEXT,
        "blockchainHash" VARCHAR(255),
        "declinedReason" TEXT,
        "createdAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_handshakes_agency_status ON crm.handshakes("agencyId", status)`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_handshakes_responder ON crm.handshakes("responderId", status)`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS crm.handshakes`);
  }
}
