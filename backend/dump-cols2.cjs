const { Client } = require('pg');
(async () => {
  const c = new Client({ connectionString: process.env.PGURL });
  await c.connect();
  const r = await c.query(
    "SELECT table_schema, table_name, column_name, is_nullable FROM information_schema.columns WHERE (table_schema='audit' AND table_name='audit_logs') OR (table_schema='tenancy' AND table_name='maintenance_requests') OR (table_schema='kiki' AND table_name='maintenance_requests') ORDER BY table_schema, table_name, ordinal_position"
  );
  console.log(r.rows.map(x => `${x.table_schema}.${x.table_name}.${x.column_name}${x.is_nullable==='YES'?' NULL':' NOT NULL'}`).join('\n'));
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
