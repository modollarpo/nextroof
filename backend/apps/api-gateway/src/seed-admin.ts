// ============================================================
// NextRoof — Admin Seed Script
// Creates the initial super_admin and demo agency.
//
// Usage:
//   DATABASE_URL="postgresql://..." ADMIN_PASSWORD="..." npx tsx src/seed-admin.ts
// ============================================================

import { DataSource } from 'typeorm';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

const ADMIN_EMAIL    = process.env.ADMIN_EMAIL    || 'admin@nextroof.co.uk';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const ADMIN_FIRST    = process.env.ADMIN_FIRST    || 'Super';
const ADMIN_LAST     = process.env.ADMIN_LAST     || 'Admin';
const AGENCY_NAME    = process.env.AGENCY_NAME    || 'NextRoof HQ';
const DATABASE_URL   = process.env.DATABASE_URL;

async function seed() {
  if (!DATABASE_URL || !ADMIN_PASSWORD) { console.error('DATABASE_URL and ADMIN_PASSWORD are required'); process.exit(1); }
  console.log('Connecting to database...');
  const ds = new DataSource({
    type: 'postgres',
    url: DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  await ds.initialize();
  console.log('Connected.');

  const queryRunner = ds.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    // ── 1. Check if super_admin already exists ────────────
    const existingAdmin = await queryRunner.query(
      `SELECT id FROM auth.users WHERE email = $1 LIMIT 1`,
      [ADMIN_EMAIL.toLowerCase()],
    );

    if (existingAdmin.length > 0) {
      console.log(`\n⚠  User ${ADMIN_EMAIL} already exists (id: ${existingAdmin[0].id}). Skipping.`);
      await queryRunner.rollbackTransaction();
      await ds.destroy();
      return;
    }

    // ── 2. Create agency ──────────────────────────────────
    const agencyId = crypto.randomUUID();
    const agencySlug = 'nextroof-hq';

    await queryRunner.query(
      `INSERT INTO auth.agencies (id, name, slug, status, plan, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, 'active', 'enterprise', NOW(), NOW())`,
      [agencyId, AGENCY_NAME, agencySlug],
    );
    console.log(`\n✓  Agency created: ${AGENCY_NAME} (${agencyId})`);

    // ── 3. Create super_admin user ────────────────────────
    const userId = crypto.randomUUID();
    const passwordHash = await argon2.hash(ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await queryRunner.query(
      `INSERT INTO auth.users (id, "agencyId", email, "passwordHash", role, "firstName", "lastName",
       status, "isActive", "regionCode", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, 'super_admin', $5, $6, 'active', true, 'GB', NOW(), NOW())`,
      [userId, agencyId, ADMIN_EMAIL.toLowerCase(), passwordHash, ADMIN_FIRST, ADMIN_LAST],
    );
    console.log(`✓  Super admin created: ${ADMIN_EMAIL} (${userId})`);

    // ── 4. Create wallet for admin ────────────────────────
    await queryRunner.query(
      `INSERT INTO payments.wallets (id, "ownerId", "ownerType", currency, "regionCode", "ledgerRef", "createdAt", "updatedAt")
       VALUES ($1, $2, 'agency', 'GBP', 'GB', $3, NOW(), NOW())`,
      [crypto.randomUUID(), userId, crypto.randomUUID()],
    );
    console.log('✓  Admin wallet created');

    await queryRunner.commitTransaction();

    console.log('\n═══════════════════════════════════════════════');
    console.log('  SEED COMPLETE — Super Admin Credentials');
    console.log('═══════════════════════════════════════════════');
    console.log(`  Email:    ${ADMIN_EMAIL}`);
    console.log(`  Password: ${ADMIN_PASSWORD}`);
    console.log(`  Role:     super_admin`);
    console.log(`  Agency:   ${AGENCY_NAME} (${agencyId})`);
    console.log(`  User ID:  ${userId}`);
    console.log('═══════════════════════════════════════════════\n');
    console.log('⚠  Change this password immediately in production!\n');

  } catch (err) {
    await queryRunner.rollbackTransaction();
    console.error('Seed failed:', err);
    throw err;
  } finally {
    await queryRunner.release();
    await ds.destroy();
  }
}

seed().catch(() => process.exit(1));
