// ============================================================
// Cleanup: Deduplicate portal-import agents and brand agencies
//
// This script:
//   1. Finds the NextRoof platform agent (imports@nextroof.co.uk)
//   2. Repoints all properties attributed to portal-import scraped
//      agents to the NextRoof platform agent
//   3. Soft-deletes (deletedAt) those scraped agents
//   4. Merges duplicate brand agencies (same normalized name)
//
// Usage:
//   DATABASE_URL="postgresql://..." npx tsx scripts/cleanup-duplicate-agents.ts [--dry-run]
// ============================================================

import { DataSource } from 'typeorm';

const DRY_RUN = process.argv.includes('--dry-run');
const DATABASE_URL = process.env.DATABASE_URL;

/** Collapse a brand/branch name to its 2-token core for dedup. */
function normaliseAgencyName(name: string): string {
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
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });
  await ds.initialize();
  console.log('Connected to database.');
  if (DRY_RUN) console.log('*** DRY RUN — no changes will be written ***');

  // ── 1. Resolve the NextRoof platform agent ──────────────────────
  const nrAgent = await ds.query(
    `SELECT id, email, "agencyId" FROM auth.users WHERE email = $1 AND "deletedAt" IS NULL LIMIT 1`,
    ['imports@nextroof.co.uk'],
  );
  let nrAgentId: string;
  if (nrAgent.length) {
    nrAgentId = nrAgent[0].id;
    console.log(`\n✓  NextRoof platform agent found: ${nrAgentId}`);
  } else {
    // Fall back to any agent under the nextroof-hq agency, or create one
    const hq = await ds.query(`SELECT id FROM auth.agencies WHERE slug = 'nextroof-hq' LIMIT 1`);
    const agencyId = hq.length ? hq[0].id : (await ds.query(`SELECT id FROM auth.agencies WHERE status = 'active' ORDER BY "createdAt" ASC LIMIT 1`))[0]?.id;
    if (!agencyId) { console.error('No agency found to home the platform agent'); process.exit(1); }
    const inserted = await ds.query(
      `INSERT INTO auth.users ("agencyId", email, "passwordHash", role, "firstName", "lastName", phone, status, "isActive", "regionCode", preferences)
       VALUES ($1, 'imports@nextroof.co.uk', '', 'agent', 'NextRoof', 'Imports', NULL, 'active', true, 'GB', '{"company":"NextRoof","source":"platform-agent"}'::jsonb)
       ON CONFLICT (email) DO UPDATE SET "updatedAt" = NOW()
       RETURNING id`,
      [agencyId],
    );
    nrAgentId = inserted[0].id;
    console.log(`\n✓  Created NextRoof platform agent: ${nrAgentId}`);
  }

  // ── 2. Find portal-import scraped agents ────────────────────────
  const scrapedAgents = await ds.query(
    `SELECT id, "agencyId", email, "firstName", "lastName", preferences
     FROM auth.users
     WHERE role = 'agent'
       AND "deletedAt" IS NULL
       AND preferences->>'source' = 'portal-import'`,
  );
  console.log(`\nFound ${scrapedAgents.length} portal-import scraped agents to clean up.`);

  let repointedCount = 0;
  let deactivatedCount = 0;

  for (const agent of scrapedAgents) {
    if (agent.id === nrAgentId) continue; // skip the platform agent itself

    // Repoint properties attributed to this scraped agent to the platform agent
    const propResult = await ds.query(
      `UPDATE crm.properties SET "agentId" = $1 WHERE "agentId" = $2`,
      [nrAgentId, agent.id],
    );
    const repointed = propResult.rowCount ?? 0;
    repointedCount += repointed;

    // Also update the public properties.properties mirror
    await ds.query(
      `UPDATE properties.properties SET "agentId" = $1 WHERE "agentId" = $2`,
      [nrAgentId, agent.id],
    ).catch(() => {});

    // Soft-delete the scraped agent
    if (!DRY_RUN) {
      await ds.query(
        `UPDATE auth.users SET "deletedAt" = NOW(), status = 'inactive' WHERE id = $1`,
        [agent.id],
      );
    }
    deactivatedCount++;

    if (repointed > 0) {
      console.log(`  → ${agent.email || agent.id}: repointed ${repointed} properties, deactivated`);
    } else {
      console.log(`  → ${agent.email || agent.id}: no properties (just deactivated)`);
    }
  }

  console.log(`\nAgent cleanup: ${repointedCount} properties repointed, ${deactivatedCount} agents deactivated.`);

  // ── 3. Merge duplicate brand agencies ───────────────────────────
  const allAgencies = await ds.query(
    `SELECT id, name, slug, "createdAt" FROM auth.agencies WHERE status = 'active' ORDER BY "createdAt" ASC`,
  );
  const brandMap = new Map<string, typeof allAgencies>();
  for (const a of allAgencies) {
    const key = normaliseAgencyName(a.name);
    if (!key) continue;
    if (!brandMap.has(key)) brandMap.set(key, []);
    brandMap.get(key)!.push(a);
  }

  let mergedCount = 0;
  for (const [key, group] of brandMap) {
    if (group.length <= 1) continue;
    // Keep the oldest agency, repoint the rest
    const keep = group[0];
    const dupes = group.slice(1);
    for (const dupe of dupes) {
      console.log(`  Merging "${dupe.name}" (${dupe.id}) into "${keep.name}" (${keep.id})`);
      if (!DRY_RUN) {
        // Repoint users
        await ds.query(`UPDATE auth.users SET "agencyId" = $1 WHERE "agencyId" = $2`, [keep.id, dupe.id]);
        // Repoint properties
        await ds.query(`UPDATE crm.properties SET "agencyId" = $1 WHERE "agencyId" = $2`, [keep.id, dupe.id]);
        await ds.query(`UPDATE properties.properties SET "agencyId" = $1 WHERE "agencyId" = $2`, [keep.id, dupe.id]).catch(() => {});
        // Deactivate the duplicate agency
        await ds.query(`UPDATE auth.agencies SET status = 'inactive', slug = slug || '-' || EXTRACT(EPOCH FROM NOW())::int WHERE id = $1`, [dupe.id]);
      }
      mergedCount++;
    }
  }

  console.log(`\nAgency merge: ${mergedCount} duplicate agencies merged.`);
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log(`  CLEANUP ${DRY_RUN ? 'DRY RUN' : 'COMPLETE'}`);
  console.log(`  Agents: ${deactivatedCount} deactivated, ${repointedCount} properties repointed`);
  console.log(`  Agencies: ${mergedCount} duplicates merged`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  await ds.destroy();
}

main().catch(e => { console.error('Cleanup failed:', e); process.exit(1); });
