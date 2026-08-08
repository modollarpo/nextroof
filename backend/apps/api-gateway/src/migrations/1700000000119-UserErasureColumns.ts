import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserErasureColumns1700000000119 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE auth.users
      ADD COLUMN IF NOT EXISTS "deletion_requested_at" TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS "deletion_reason" TEXT,
      ADD COLUMN IF NOT EXISTS "deletion_request_id" TEXT`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_auth_users_deletion_requested
      ON auth.users ("deletion_requested_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_auth_users_deletion_requested`);
    await queryRunner.query(`ALTER TABLE auth.users
      DROP COLUMN IF EXISTS "deletion_request_id",
      DROP COLUMN IF EXISTS "deletion_reason",
      DROP COLUMN IF EXISTS "deletion_requested_at"`);
  }
}
