const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_fx_rate_cache_unique
    ON diaspora.fx_rate_cache ("fromCurrency", "toCurrency", provider)`);
  console.log('UNIQUE INDEX CREATED');
  const idx = await pool.query(`
    SELECT indexname FROM pg_indexes
    WHERE schemaname = 'diaspora' AND tablename = 'fx_rate_cache'`);
  for (const r of idx.rows) console.log(' ', r.indexname);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
