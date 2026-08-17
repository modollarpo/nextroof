const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const tx = await pool.query(`SELECT id, "walletId", amount, currency FROM payments.transactions WHERE reference = 'NR-T-1786731661625-a6f98461'`);
  const t = tx.rows[0];
  if (!t) { console.log('TX NOT FOUND'); process.exit(0); }
  const exists = await pool.query(`SELECT COUNT(*) AS c FROM payments.ledger_entries WHERE "transactionId" = $1`, [t.id]);
  if (Number(exists.rows[0].c) > 0) { console.log('LEDGER ALREADY EXISTS'); await pool.end(); process.exit(0); }
  const ledger = await pool.query(
    `INSERT INTO payments.ledger_entries ("walletId", "transactionId", "entryType", amount, "balanceAfter", currency, description, "postedAt")
     VALUES ($1, $2, 'credit', $3, $3, $4, 'Top-up via stripe', now())
     RETURNING id, amount, "balanceAfter"`,
    [t.walletId, t.id, t.amount, t.currency],
  );
  console.log('BACKFILLED:', JSON.stringify(ledger.rows[0]));
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
