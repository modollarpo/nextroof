const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const dupes = await pool.query(`
    SELECT "fromCurrency", "toCurrency", provider, COUNT(*) AS c
    FROM diaspora.fx_rate_cache
    GROUP BY "fromCurrency", "toCurrency", provider
    HAVING COUNT(*) > 1
    ORDER BY c DESC
    LIMIT 20`);
  console.log('DUPLICATE GROUPS:', JSON.stringify(dupes.rows));
  const total = await pool.query(`SELECT COUNT(*) AS c FROM diaspora.fx_rate_cache`);
  console.log('TOTAL ROWS:', total.rows[0].c);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
