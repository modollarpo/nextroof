import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSoftDelete1700000000100 implements MigrationInterface {
  name = 'AddSoftDelete1700000000100';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE SCHEMA IF NOT EXISTS kiki`);
    await qr.query(`
      DO $$
      DECLARE
        t TEXT;
      BEGIN
        FOREACH t IN ARRAY ARRAY[
          'kiki.insurance_policies',
          'kiki.referral_codes',
          'kiki.api_keys',
          'kiki.maintenance_requests',
          'kiki.tenant_documents',
          'kiki.tenant_reviews',
          'kiki.workflow_templates',
          'kiki.workflow_instances',
          'kiki.referral_earnings',
          'kiki.tenant_portal_activity'
        ]
        LOOP
          IF to_regclass(t) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE %I.%I ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ', split_part(t, '.', 1), split_part(t, '.', 2));
          END IF;
        END LOOP;
      END
      $$;
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP SCHEMA IF EXISTS kiki`);
  }
}
