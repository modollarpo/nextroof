// cleanup-duplicate-agents.js (JS version)
const { DataSource } = require('typeorm');

const DRY_RUN = process.argv.includes('--dry-run');
const DATABASE_URL = process.env.DATABASE_URL;

function normaliseAgencyName(name) {
  const cleaned = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(ltd|limited|llp|llc|plc|inc|incorporated|pty|associates?|estates?|auctioneers|uk)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  const tokens = cleaned.split(' ');
  return tokens.slice(0, Math.min(2, tokens.length)).join(' ');
}

async function main() {
  if (!DATABASE_URL) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const ds = new DataSource({
    type: 'postgres',
    url: DATABASE_URL,
    ssl: { rejectUnauthorized: false }, // Production uses SSL
  });
  await ds.initialize();
  console.log('Connected to database.');
  if (DRY_RUN) console.log('*** DRY RUN — no changes will be written ***');

  // 1. Resolve NextRoof platform agent
  const nrAgentResult = await ds.query(
    'SELECT id FROM auth.users WHERE email = $1 AND "deletedAt" IS NULL LIMIT 1',
    ['imports@nextroof.co.uk'],
  );
  let nrAgentId = nrAgentResult[0]?.id;

  if (!nrAgentId) {
    const hq = await ds.query('SELECT id FROM auth.agencies WHERE slug = \'nextroof-hq\' OR slug = \'nextroof\' OR name LIKE \'%NextRoof%\' LIMIT 1');
    let agencyId = hq[0]?.id;
    if (!agencyId) {
        const anyAgency = await ds.query('SELECT id FROM auth.agencies WHERE status = \'active\' LIMIT 1');
        agencyId = anyAgency[0]?.id;
    }
    if (!agencyId) { console.error('No agency found to home the platform agent'); process.exit(1); }
    const inserted = await ds.query(
      'INSERT INTO auth.users ("agencyId", email, "passwordHash", role, "firstName", "lastName", status, "isActive", "regionCode", preferences) VALUES ($1, \'imports@nextroof.co.uk\', \'\', \'agent\', \'NextRoof\', \'Imports\', \'active\', true, \'GB\', \'{"company":"NextRoof","source":"platform-agent"}\'::jsonb) RETURNING id',
      [agencyId],
    );
    nrAgentId = inserted[0].id;
    console.log('✓ Created NextRoof platform agent:', nrAgentId);
  } else {
    console.log('✓ NextRoof platform agent found:', nrAgentId);
  }

  // 2. Find and cleanup scraped agents
  const scrapedAgents = await ds.query(
    'SELECT id, email FROM auth.users WHERE role = \'agent\' AND "deletedAt" IS NULL AND preferences->>\'source\' = \'portal-import\''
  );
  console.log(`\nFound ${scrapedAgents.length} scraped agents to clean.`);

  let repointedCount = 0;
  let deactivatedCount = 0;

  for (const agent of scrapedAgents) {
    if (agent.id === nrAgentId) continue;
    const propResult = await ds.query('UPDATE crm.properties SET "agentId" = $1 WHERE "agentId" = $2', [nrAgentId, agent.id]);
    repointedCount += propResult.rowCount || 0;
    
    if (!DRY_RUN) {
      await ds.query('UPDATE auth.users SET "deletedAt" = NOW(), status = \'inactive\' WHERE id = $1', [agent.id]);
    }
    deactivatedCount++;
  }
  console.log(`Agent cleanup: ${repointedCount} properties repointed, ${deactivatedCount} agents deactivated.`);

  // 3. Merge duplicate agencies
  const allAgencies = await ds.query('SELECT id, name FROM auth.agencies WHERE status = \'active\' ORDER BY "createdAt" ASC');
  const brandMap = new Map();
  for (const a of allAgencies) {
    const key = normaliseAgencyName(a.name);
    if (!key) continue;
    if (!brandMap.has(key)) brandMap.set(key, []);
    brandMap.get(key).push(a);
  }

  let mergedCount = 0;
  for (const [key, group] of brandMap) {
    if (group.length <= 1) continue;
    const keep = group[0];
    for (const dupe of group.slice(1)) {
      console.log(`  Merging "${dupe.name}" (${dupe.id}) into "${keep.name}" (${keep.id})`);
      if (!DRY_RUN) {
        await ds.query('UPDATE auth.users SET "agencyId" = $1 WHERE "agencyId" = $2', [keep.id, dupe.id]);
        await ds.query('UPDATE crm.properties SET "agencyId" = $1 WHERE "agencyId" = $2', [keep.id, dupe.id]);
        await ds.query('UPDATE auth.agencies SET status = \'inactive\' WHERE id = $1', [dupe.id]);
      }
      mergedCount++;
    }
  }

  console.log(`\nAgency merge: ${mergedCount} duplicates merged.`);
  await ds.destroy();
}

main().catch(e => { console.error('Cleanup failed:', e); process.exit(1); });
