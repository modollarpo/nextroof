const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.PGURL });
  await c.connect();
  const r = await c.query(
    "SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema='payments' AND table_name='transactions' ORDER BY ordinal_position"
  );
  console.log(r.rows.map(x => x.column_name + ' ' + x.data_type + (x.is_nullable === 'YES' ? ' NULL' : ' NOT NULL') + (x.column_default ? ' DEFAULT ' + x.column_default : '')).join('\n'));
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
