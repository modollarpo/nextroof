const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.PGURL });
  await c.connect();
  const r = await c.query(
    "SELECT table_schema, table_name FROM information_schema.tables WHERE table_name LIKE '%maintenance%' OR table_name LIKE '%audit%' ORDER BY 1,2"
  );
  console.log(JSON.stringify(r.rows, null, 1));
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
