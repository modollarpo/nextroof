// ============================================================
// NextRoof — Contractor Marketplace Seed Script
// Populates a starter set of verified contractors (with real
// PostGIS geo-locations) so the local matching feature returns
// live results out of the box.
//
// Idempotent: skips entirely if the contractors table already
// contains rows.
//
// Usage:
//   npx tsx src/seed-contractors.ts
// ============================================================

import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';

const DATABASE_URL = process.env.DATABASE_URL;

// [lat, lon] centres for each contractor's service area
const SAMPLE_CONTRACTORS = [
  {
    businessName: 'London Spark Electrical',
    trades: ['electrician', 'roofer'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'London',
    postcode: 'SW1A 1AA',
    lat: 51.5014, lon: -0.1419,
    rating: 4.8, ratingCount: 212, jobsCompleted: 212,
    hourlyRate: 75, currency: 'GBP',
  },
  {
    businessName: 'Thames Plumbing Co',
    trades: ['plumber'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'London',
    postcode: 'EC1A 1BB',
    lat: 51.5175, lon: -0.1070,
    rating: 4.6, ratingCount: 184, jobsCompleted: 184,
    hourlyRate: 68, currency: 'GBP',
  },
  {
    businessName: 'Capital Carpentry',
    trades: ['carpenter', 'painter'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'London',
    postcode: 'E1 6AN',
    lat: 51.5208, lon: -0.0764,
    rating: 4.5, ratingCount: 97, jobsCompleted: 97,
    hourlyRate: 55, currency: 'GBP',
  },
  {
    businessName: 'Manchester Heating Pros',
    trades: ['plumber', 'electrician'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'Manchester',
    postcode: 'M1 1AE',
    lat: 53.4808, lon: -2.2426,
    rating: 4.7, ratingCount: 143, jobsCompleted: 143,
    hourlyRate: 62, currency: 'GBP',
  },
  {
    businessName: 'Brum Builders & Roofing',
    trades: ['roofer', 'carpenter'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'Birmingham',
    postcode: 'B1 1AA',
    lat: 52.4775, lon: -1.9035,
    rating: 4.4, ratingCount: 76, jobsCompleted: 76,
    hourlyRate: 50, currency: 'GBP',
  },
  {
    businessName: 'Glasgow Gas & Heating',
    trades: ['electrician', 'plumber'],
    regionCodes: ['GB'],
    countryCode: 'GB',
    city: 'Glasgow',
    postcode: 'G1 1AA',
    lat: 55.8609, lon: -4.2514,
    rating: 4.9, ratingCount: 158, jobsCompleted: 158,
    hourlyRate: 70, currency: 'GBP',
  },
  {
    businessName: 'Lagos Elite Maintenance',
    trades: ['painter', 'carpenter'],
    regionCodes: ['NG'],
    countryCode: 'NG',
    city: 'Lagos',
    postcode: '101001',
    lat: 6.5244, lon: 3.3792,
    rating: 4.3, ratingCount: 54, jobsCompleted: 54,
    hourlyRate: 28, currency: 'NGN',
  },
  {
    businessName: 'Nairobi Property Care',
    trades: ['cleaner', 'painter'],
    regionCodes: ['KE'],
    countryCode: 'KE',
    city: 'Nairobi',
    postcode: '00100',
    lat: -1.2864, lon: 36.8172,
    rating: 4.6, ratingCount: 89, jobsCompleted: 89,
    hourlyRate: 18, currency: 'KES',
  },
];

async function seed() {
  if (!DATABASE_URL) { console.error('DATABASE_URL is required'); process.exit(1); }
  console.log('Connecting to database...');
  const ds = new DataSource({
    type: 'postgres',
    url: DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });
  await ds.initialize();
  console.log('Connected.');

  const qr = ds.createQueryRunner();
  await qr.connect();

  try {
    const existing = await qr.query(`SELECT COUNT(*)::int AS c FROM contractors.contractors`);
    if (existing[0]?.c > 0) {
      console.log(`\n⚠  contractors.contractors already has ${existing[0].c} row(s). Skipping seed.\n`);
      await ds.destroy();
      return;
    }

    for (const c of SAMPLE_CONTRACTORS) {
      const id = randomUUID();
      await qr.query(
        `INSERT INTO contractors.contractors
          (id, "userId", "businessName", trades, "regionCodes",
           phone, email, "addressLine1", city, postcode, "countryCode",
           "geoPoint", status, rating, "ratingCount", "jobsCompleted",
           "hourlyRate", currency, "insuranceRef", "insuranceExpiry",
           bio, "verifiedAt", "createdAt", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
           ST_GeomFromText($12, 4326), 'active', $13,$14,$15,
           $16,$17,$18,$19,
           $20, NOW(), NOW(), NOW())`,
        [
          id, randomUUID(), c.businessName, c.trades, c.regionCodes,
          '+44 20 0000 0000', `${c.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@example.com`,
          '1 High Street', c.city, c.postcode, c.countryCode,
          `SRID=4326;POINT(${c.lon} ${c.lat})`,
          c.rating, c.ratingCount, c.jobsCompleted,
          c.hourlyRate, c.currency, 'INS-PL-0001', '2027-06-30T00:00:00Z',
          `Licensed ${c.trades.join(' & ')} serving ${c.postcode} and surrounding areas.`,
        ],
      );
      console.log(`  ✓ ${c.businessName} (${c.trades.join(', ')}) @ ${c.lat},${c.lon}`);
    }

    console.log(`\n✓  Seeded ${SAMPLE_CONTRACTORS.length} verified contractors with geo-locations.\n`);
  } catch (err) {
    console.error('Contractor seed failed:', err);
    throw err;
  } finally {
    await qr.release();
    await ds.destroy();
  }
}

seed().catch(() => process.exit(1));
