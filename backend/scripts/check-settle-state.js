const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const tx = await pool.query(`SELECT id, reference, amount, status, "settledAt" FROM payments.transactions WHERE reference = 'NR-T-1786731661625-a6f98461'`);
  console.log('TX:', JSON.stringify(tx.rows));
  const w = await pool.query(`SELECT id, balance, "pendingIn", "pendingOut" FROM payments.wallets WHERE id = 'a6c8bbb4-69e8-4ee9-aa13-079847258296'`);
  console.log('WALLET:', JSON.stringify(w.rows));
  const led = await pool.query(`SELECT id, "walletId", "entryType", amount, "balanceAfter", "postedAt" FROM payments.ledger_entries WHERE "walletId" = 'a6c8bbb4-69e8-4ee9-aa13-079847258296'`);
  console.log('LEDGER:', JSON.stringify(led.rows));
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
