const { DataSource } = require('typeorm');
const ds = new DataSource({ type: 'postgres', url: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
async function main() {
  await ds.initialize();
  const res = await ds.query('SELECT id, name, slug FROM auth.agencies WHERE status = \'active\'');
  console.log(res);
  await ds.destroy();
}
main().catch(console.error);
