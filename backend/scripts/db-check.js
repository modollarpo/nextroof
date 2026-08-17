const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const r1 = await p.query('SELECT count(*)::int AS c FROM land_registry_price_paid');
  const r2 = await p.query('SELECT min(transfer_date)::text AS mn, max(transfer_date)::text AS mx FROM land_registry_price_paid');
  const r3 = await p.query("SELECT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name='land_registry_price_paid_staging') AS exists");
  const r4 = await p.query("SELECT EXISTS(SELECT 1 FROM pg_indexes WHERE indexname='idx_lrpp_postcode') AS exists");
  console.log(JSON.stringify({ rows: r1.rows[0], range: r2.rows[0], staging: r3.rows[0], idx: r4.rows[0] }));
  await p.end();
})().catch(e => { console.error(e.message); process.exit(1); });
