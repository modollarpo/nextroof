const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r = await pool.query(`SELECT id, "walletId", reference, amount, currency, psp, status, "pspRef", "createdAt" FROM payments.transactions WHERE reference = 'NR-T-1786731661625-a6f98461'`);
  console.log('TX:', JSON.stringify(r.rows, null, 2));
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
