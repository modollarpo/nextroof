const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const ref = process.env.TX_REF || 'NR-T-1786739565314-0003428d';
  const t = await pool.query(`SELECT reference, status, amount, psp FROM payments.transactions WHERE reference = $1`, [ref]);
  console.log('TX:', JSON.stringify(t.rows));
  const w = await pool.query(`SELECT balance, "pendingIn" FROM payments.wallets WHERE id = 'a6c8bbb4-69e8-4ee9-aa13-079847258296'`);
  console.log('WALLET:', JSON.stringify(w.rows));
  const l = await pool.query(`SELECT "entryType", amount, "balanceAfter" FROM payments.ledger_entries WHERE "walletId" = 'a6c8bbb4-69e8-4ee9-aa13-079847258296'`);
  console.log('LEDGER:', JSON.stringify(l.rows));
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
