/**
 * nextroof — Migration runner
 * Executed as a one-off Kubernetes Job before each deployment.
 * Runs all pending TypeORM migrations and exits with code 0 on success.
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const cfg = new ConfigService();

const AppDataSource = new DataSource({
  type:     'postgres',
  url:      cfg.getOrThrow('DATABASE_URL'),
  ssl:      process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false,
  // Migrations are pure SQL — do NOT load entity metadata here. Loading
  // every `*.entity` file makes initialization fragile (relations like
  // ProspectingTarget#property can fail to resolve) and is unnecessary.
  entities:   [],
  migrations: [path.join(__dirname, '../migrations/*{.ts,.js}')],
  logging:    true,
  extra: { max: 3, idleTimeoutMillis: 10000 },
});

async function main(): Promise<void> {
  console.log('[migration] Connecting to database…');
  await AppDataSource.initialize();

  const pending = await AppDataSource.showMigrations();
  if (!pending) {
    console.log('[migration] No pending migrations. Database is up to date.');
    await AppDataSource.destroy();
    process.exit(0);
  }

  console.log('[migration] Running pending migrations…');
  const ran = await AppDataSource.runMigrations({ transaction: 'each' });
  console.log(`[migration] ✓ ${ran.length} migration(s) applied:`);
  ran.forEach(m => console.log(`  - ${m.name}`));

  await AppDataSource.destroy();
  console.log('[migration] Done. Connection closed.');
  process.exit(0);
}

main().catch((err) => {
  console.error('[migration] FAILED:', err);
  process.exit(1);
});
