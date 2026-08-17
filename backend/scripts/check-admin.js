const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const admin = await pool.query(`SELECT email, role, status, "passwordHash", LENGTH("passwordHash") AS len FROM auth.users WHERE email = 'admin@nextroof.co.uk'`);
  console.log('HASH:', JSON.stringify(admin.rows[0]));
  const hashes = await pool.query(`SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE "passwordHash" LIKE '$argon%') AS argon FROM auth.users`);
  console.log('HASH COUNTS:', JSON.stringify(hashes.rows[0]));
  const sample = await pool.query(`SELECT email, LEFT("passwordHash", 40) AS prefix FROM auth.users WHERE "passwordHash" IS NOT NULL AND "passwordHash" <> '' LIMIT 5`);
  console.log('SAMPLE HASH PREFIXES:');
  for (const r of sample.rows) console.log(' ', r.email, '|', r.prefix);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
