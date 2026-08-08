const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.PGURL });
  await c.connect();
  const r = await c.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='crm' AND table_name='properties' ORDER BY ordinal_position"
  );
  console.log(r.rows.map(x => `${x.column_name} ${x.data_type}`).join('\n'));
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
