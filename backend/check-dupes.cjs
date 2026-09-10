const { Client } = require('pg'); // resolves from backend/node_modules when run in backend dir

const DATABASE_URL = 'postgresql://nextroof_admin:U5NZTS1k0uDmSIplmFBIkEdT@nextroof-staging-s1-pg.postgres.database.azure.com:5432/nextroof?sslmode=require';

async function main() {
  const c = new Client({ connectionString: DATABASE_URL });
  await c.connect();

  // Potential duplicates: same agency + normalized postcode + addressLine1 (published, not deleted)
  const dup = await c.query(`
    SELECT "agencyId", REPLACE(UPPER("postcode"),' ','') AS pc, LOWER(COALESCE("addressLine1",'')) AS addr,
           COUNT(*) AS cnt,
           array_agg(id ORDER BY id) AS ids,
           array_agg("metadata"->>'portalUrl') AS urls,
           array_agg("metadata"->>'portalRef') AS refs,
           array_agg("price") AS prices
    FROM crm.properties
    WHERE "deletedAt" IS NULL
    GROUP BY "agencyId", pc, addr
    HAVING COUNT(*) > 1
    ORDER BY cnt DESC
    LIMIT 40
  `);
  console.log('=== DUPLICATES by agency+postcode+addressLine1 ===');
  for (const r of dup.rows) {
    console.log(JSON.stringify(r));
  }

  // How many published rows reference portalUrl which is duplicated across rows of same agency
  const dup2 = await c.query(`
    SELECT "agencyId", "metadata"->>'portalUrl' AS url, COUNT(*) AS cnt, array_agg(id) AS ids
    FROM crm.properties
    WHERE "deletedAt" IS NULL AND "metadata"->>'portalUrl' IS NOT NULL
    GROUP BY "agencyId", ("metadata"->>'portalUrl')
    HAVING COUNT(*) > 1
    ORDER BY cnt DESC
    LIMIT 30
  `);
  console.log('=== DUPLICATES by agency+portalUrl ===');
  for (const r of dup2.rows) {
    console.log(JSON.stringify(r));
  }

  // Total published, total import-from-portal
  const total = await c.query(`SELECT COUNT(*) FROM crm.properties WHERE "deletedAt" IS NULL`);
  const imported = await c.query(`SELECT COUNT(*) FROM crm.properties WHERE "metadata"->>'importedFrom' IS NOT NULL`);
  console.log('TOTAL published rows:', total.rows[0].count, 'importedFrom present:', imported.rows[0].count);

  await c.end();
}

main().then(() => process.exit(0)).catch(e => { console.error('ERR', e); process.exit(1); });
