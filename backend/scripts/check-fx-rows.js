const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const rows = await pool.query(`SELECT "fromCurrency", "toCurrency", rate, provider, "expiresAt" FROM diaspora.fx_rate_cache ORDER BY "fromCurrency" LIMIT 20`);
  console.log('FX CACHE ROWS:', JSON.stringify(rows.rows, null, 1));
  const t = await pool.query(`SELECT COUNT(*) AS c FROM diaspora.fx_rate_cache`);
  console.log('TOTAL:', t.rows[0].c);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
