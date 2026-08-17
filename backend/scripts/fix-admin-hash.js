const { Pool } = require('pg');
const argon2 = require('argon2');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const password = process.env.ADMIN_PASSWORD || '$Aquila2615';
  const hash = await argon2.hash(password);
  console.log('NEW HASH:', hash.slice(0, 50) + '...');
  const r = await pool.query(`UPDATE auth.users SET "passwordHash" = $1 WHERE email = $2 RETURNING email, role, status`, [hash, 'admin@nextroof.co.uk']);
  console.log('UPDATED:', JSON.stringify(r.rows));
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
