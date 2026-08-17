const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const stats = await pool.query(`
    SELECT
      COUNT(*) AS total,
      COUNT(*) FILTER (WHERE lease_end IS NOT NULL) AS with_term,
      COUNT(*) FILTER (WHERE os_uprn IS NOT NULL AND os_uprn <> '') AS with_uprn,
      COUNT(*) FILTER (WHERE price_paid IS NOT NULL) AS with_price,
      MIN(lease_end) AS earliest_end,
      MAX(lease_end) AS latest_end
    FROM land_registry_leases`);
  console.log('STATS:', JSON.stringify(stats.rows[0]));
  const sample = await pool.query(`SELECT register_property_description, os_uprn, price_paid, term, term_years, lease_start, lease_end FROM land_registry_leases LIMIT 5`);
  console.log('SAMPLE:');
  for (const r of sample.rows) console.log(JSON.stringify(r));
  const short = await pool.query(`SELECT COUNT(*) AS short_leases FROM land_registry_leases WHERE lease_end IS NOT NULL AND lease_end < (CURRENT_DATE + INTERVAL '80 years')`);
  console.log('short_leases(<80y):', short.rows[0].short_leases);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
