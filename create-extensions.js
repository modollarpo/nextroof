const { Client } = require('pg');
const client = new Client({ connectionString: process.env.DATABASE_URL });

async function run() {
  await client.connect();
  await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
  await client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  console.log('Extensions uuid-ossp and pgcrypto created successfully');
  await client.end();
}

run().catch(function(e) { console.error(e); client.end(); });
