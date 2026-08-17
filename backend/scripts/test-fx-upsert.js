const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query(`
    INSERT INTO diaspora.fx_rate_cache ("fromCurrency", "toCurrency", rate, bid, ask, provider, "expiresAt")
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT ("fromCurrency", "toCurrency", provider) DO UPDATE SET
      rate = EXCLUDED.rate, bid = EXCLUDED.bid, ask = EXCLUDED.ask, "expiresAt" = EXCLUDED."expiresAt"
    RETURNING "fromCurrency", "toCurrency", rate, provider`,
    ['GBP', 'NGN', 2012.658228, 2011.05, 2014.26, 'flutterwave', new Date(Date.now() + 31 * 60 * 1000)]);
  console.log('INSERT OK:', JSON.stringify(r.rows[0]));
  const r2 = await pool.query(`
    INSERT INTO diaspora.fx_rate_cache ("fromCurrency", "toCurrency", rate, bid, ask, provider, "expiresAt")
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT ("fromCurrency", "toCurrency", provider) DO UPDATE SET
      rate = EXCLUDED.rate, bid = EXCLUDED.bid, ask = EXCLUDED.ask, "expiresAt" = EXCLUDED."expiresAt"
    RETURNING "fromCurrency", "toCurrency", rate, provider`,
    ['GBP', 'NGN', 2020.5, 2019.0, 2022.0, 'flutterwave', new Date(Date.now() + 31 * 60 * 1000)]);
  console.log('UPSERT OK (rate updated):', JSON.stringify(r2.rows[0]));
  await pool.query(`DELETE FROM diaspora.fx_rate_cache WHERE "fromCurrency" = 'GBP' AND "toCurrency" = 'NGN'`);
  console.log('CLEANED UP');
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
