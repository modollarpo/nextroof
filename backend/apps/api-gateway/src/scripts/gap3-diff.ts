import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/apps/api-gateway/.env.local') });
dotenv.config({ path: path.resolve('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/apps/api-gateway/.env') });
dotenv.config({ path: path.resolve('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/.env') });

const cfg = new ConfigService();

const AppDataSource = new DataSource({
  type:     'postgres',
  url:      cfg.getOrThrow('DATABASE_URL'),
  ssl:      process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  entities: [
    path.join('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/apps/api-gateway/src', '**/*.entity{.ts,.js}'),
    path.join('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/apps/api-gateway/src', '**/entities{.ts,.js}'),
    path.join('C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/backend/apps/api-gateway/src', '**/*.entities{.ts,.js}'),
  ],
  extra: { max: 3, idleTimeoutMillis: 10000 },
});

async function main(): Promise<void> {
  await AppDataSource.initialize();
  const builder = AppDataSource.driver.createSchemaBuilder();
  const inMem = await builder.log();
  const up = inMem.upQueries ?? [];
  const down = inMem.downQueries ?? [];

  const dropCol = up.filter(q => /DROP\s+COLUMN/i.test(q.query));
  const addUniq = up.filter(q => /ADD\s+CONSTRAINT[\s\S]*UNIQUE/i.test(q.query));
  const dropIdx = up.filter(q => /DROP\s+INDEX/i.test(q.query));
  const addIdx = up.filter(q => /CREATE\s+(?:UNIQUE\s+)?INDEX/i.test(q.query));
  const dropCon = up.filter(q => /DROP\s+CONSTRAINT/i.test(q.query));
  const addFk = up.filter(q => /ADD\s+(?:CONSTRAINT[\s\S]*)?FOREIGN\s+KEY/i.test(q.query));
  const alterCol = up.filter(q => /ALTER\s+COLUMN/i.test(q.query));

  console.log('=== TOTAL UP QUERIES:', up.length);
  console.log('=== CATEGORIES');
  console.log('DROP COLUMN:', dropCol.length);
  console.log('ADD CONSTRAINT UNIQUE:', addUniq.length);
  console.log('DROP INDEX:', dropIdx.length);
  console.log('CREATE INDEX:', addIdx.length);
  console.log('DROP CONSTRAINT:', dropCon.length);
  console.log('ALTER COLUMN:', alterCol.length);
  console.log('ADD FOREIGN KEY:', addFk.length);
  console.log('others:', up.length - dropCol.length - addUniq.length - dropIdx.length - addIdx.length - dropCon.length - alterCol.length - addFk.length);

  console.log('\n=== DROP COLUMN LIST');
  for (const q of dropCol) console.log(' ' + q.query.replace(/\s+/g, ' ').trim());

  console.log('\n=== DROP CONSTRAINT LIST');
  for (const q of dropCon) console.log(' ' + q.query.replace(/\s+/g, ' ').trim());

  console.log('\n=== DROP INDEX LIST');
  for (const q of dropIdx) console.log(' ' + q.query.replace(/\s+/g, ' ').trim());

  console.log('\n=== ALTER COLUMN LIST');
  for (const q of alterCol) console.log(' ' + q.query.replace(/\s+/g, ' ').trim());

  await AppDataSource.destroy();
}

main().catch(err => { console.error('FAILED:', err.message); process.exit(1); });
