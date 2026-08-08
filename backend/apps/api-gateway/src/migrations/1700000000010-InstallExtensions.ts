import { MigrationInterface, QueryRunner } from 'typeorm';

export class InstallExtensions1700000000010 implements MigrationInterface {
  name = 'InstallExtensions1700000000010';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "pg_trgm"`);
    await qr.query(`CREATE EXTENSION IF NOT EXISTS "btree_gin"`);

    const cronAvailable = await qr.query(
      `SELECT EXISTS(SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') AS ok`,
    );
    if (cronAvailable[0]?.ok) {
      await qr.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
            CREATE EXTENSION pg_cron;
          END IF;
        END
        $$;
      `);
    }
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP EXTENSION IF EXISTS "pg_cron" CASCADE`);
    await qr.query(`DROP EXTENSION IF EXISTS "btree_gin" CASCADE`);
    await qr.query(`DROP EXTENSION IF EXISTS "pg_trgm" CASCADE`);
    await qr.query(`DROP EXTENSION IF EXISTS "pgcrypto" CASCADE`);
    await qr.query(`DROP EXTENSION IF EXISTS "uuid-ossp" CASCADE`);
  }
}
