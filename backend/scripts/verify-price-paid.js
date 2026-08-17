/**
 * Post-backfill verification: row counts, date range, index health, sample check.
 *
 * Exit code 0 = all checks passed, 1 = failure.
 * Usage:
 *   node scripts/verify-price-paid.js
 *   node scripts/verify-price-paid.js --min-rows=25000000   # custom threshold
 */
const { Pool } = require('pg');
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000,
});

const MIN_ROWS = parseInt(
  (process.argv.find((a) => a.startsWith('--min-rows=')) || '').split('=')[1] || '25000000',
  10,
);

(async () => {
  let failed = false;
  const check = (name, ok, detail) => {
    const icon = ok ? 'PASS' : 'FAIL';
    console.log(`[${icon}] ${name}: ${detail}`);
    if (!ok) failed = true;
  };

  const stats = await pool.query(`
    SELECT
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE transfer_date >= CURRENT_DATE - INTERVAL '2 years') AS last_2y,
      MIN(transfer_date)::text AS earliest,
      MAX(transfer_date)::text AS latest
    FROM land_registry_price_paid
  `);
  const r = stats.rows[0];

  check('row count', Number(r.total) >= MIN_ROWS,
    `${Number(r.total).toLocaleString()} (min: ${MIN_ROWS.toLocaleString()})`);

  check('date range start', r.earliest && r.earliest <= '1996-01-01',
    `earliest = ${r.earliest}`);

  const cutoff90 = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
  check('date range end', r.latest && r.latest >= cutoff90,
    `latest = ${r.latest}`);

  check('recent data (last 2y)', Number(r.last_2y) > 1000000,
    `${Number(r.last_2y).toLocaleString()} rows`);

  const idx = await pool.query(`
    SELECT indexname FROM pg_indexes
    WHERE tablename = 'land_registry_price_paid'
    ORDER BY indexname
  `);
  const idxNames = idx.rows.map((i) => i.indexname);
  check('postcode index', idxNames.includes('idx_lrpp_postcode'),
    idxNames.filter((n) => n.startsWith('idx_lrpp')).join(', ') || 'none');

  const meta = await pool.query(
    `SELECT value FROM land_registry_ingest_meta WHERE name = 'price_paid_last_run'`,
  );
  check('ingest meta', !!meta.rows?.[0]?.value,
    meta.rows?.[0]?.value ? `last_run = ${meta.rows[0].value}` : 'NOT SET');

  const staging = await pool.query(`
    SELECT EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name = 'land_registry_price_paid_staging') AS exists
  `);
  check('staging table cleaned', !staging.rows[0].exists,
    staging.rows[0].exists ? 'still exists' : 'dropped');

  const sample = await pool.query(`
    SELECT price, transfer_date, postcode, property_type, street, town
    FROM land_registry_price_paid
    WHERE price > 0 AND postcode IS NOT NULL
    ORDER BY transfer_date DESC
    LIMIT 5
  `);
  check('sample data', sample.rows.length > 0,
    `${sample.rows.length} rows returned`);

  await pool.end();

  console.log(failed ? '\nVERIFICATION FAILED' : '\nVERIFICATION PASSED');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error('FATAL', e.message);
  process.exit(1);
});
