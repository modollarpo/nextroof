const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const idx = await pool.query(`
    SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'diaspora' AND tablename = 'fx_rate_cache'`);
  console.log('INDEXES:');
  for (const r of idx.rows) console.log(' ', r.indexname, '|', r.indexdef);
  const cons = await pool.query(`
    SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint
    WHERE conrelid = 'diaspora.fx_rate_cache'::regclass`);
  console.log('CONSTRAINTS:');
  for (const r of cons.rows) console.log(' ', r.conname, '|', r.def);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
