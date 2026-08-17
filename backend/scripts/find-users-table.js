const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
(async () => {
  const schemas = await pool.query(`SELECT table_schema, table_name FROM information_schema.tables WHERE table_name IN ('users','user') ORDER BY table_schema`);
  console.log('TABLES:');
  for (const t of schemas.rows) console.log(' ', t.table_schema, t.table_name);
  const like = await pool.query(`SELECT table_schema, table_name FROM information_schema.tables WHERE table_name LIKE '%user%' ORDER BY table_schema`);
  console.log('USER-LIKE:');
  for (const t of like.rows) console.log(' ', t.table_schema, t.table_name);
  await pool.end();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
