const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query(`SELECT id, "userId", "transferType", "sourceCurrency", "sourceAmount", "destCurrency", "destAmount", "fxProvider", "fxRate", "status", "providerRef", "sanctionsResult", "amlResult", "createdAt" FROM diaspora.transfer_intents WHERE id = '95163ab6-785a-4033-95fe-6b4d337183bf'`);
  console.log('INTENT:', JSON.stringify(r.rows[0], null, 2));
  const count = await pool.query(`SELECT COUNT(*) FROM diaspora.transfer_intents`);
  console.log('TOTAL INTENTS:', count.rows[0].count);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
