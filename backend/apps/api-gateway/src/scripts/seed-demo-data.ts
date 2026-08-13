// ============================================================
// NextRoof — Comprehensive Demo Data Seeder v2
// Populates the database with realistic agencies, users,
// properties, media, tenancies, leads, and viewings.
//
// Usage:
//   DATABASE_URL="postgresql://..." npm run seed:demo
//   FORCE_SEED=1 DATABASE_URL="..." npm run seed:demo   (append to existing data)
// ============================================================

import { DataSource } from 'typeorm';
import * as crypto from 'crypto';

const DATABASE_URL = process.env.DATABASE_URL;
const FORCE_SEED = process.env.FORCE_SEED === '1';

function uuid(): string { return crypto.randomUUID(); }
function pastDate(daysAgo: number): Date { return new Date(Date.now() - daysAgo * 86400000); }
function futureDate(daysAhead: number): Date { return new Date(Date.now() + daysAhead * 86400000); }

// Reliable public-domain sample MP4s (Google sample bucket — CORS-friendly,
// streamable). Used to demonstrate the property video gallery.
const SAMPLE_VIDEOS = [
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
];

// Floor-plan images (mirrors the Savills "Floorplan" gallery tab). Rendered via
// a plain <img>, so any URL works without Next image remote-pattern config.
const SAMPLE_FLOOR_PLANS = [
  { url: 'https://placehold.co/1200x900?text=Ground+Floor+Plan', title: 'Ground Floor' },
  { url: 'https://placehold.co/1200x900?text=First+Floor+Plan', title: 'First Floor' },
  { url: 'https://placehold.co/1200x900?text=Second+Floor+Plan', title: 'Second Floor' },
];

const UNSPLASH = {
  apartment: [
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1200&q=80',
    'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&q=80',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1200&q=80',
    'https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=1200&q=80',
    'https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=1200&q=80',
    'https://images.unsplash.com/photo-1565182999561-18d7dc61c393?w=1200&q=80',
  ],
  house: [
    'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=1200&q=80',
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=80',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=80',
    'https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=1200&q=80',
    'https://images.unsplash.com/photo-1416331108676-a22ccb276e35?w=1200&q=80',
    'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?w=1200&q=80',
  ],
  penthouse: [
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80',
    'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?w=1200&q=80',
    'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&q=80',
    'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1200&q=80',
  ],
  studio: [
    'https://images.unsplash.com/photo-1554995207-c18c203602cb?w=1200&q=80',
    'https://images.unsplash.com/photo-1630699144867-37acec97df5a?w=1200&q=80',
    'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=1200&q=80',
  ],
  terraced: [
    'https://images.unsplash.com/photo-1605276374104-dee2a0ed3cd6?w=1200&q=80',
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=80',
    'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=1200&q=80',
  ],
  detached: [
    'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=1200&q=80',
    'https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=1200&q=80',
    'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1200&q=80',
  ],
};

function pick<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, n);
}

async function seed() {
  if (!DATABASE_URL) { console.error('DATABASE_URL is required'); process.exit(1); }
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║   NextRoof — Comprehensive Demo Data Seeder  ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`Database: ${DATABASE_URL.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')}`);
  console.log(`Force seed: ${FORCE_SEED}`);

  const ds = new DataSource({
    type: 'postgres',
    url: DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });

  await ds.initialize();
  console.log('✓ Connected to database');

  const qr = ds.createQueryRunner();
  await qr.connect();
  await qr.startTransaction();

  // ── RESET: wipe previously-seeded demo rows so re-runs are idempotent ──
  console.log('▸ Resetting previously-seeded demo data...');
  const RESET_TABLES = [
    'payments.transactions',
    'payments.wallets',
    'portal.property_views',
    'portal.saved_properties',
    'portal.saved_searches',
    'kiki.predictions',
    'tenancy.rent_schedule',
    'tenancy.maintenance_requests',
    'tenancy.tenants',
    'tenancy.tenancies',
    'contracts.signatures',
    'contracts.contracts',
    'compliance.compliance_checks',
    'compliance.property_documents',
    'contractors.jobs',
    'contractors.contractors',
    'crm.tasks',
    'crm.offers',
    'crm.viewings',
    'crm.media',
    'crm.leads',
    'crm.clients',
    'crm.communications',
    'crm.properties',
    'properties.properties',
    'auth.users',
    'auth.agencies',
  ];
  for (const table of RESET_TABLES) {
    await qr.query(`DELETE FROM ${table}`).catch((err) => {
      console.warn(`  ⚠ could not clear ${table}: ${err.message}`);
    });
  }
  console.log(`  ✓ cleared ${RESET_TABLES.length} tables`);

  // Ensure the public portal table carries the videos column (idempotent —
  // keeps the API resilient even if the migration job hasn't run yet).
  await qr.query(`
    ALTER TABLE properties.properties
    ADD COLUMN IF NOT EXISTS "videos" jsonb NOT NULL DEFAULT '[]'::jsonb;
  `).catch(() => {});

  // Ensure the public portal table carries the floorPlans column (idempotent).
  await qr.query(`
    ALTER TABLE properties.properties
    ADD COLUMN IF NOT EXISTS "floorPlans" jsonb NOT NULL DEFAULT '[]'::jsonb;
  `).catch(() => {});

  // Ensure the public portal table carries the property-detail columns
  // (tenure, service charges, documents, completion info) — idempotent.
  await qr.query(`
    ALTER TABLE properties.properties
    ADD COLUMN IF NOT EXISTS "tenure"         TEXT,
    ADD COLUMN IF NOT EXISTS "serviceCharge"  NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS "groundRent"     NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS "documents"      jsonb NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS "completionDate" TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS "completionYear" SMALLINT,
    ADD COLUMN IF NOT EXISTS "unitsAvailable" SMALLINT,
    ADD COLUMN IF NOT EXISTS "developer"      TEXT;
  `).catch(() => {});

  try {
    if (!FORCE_SEED) {
      const existing = await qr.query('SELECT id FROM crm.properties LIMIT 1');
      if (existing.length > 0) {
        console.log('⚠ Properties already exist. Use FORCE_SEED=1 to seed anyway. Skipping.');
        await qr.rollbackTransaction();
        await ds.destroy();
        return;
      }
    }

    // ── 1. AGENCIES ─────────────────────────────────────────
    console.log('\n▸ Seeding agencies...');
    const agencies = [
      { id: uuid(), name: 'NextRoof Premier', slug: 'nextroof-premier', plan: 'enterprise' },
      { id: uuid(), name: 'London Living Estates', slug: 'london-living', plan: 'professional' },
      { id: uuid(), name: 'Naija Home Finders', slug: 'naija-home', plan: 'starter' },
    ];

    for (const a of agencies) {
      await qr.query(
        `INSERT INTO auth.agencies (id, name, slug, status, plan, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, 'active', $4, NOW(), NOW()) ON CONFLICT (slug) DO NOTHING`,
        [a.id, a.name, a.slug, a.plan],
      );
    }
    const agencyId = agencies[0].id;
    console.log(`  ✓ ${agencies.length} agencies`);

    // ── 2. USERS ────────────────────────────────────────────
    console.log('▸ Seeding users...');
    const users: Array<{ id: string; email: string; role: string; first: string; last: string; regionCode: string; phone?: string }> = [
      { id: uuid(), email: 'admin@nextroof.co.uk', role: 'admin', first: 'Sarah', last: 'Chen', regionCode: 'GB', phone: '+442071234500' },
      { id: uuid(), email: 'agent.tom@nextroof.co.uk', role: 'agent', first: 'Tom', last: 'Richards', regionCode: 'GB', phone: '+442071234501' },
      { id: uuid(), email: 'agent.amara@nextroof.co.uk', role: 'agent', first: 'Amara', last: 'Okafor', regionCode: 'NG', phone: '+2348011112222' },
      { id: uuid(), email: 'landlord.james@demo.com', role: 'landlord', first: 'James', last: 'Whitfield', regionCode: 'GB', phone: '+442071234502' },
      { id: uuid(), email: 'landlord.fatima@demo.com', role: 'landlord', first: 'Fatima', last: 'Al-Hassan', regionCode: 'GB', phone: '+442071234503' },
      { id: uuid(), email: 'tenant.mike@demo.com', role: 'tenant', first: 'Mike', last: 'Johnson', regionCode: 'GB', phone: '+447700100001' },
      { id: uuid(), email: 'tenant.aisha@demo.com', role: 'tenant', first: 'Aisha', last: 'Bello', regionCode: 'NG', phone: '+2348012345678' },
      { id: uuid(), email: 'tenant.emma@demo.com', role: 'tenant', first: 'Emma', last: 'Williams', regionCode: 'GB', phone: '+447700100003' },
      { id: uuid(), email: 'tenant.david@demo.com', role: 'tenant', first: 'David', last: 'Martinez', regionCode: 'US', phone: '+12125551234' },
      { id: uuid(), email: 'contractor.steve@demo.com', role: 'contractor', first: 'Steve', last: 'Mitchell', regionCode: 'GB', phone: '+447700200001' },
      { id: uuid(), email: 'contractor.maria@demo.com', role: 'contractor', first: 'Maria', last: 'Garcia', regionCode: 'GB', phone: '+447700200002' },
      { id: uuid(), email: 'contractor.seun@demo.com', role: 'contractor', first: 'Seun', last: 'Balogun', regionCode: 'NG', phone: '+2348023456789' },
    ];

    for (const u of users) {
      await qr.query(
        `INSERT INTO auth.users (id, "agencyId", email, "passwordHash", role, "firstName", "lastName", phone, status, "isActive", "regionCode", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, 'demo_hash', $4, $5, $6, $7, 'active', true, $8, NOW(), NOW())
         ON CONFLICT (email) DO NOTHING`,
        [u.id, agencyId, u.email, u.role, u.first, u.last, u.phone || null, u.regionCode],
      );
    }
    console.log(`  ✓ ${users.length} users`);

    const agentTom = users.find(u => u.email === 'agent.tom@nextroof.co.uk')!.id;
    const agentAmara = users.find(u => u.email === 'agent.amara@nextroof.co.uk')!.id;
    const landlordJames = users.find(u => u.email === 'landlord.james@demo.com')!.id;
    const landlordFatima = users.find(u => u.email === 'landlord.fatima@demo.com')!.id;
    const tenantMike = users.find(u => u.email === 'tenant.mike@demo.com')!.id;
    const tenantAisha = users.find(u => u.email === 'tenant.aisha@demo.com')!.id;
    const tenantEmma = users.find(u => u.email === 'tenant.emma@demo.com')!.id;
    const tenantDavid = users.find(u => u.email === 'tenant.david@demo.com')!.id;
    const contractorSteve = users.find(u => u.email === 'contractor.steve@demo.com')!.id;
    const contractorMaria = users.find(u => u.email === 'contractor.maria@demo.com')!.id;
    const contractorSeun = users.find(u => u.email === 'contractor.seun@demo.com')!.id;

    // ── 3. PROPERTIES ───────────────────────────────────────
    console.log('▸ Seeding properties...');
    const properties = [
      // UK — For Rent
      {
        id: uuid(), agentId: agentTom, landlordId: landlordJames,
        externalRef: 'NR-UK-001', listingType: 'rent', propertyType: 'apartment',
        bedrooms: 2, bathrooms: 2, price: 2400, currency: 'GBP',
        addressLine1: '1 Canada Square, Canary Wharf', addressLine2: 'North Colonnade', city: 'London', postcode: 'E14 5AB',
        countryCode: 'GB', regionCode: 'GB', sqm: 78, yearBuilt: 2018, epcRating: 'B',
        councilTaxBand: 'F', tenure: 'Leasehold', serviceCharge: 4200, groundRent: 350,
        features: ['concierge', 'gym', 'river views', 'underfloor heating'],
        description: 'Stunning 2-bed apartment with panoramic Thames views, resident gym, and 24/7 concierge. Minutes from Canary Wharf Elizabeth line station.',
        status: 'live', publishedAt: pastDate(30), viewCount: 342,
        videos: [SAMPLE_VIDEOS[0]],
        virtualTourUrl: 'https://www.kuula.co/share/NRUK001',
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-001-epc.pdf' },
          { id: uuid(), name: 'Leasehold Pack', url: 'https://storage.nextroof.co.uk/docs/NR-UK-001-lease.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.0196, 51.5054] },
      },
      {
        id: uuid(), agentId: agentTom, landlordId: landlordFatima,
        externalRef: 'NR-UK-002', listingType: 'rent', propertyType: 'apartment',
        bedrooms: 1, bathrooms: 1, price: 1650, currency: 'GBP',
        addressLine1: '45 Shoreditch High Street', addressLine2: 'Flat 12', city: 'London', postcode: 'E1 6JE',
        countryCode: 'GB', regionCode: 'GB', sqm: 52, yearBuilt: 2020, epcRating: 'A',
        councilTaxBand: 'E', tenure: 'Leasehold', serviceCharge: 1800, groundRent: 250,
        features: ['smart home', 'balcony', 'bike storage', 'co-working space'],
        description: 'Stylish 1-bed in the heart of Shoreditch. Floor-to-ceiling windows, private balcony overlooking the city, and access to rooftop co-working.',
        status: 'live', publishedAt: pastDate(14), viewCount: 187,
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-002-epc.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.0760, 51.5256] },
      },
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordJames,
        externalRef: 'NR-UK-003', listingType: 'rent', propertyType: 'house',
        bedrooms: 4, bathrooms: 3, price: 3200, currency: 'GBP',
        addressLine1: '28 Kew Gardens Road', city: 'Richmond', postcode: 'TW9 3AH',
        countryCode: 'GB', regionCode: 'GB', sqm: 165, yearBuilt: 1935, epcRating: 'C',
        councilTaxBand: 'G', tenure: 'Freehold',
        features: ['garden', 'garage', 'period features', 'off-street parking'],
        description: 'Beautiful Edwardian family home with mature rear garden, original fireplaces, and double garage. Walking distance to Kew Gardens station.',
        status: 'live', publishedAt: pastDate(7), viewCount: 98,
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-003-epc.pdf' },
          { id: uuid(), name: 'Freehold Title Deeds', url: 'https://storage.nextroof.co.uk/docs/NR-UK-003-title.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.2905, 51.4774] },
      },
      // UK — For Sale
      {
        id: uuid(), agentId: agentTom, landlordId: landlordFatima,
        externalRef: 'NR-UK-004', listingType: 'sale', propertyType: 'penthouse',
        bedrooms: 3, bathrooms: 3, price: 1250000, currency: 'GBP',
        addressLine1: 'One Park Drive, Canary Wharf', addressLine2: 'Apartment 45', city: 'London', postcode: 'E14 9GG',
        countryCode: 'GB', regionCode: 'GB', sqm: 135, yearBuilt: 2021, epcRating: 'A',
        councilTaxBand: 'H', tenure: 'Leasehold', serviceCharge: 9800, groundRent: 950,
        features: ['panoramic views', 'smart home', 'private terrace', 'concierge', 'pool'],
        description: 'Exceptional penthouse in the iconic One Park Drive. 270-degree views across London, private terrace, and access to residents pool and cinema.',
        status: 'live', publishedAt: pastDate(21), viewCount: 567,
        videos: [SAMPLE_VIDEOS[1], SAMPLE_VIDEOS[2]],
        virtualTourUrl: 'https://www.kuula.co/share/NRUK004',
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-004-epc.pdf' },
          { id: uuid(), name: 'Leasehold Pack', url: 'https://storage.nextroof.co.uk/docs/NR-UK-004-lease.pdf' },
          { id: uuid(), name: 'Marketing Brochure', url: 'https://storage.nextroof.co.uk/docs/NR-UK-004-brochure.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.0183, 51.5025] },
      },
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordJames,
        externalRef: 'NR-UK-005', listingType: 'sale', propertyType: 'terraced',
        bedrooms: 3, bathrooms: 2, price: 585000, currency: 'GBP',
        addressLine1: '14 Columbia Road', city: 'London', postcode: 'E2 7RG',
        countryCode: 'GB', regionCode: 'GB', sqm: 105, yearBuilt: 1890, epcRating: 'D',
        councilTaxBand: 'E', tenure: 'Freehold',
        features: ['period features', 'garden', 'loft conversion', 'sash windows'],
        description: 'Charming Victorian terraced house on Columbia Road. Original features throughout, south-facing garden, and moments from the famous flower market.',
        status: 'live', publishedAt: pastDate(45), viewCount: 234,
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-005-epc.pdf' },
          { id: uuid(), name: 'Freehold Title Deeds', url: 'https://storage.nextroof.co.uk/docs/NR-UK-005-title.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.0580, 51.5268] },
      },
      // Nigeria — For Rent
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordFatima,
        externalRef: 'NR-NG-001', listingType: 'rent', propertyType: 'apartment',
        bedrooms: 3, bathrooms: 3, price: 4500000, currency: 'NGN',
        addressLine1: '15 Admiralty Way, Lekki Phase 1', addressLine2: 'The Haven Estate', city: 'Lagos', postcode: '106101',
        countryCode: 'NG', regionCode: 'NG', sqm: 180, yearBuilt: 2022, epcRating: 'B',
        features: ['serviced', 'generator', 'swimming pool', '24hr security', 'parking'],
        description: 'Luxurious 3-bed serviced apartment in Lekki. Full backup generator, Olympic-size pool, and round-the-clock security. Close to Palms Shopping Centre.',
        status: 'live', publishedAt: pastDate(10), viewCount: 445,
        documents: [
          { id: uuid(), name: 'Tenancy Information Pack', url: 'https://storage.nextroof.co.uk/docs/NR-NG-001-pack.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [3.4670, 6.4315] },
      },
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordJames,
        externalRef: 'NR-NG-002', listingType: 'sale', propertyType: 'detached',
        bedrooms: 5, bathrooms: 4, price: 150000000, currency: 'NGN',
        addressLine1: '7 Banana Island Road', city: 'Lagos', postcode: '101241',
        countryCode: 'NG', regionCode: 'NG', sqm: 450, yearBuilt: 2023, epcRating: 'A',
        features: ['smart home', 'cinema room', 'swimming pool', 'CCTV', 'staff quarters'],
        description: 'Prestigious 5-bed detached home on Banana Island. Smart home automation, private cinema, infinity pool, and dedicated staff quarters.',
        status: 'live', publishedAt: pastDate(3), viewCount: 892,
        videos: [SAMPLE_VIDEOS[3]],
        virtualTourUrl: 'https://www.kuula.co/share/NRNG002',
        documents: [
          { id: uuid(), name: 'Certificate of Occupancy', url: 'https://storage.nextroof.co.uk/docs/NR-NG-002-c-of-o.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [3.4700, 6.4280] },
      },
      // US — For Rent
      {
        id: uuid(), agentId: agentTom, landlordId: landlordFatima,
        externalRef: 'NR-US-001', listingType: 'rent', propertyType: 'apartment',
        bedrooms: 2, bathrooms: 2, price: 4200, currency: 'USD',
        addressLine1: '200 Water Street, DUMBO', addressLine2: 'Unit 12B', city: 'New York', postcode: '11201',
        countryCode: 'US', regionCode: 'US', sqm: 95, yearBuilt: 2019, epcRating: 'A',
        features: ['rooftop', 'doorman', 'gym', 'bike room', 'harbour views'],
        description: 'Sleek 2-bed in converted DUMBO warehouse. Exposed brick, harbour views, and full-service amenities including rooftop lounge.',
        status: 'live', publishedAt: pastDate(5), viewCount: 321,
        documents: [
          { id: uuid(), name: 'Building Lease Summary', url: 'https://storage.nextroof.co.uk/docs/NR-US-001-lease.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-73.9880, 40.7033] },
      },
      // UK — Draft / Coming Soon
      {
        id: uuid(), agentId: agentTom, landlordId: landlordJames,
        externalRef: 'NR-UK-006', listingType: 'rent', propertyType: 'studio',
        bedrooms: 1, bathrooms: 1, price: 1100, currency: 'GBP',
        addressLine1: '9 Highgate High Street', addressLine2: 'Flat 3', city: 'London', postcode: 'N6 5JT',
        countryCode: 'GB', regionCode: 'GB', sqm: 35, yearBuilt: 2015, epcRating: 'B',
        councilTaxBand: 'B', tenure: 'Leasehold', serviceCharge: 900, groundRent: 150,
        features: ['furnished', 'bills included', 'close to tube'],
        description: 'Compact studio perfect for young professionals. Furnished, bills included, and 2 minutes from Archway tube.',
        status: 'draft', viewCount: 0,
        geoPoint: { type: 'Point', coordinates: [-0.1440, 51.5723] },
      },
      // UK — Let (rented out)
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordFatima,
        externalRef: 'NR-UK-007', listingType: 'rent', propertyType: 'apartment',
        bedrooms: 2, bathrooms: 1, price: 1850, currency: 'GBP',
        addressLine1: '33 Battersea Power Station', addressLine2: 'Battersea Roof Gardens', city: 'London', postcode: 'SW11 8BZ',
        countryCode: 'GB', regionCode: 'GB', sqm: 72, yearBuilt: 2022, epcRating: 'A',
        councilTaxBand: 'E', tenure: 'Leasehold', serviceCharge: 3600, groundRent: 400,
        features: ['concierge', 'gym', 'riverside walk', 'apple store nearby'],
        description: 'Modern 2-bed in the iconic Battersea Power Station development. riverside living with world-class amenities on your doorstep.',
        status: 'let', publishedAt: pastDate(60), viewCount: 1200,
        documents: [
          { id: uuid(), name: 'EPC Certificate', url: 'https://storage.nextroof.co.uk/docs/NR-UK-007-epc.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.1445, 51.4819] },
      },
      // UK — Sold
      {
        id: uuid(), agentId: agentTom, landlordId: landlordJames,
        externalRef: 'NR-UK-008', listingType: 'sale', propertyType: 'terraced',
        bedrooms: 2, bathrooms: 1, price: 425000, currency: 'GBP',
        addressLine1: '8 Bellenden Road', city: 'London', postcode: 'SE15 4QN',
        countryCode: 'GB', regionCode: 'GB', sqm: 75, yearBuilt: 1895, epcRating: 'D',
        councilTaxBand: 'D', tenure: 'Freehold',
        features: ['period features', 'garden', 'open plan kitchen'],
        description: 'Characterful 2-bed Victorian terrace on sought-after Bellenden Road. Open-plan kitchen/diner and walled rear garden.',
        status: 'sold', publishedAt: pastDate(90), viewCount: 678,
        geoPoint: { type: 'Point', coordinates: [-0.0690, 51.4660] },
      },
      // New Builds / Off-Plan (New Homes page)
      {
        id: uuid(), agentId: agentTom, landlordId: landlordJames,
        externalRef: 'NR-UK-009', listingType: 'new_build', propertyType: 'apartment',
        bedrooms: 2, bathrooms: 2, price: 725000, currency: 'GBP',
        addressLine1: 'Riverlight, Nine Elms Lane', addressLine2: 'Phase 2, Plot 21', city: 'London', postcode: 'SW8 5DE',
        countryCode: 'GB', regionCode: 'GB', sqm: 89, yearBuilt: 2025, epcRating: 'B',
        councilTaxBand: 'E', tenure: 'Leasehold', serviceCharge: 3200, groundRent: 500,
        features: ['warranty', 'gym', 'concierge', 'riverside'],
        description: 'Brand new 2-bed at Riverlight Nine Elms. 10-year build warranty, residents gym, concierge, and direct Thames riverside access.',
        status: 'live', publishedAt: pastDate(8), viewCount: 152,
        videos: [SAMPLE_VIDEOS[0]],
        developer: 'St James', completionDate: futureDate(180), completionYear: 2025, unitsAvailable: 12,
        documents: [
          { id: uuid(), name: 'Buying Guide & Warranty', url: 'https://storage.nextroof.co.uk/docs/NR-UK-009-guide.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [-0.1456, 51.4845] },
      },
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordFatima,
        externalRef: 'NR-UK-010', listingType: 'new_build', propertyType: 'house',
        bedrooms: 3, bathrooms: 2, price: 480000, currency: 'GBP',
        addressLine1: 'Plot 14, Barking Riverside', city: 'Barking', postcode: 'IG11 0EU',
        countryCode: 'GB', regionCode: 'GB', sqm: 118, yearBuilt: 2025, epcRating: 'A',
        councilTaxBand: 'D', tenure: 'Freehold',
        features: ['warranty', 'open plan', 'garden', 'car charging point'],
        description: 'Three-bedroom house at Barking Riverside regeneration. Heat pump heating, solar panels, EV charging, and 10-year warranty.',
        status: 'live', publishedAt: pastDate(4), viewCount: 76,
        developer: 'Barking Riverside Ltd', completionDate: futureDate(120), completionYear: 2025, unitsAvailable: 8,
        documents: [
          { id: uuid(), name: 'Buying Guide & Warranty', url: 'https://storage.nextroof.co.uk/docs/NR-UK-010-guide.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [0.1130, 51.5170] },
      },
      {
        id: uuid(), agentId: agentAmara, landlordId: landlordJames,
        externalRef: 'NR-NG-003', listingType: 'new_build', propertyType: 'penthouse',
        bedrooms: 4, bathrooms: 4, price: 185000000, currency: 'NGN',
        addressLine1: 'Eko Pearl Towers, Lekki', addressLine2: 'Tower B, Floor 38', city: 'Lagos', postcode: '105102',
        countryCode: 'NG', regionCode: 'NG', sqm: 320, yearBuilt: 2026, epcRating: 'A',
        features: ['warranty', 'smart home', 'private lift', 'bay views', '24hr security'],
        description: 'Off-plan 4-bed penthouse in Eko Pearl Towers, Africa\'s tallest building. Private lift, smart home, and panoramic Lagos Bay views.',
        status: 'live', publishedAt: pastDate(2), viewCount: 403,
        developer: 'Eko Pearl Developments', completionDate: futureDate(365), completionYear: 2026, unitsAvailable: 6,
        documents: [
          { id: uuid(), name: 'Off-Plan Purchase Guide', url: 'https://storage.nextroof.co.uk/docs/NR-NG-003-guide.pdf' },
        ],
        geoPoint: { type: 'Point', coordinates: [3.4520, 6.4380] },
      },
    ];

    for (const p of properties) {
      await qr.query(
        `INSERT INTO crm.properties (
          id, "agencyId", "agentId", "landlordId", "externalRef", "listingType", "propertyType",
          bedrooms, bathrooms, price, currency, "addressLine1", "addressLine2", city, postcode, "countryCode", "regionCode",
          sqm, "yearBuilt", "epcRating", features, description, status, "publishedAt", "viewCount",
          "geoPoint", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
          $18, $19, $20, $21, $22, $23, $24, $25,
          ST_SetSRID(ST_MakePoint($26, $27), 4326)::geometry,
          NOW(), NOW()
        )`,
        [
          p.id, agencyId, p.agentId, p.landlordId, p.externalRef, p.listingType, p.propertyType,
          p.bedrooms, p.bathrooms, p.price, p.currency, p.addressLine1, p.addressLine2 || null, p.city, p.postcode, p.countryCode, p.regionCode,
          p.sqm, p.yearBuilt, p.epcRating, p.features, p.description, p.status, p.publishedAt || null, p.viewCount,
          p.geoPoint.coordinates[0], p.geoPoint.coordinates[1],
        ],
      );
    }
    console.log(`  ✓ ${properties.length} properties`);

    // ── 4. MEDIA ────────────────────────────────────────────
    console.log('▸ Seeding media...');
    let mediaCount = 0;
    for (const p of properties) {
      const pool = UNSPLASH[p.propertyType as keyof typeof UNSPLASH] || UNSPLASH.apartment;
      const images = pickN(pool, Math.min(3, pool.length));
      for (let i = 0; i < images.length; i++) {
        await qr.query(
          `INSERT INTO crm.media (id, "propertyId", "agencyId", "mediaType", url, "sortOrder", "isPrimary", "createdAt")
           VALUES ($1, $2, $3, 'photo', $4, $5, $6, NOW())`,
          [uuid(), p.id, agencyId, images[i], i, i === 0],
        );
        mediaCount++;
      }
    }
    console.log(`  ✓ ${mediaCount} media items`);

    // ── 4b. PUBLIC PORTAL TABLE (properties.properties) ─────
    // The public search/map reads properties.properties filtered to
    // status='published'. Keep it in sync with the live CRM listings.
    console.log('▸ Seeding public portal search table...');
    let portalCount = 0;
    for (const p of properties) {
      if (p.status !== 'live') continue;
      const pool = UNSPLASH[p.propertyType as keyof typeof UNSPLASH] || UNSPLASH.apartment;
      const images = pickN(pool, Math.min(6, pool.length));
      const [lng, lat] = p.geoPoint.coordinates;
      const portalListingType = p.listingType === 'rent' ? 'rental' : p.listingType;
      const floorPlans = p.videos && p.videos.length
        ? [SAMPLE_FLOOR_PLANS[0], SAMPLE_FLOOR_PLANS[1]]
        : [];
      await qr.query(
        `INSERT INTO properties.properties (
          id, "agencyId", "agentId", "listingType", "propertyType", status,
          title, description, "addressLine1", "addressLine2", city, postcode, country, "regionCode",
          lat, lng, bedrooms, bathrooms, "floorAreaSqm", price, currency, "epcRating", "councilTaxBand",
          tenure, "serviceCharge", "groundRent",
          features, photos, videos, "floorPlans", documents, "virtualTourUrl",
          "completionDate", "completionYear", "unitsAvailable", developer,
          "publishedAt", "viewCount", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, 'published', $6, $7, $8, $9, $10, $11, $12, $13,
                  $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25,
                  $26, $27, $28, $29, $30, $31, $32, $33, $34, $35,
                  $36, $37, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE SET
          status = 'published',
          videos = EXCLUDED.videos,
          "floorPlans" = EXCLUDED."floorPlans",
          "addressLine2" = EXCLUDED."addressLine2",
          "councilTaxBand" = EXCLUDED."councilTaxBand",
          tenure = EXCLUDED.tenure,
          "serviceCharge" = EXCLUDED."serviceCharge",
          "groundRent" = EXCLUDED."groundRent",
          documents = EXCLUDED.documents,
          "virtualTourUrl" = EXCLUDED."virtualTourUrl",
          "completionDate" = EXCLUDED."completionDate",
          "completionYear" = EXCLUDED."completionYear",
          "unitsAvailable" = EXCLUDED."unitsAvailable",
          developer = EXCLUDED.developer,
          "updatedAt" = NOW()`,
        [
          p.id, agencyId, p.agentId, portalListingType, p.propertyType,
          `${p.bedrooms} bed ${p.propertyType} for ${portalListingType === 'rental' ? 'rent' : 'sale'} in ${p.city}`,
          p.description, p.addressLine1, p.addressLine2 || null, p.city, p.postcode, p.countryCode, p.regionCode,
          lat, lng, p.bedrooms, p.bathrooms, p.sqm, p.price, p.currency, p.epcRating, p.councilTaxBand || null,
          p.tenure || null, p.serviceCharge ?? null, p.groundRent ?? null,
          p.features, JSON.stringify(images), JSON.stringify(p.videos ?? []), JSON.stringify(floorPlans),
          JSON.stringify(p.documents ?? []), p.virtualTourUrl || null,
          p.completionDate || null, p.completionYear ?? null, p.unitsAvailable ?? null, p.developer || null,
          p.publishedAt || null, p.viewCount,
        ],
      );
      portalCount++;
    }
    console.log(`  ✓ ${portalCount} portal properties`);

    // ── 5. CLIENTS ──────────────────────────────────────────
    console.log('▸ Seeding clients...');
    const clients = [
      { id: uuid(), firstName: 'Michael', lastName: 'Johnson', email: 'tenant.mike@demo.com', phone: '+447700100001', kycStatus: 'approved', kycTier: 2 },
      { id: uuid(), firstName: 'Aisha', lastName: 'Bello', email: 'tenant.aisha@demo.com', phone: '+2348012345678', kycStatus: 'approved', kycTier: 3 },
      { id: uuid(), firstName: 'Emma', lastName: 'Williams', email: 'tenant.emma@demo.com', phone: '+447700100003', kycStatus: 'pending', kycTier: 1 },
      { id: uuid(), firstName: 'David', lastName: 'Martinez', email: 'tenant.david@demo.com', phone: '+12125551234', kycStatus: 'approved', kycTier: 2 },
      { id: uuid(), firstName: 'Olivia', lastName: 'Brown', email: 'olivia.buyer@demo.com', phone: '+447700100005', kycStatus: 'approved', kycTier: 3 },
      { id: uuid(), firstName: 'Chen', lastName: 'Wei', email: 'chen.wei@demo.com', phone: '+8613812345678', kycStatus: 'pending', kycTier: 0 },
      { id: uuid(), firstName: 'Sophie', lastName: 'Baker', email: 'sophie.baker@demo.com', phone: '+447700100006', kycStatus: 'approved', kycTier: 2 },
      { id: uuid(), firstName: 'George', lastName: 'Asare', email: 'george.asare@demo.com', phone: '+233501234567', kycStatus: 'approved', kycTier: 1 },
    ];

    for (const c of clients) {
      await qr.query(
        `INSERT INTO crm.clients (id, "agencyId", "firstName", "lastName", email, phone, "kycStatus", "kycTier", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
        [c.id, agencyId, c.firstName, c.lastName, c.email, c.phone, c.kycStatus, c.kycTier],
      );
    }
    console.log(`  ✓ ${clients.length} clients`);

    // ── 6. LEADS ────────────────────────────────────────────
    console.log('▸ Seeding leads...');
    const mikeClient = clients[0].id;
    const aishaClient = clients[1].id;
    const emmaClient = clients[2].id;
    const davidClient = clients[3].id;
    const oliviaClient = clients[4].id;

    const leads = [
      { id: uuid(), agentId: agentTom, clientId: mikeClient, propertyId: properties[0].id, stage: 'viewing_booked', status: 'active', priority: 'high', score: 85, source: 'website', budget: 2800, budgetCurrency: 'GBP', email: 'tenant.mike@demo.com', firstName: 'Michael', lastName: 'Johnson', firstContactAt: pastDate(20), lastContactAt: pastDate(2) },
      { id: uuid(), agentId: agentAmara, clientId: aishaClient, propertyId: properties[5].id, stage: 'negotiation', status: 'active', priority: 'urgent', score: 92, source: 'referral', budget: 5000000, budgetCurrency: 'NGN', email: 'tenant.aisha@demo.com', firstName: 'Aisha', lastName: 'Bello', firstContactAt: pastDate(15), lastContactAt: pastDate(1) },
      { id: uuid(), agentId: agentTom, clientId: emmaClient, propertyId: properties[3].id, stage: 'new', status: 'active', priority: 'normal', score: 65, source: 'portal_listing', budget: 1300000, budgetCurrency: 'GBP', email: 'tenant.emma@demo.com', firstName: 'Emma', lastName: 'Williams', firstContactAt: pastDate(3), lastContactAt: pastDate(3) },
      { id: uuid(), agentId: agentAmara, clientId: davidClient, propertyId: properties[7].id, stage: 'viewing_booked', status: 'active', priority: 'high', score: 78, source: 'website', budget: 5000, budgetCurrency: 'USD', email: 'tenant.david@demo.com', firstName: 'David', lastName: 'Martinez', firstContactAt: pastDate(8), lastContactAt: pastDate(2) },
      { id: uuid(), agentId: agentTom, clientId: oliviaClient, propertyId: properties[4].id, stage: 'offer_submitted', status: 'active', priority: 'high', score: 95, source: 'email_campaign', budget: 600000, budgetCurrency: 'GBP', email: 'olivia.buyer@demo.com', firstName: 'Olivia', lastName: 'Brown', firstContactAt: pastDate(30), lastContactAt: pastDate(1) },
      { id: uuid(), agentId: agentTom, clientId: null, propertyId: properties[1].id, stage: 'new', status: 'active', priority: 'normal', score: 42, source: 'website', budget: 2000, budgetCurrency: 'GBP', email: 'new.lead@demo.com', firstName: 'Robert', lastName: 'Taylor', firstContactAt: pastDate(1), lastContactAt: pastDate(1) },
      { id: uuid(), agentId: agentAmara, clientId: aishaClient, propertyId: properties[6].id, stage: 'won', status: 'won', priority: 'urgent', score: 100, source: 'referral', budget: 150000000, budgetCurrency: 'NGN', email: 'tenant.aisha@demo.com', firstName: 'Aisha', lastName: 'Bello', firstContactAt: pastDate(60), lastContactAt: pastDate(5), wonAt: pastDate(5) },
    ];

    for (const l of leads) {
      await qr.query(
        `INSERT INTO crm.leads (
          id, "agencyId", "agentId", "clientId", "propertyId", stage, status, priority, score, "scoredAt",
          source, budget, "budgetCurrency", email, "firstName", "lastName",
          "firstContactAt", "lastContactAt", "wonAt", "createdAt", "updatedAt"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16,
          $17, $18, $19, NOW(), NOW()
        )`,
        [l.id, agencyId, l.agentId, l.clientId, l.propertyId, l.stage, l.status, l.priority, l.score, pastDate(0),
         l.source, l.budget, l.budgetCurrency, l.email, l.firstName, l.lastName,
         l.firstContactAt, l.lastContactAt, l.wonAt || null],
      );
    }
    console.log(`  ✓ ${leads.length} leads`);

    // ── 7. VIEWINGS ─────────────────────────────────────────
    console.log('▸ Seeding viewings...');
    const viewings = [
      { id: uuid(), leadId: leads[0].id, propertyId: properties[0].id, agentId: agentTom, clientId: mikeClient, scheduledAt: futureDate(3), viewingType: 'inPerson', status: 'scheduled', notes: 'Mike wants to see the river views from the master bedroom.' },
      { id: uuid(), leadId: leads[1].id, propertyId: properties[5].id, agentId: agentAmara, clientId: aishaClient, scheduledAt: futureDate(5), viewingType: 'inPerson', status: 'scheduled', notes: 'Aisha interested in the pool and security features.' },
      { id: uuid(), leadId: leads[3].id, propertyId: properties[7].id, agentId: agentTom, clientId: davidClient, scheduledAt: futureDate(2), viewingType: 'virtual', status: 'scheduled', virtualUrl: 'https://zoom.us/j/1234567890', notes: 'David is remote — virtual tour of DUMBO apartment.' },
      { id: uuid(), leadId: leads[4].id, propertyId: properties[4].id, agentId: agentTom, clientId: oliviaClient, scheduledAt: pastDate(5), viewingType: 'inPerson', status: 'completed', completedAt: pastDate(5), notes: 'Olivia loved the garden. Proceeding to offer.' },
      { id: uuid(), leadId: leads[6].id, propertyId: properties[6].id, agentId: agentAmara, clientId: aishaClient, scheduledAt: pastDate(10), viewingType: 'inPerson', status: 'completed', completedAt: pastDate(10), notes: 'Aisha viewed Banana Island property. Offer accepted.' },
    ];

    for (const v of viewings) {
      await qr.query(
        `INSERT INTO crm.viewings (
          id, "agencyId", "leadId", "propertyId", "agentId", "clientId",
          "scheduledAt", "viewingType", status, notes, "virtualUrl", "completedAt", "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())`,
        [v.id, agencyId, v.leadId, v.propertyId, v.agentId, v.clientId,
         v.scheduledAt, v.viewingType, v.status, v.notes, v.virtualUrl || null, v.completedAt || null],
      );
    }
    console.log(`  ✓ ${viewings.length} viewings`);

    // ── 8. TENANCIES ────────────────────────────────────────
    console.log('▸ Seeding tenancies...');
    const tenancies = [
      {
        id: uuid(), agentId: agentTom, propertyId: properties[10].id, landlordId: landlordFatima,
        startDate: pastDate(180), endDate: futureDate(185),
        monthlyRent: 1850, currency: 'GBP', depositAmount: 3700, depositScheme: 'DPS',
        depositPaid: true, depositProtected: true,
        rentFrequency: 'monthly', rentDueDay: 1, status: 'active', regionCode: 'GB',
        tenantUserId: tenantEmma,
      },
      {
        id: uuid(), agentId: agentAmara, propertyId: properties[5].id, landlordId: landlordFatima,
        startDate: pastDate(30), endDate: futureDate(335),
        monthlyRent: 4500000, currency: 'NGN', depositAmount: 9000000, depositScheme: 'RentShield',
        depositPaid: true, depositProtected: false,
        rentFrequency: 'annual', rentDueDay: 1, status: 'active', regionCode: 'NG',
        tenantUserId: tenantAisha,
      },
    ];

    for (const t of tenancies) {
      await qr.query(
        `INSERT INTO tenancy.tenancies (
          id, "agencyId", "agentId", "propertyId", "landlordId",
          "startDate", "endDate", "rentAmount", currency, "depositAmount", "depositScheme",
          "rentFrequency", status, "createdAt", "updatedAt"
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())`,
        [t.id, agencyId, t.agentId, t.propertyId, t.landlordId,
         t.startDate, t.endDate, t.monthlyRent, t.currency, t.depositAmount, t.depositScheme,
         t.rentFrequency, t.status],
      );

      // Link tenant
      await qr.query(
        `INSERT INTO tenancy.tenants (id, "tenancyId", "userId", "isPrimary", status)
         VALUES ($1, $2, $3, true, 'active')`,
        [uuid(), t.id, t.tenantUserId],
      );

      // Generate rent schedule entries for active tenancy
      if (t.status === 'active' && t.rentFrequency === 'monthly') {
        for (let i = 0; i < 6; i++) {
          const dueDate = new Date(t.startDate);
          dueDate.setMonth(dueDate.getMonth() + i);
          const isPaid = i < 2;
          await qr.query(
            `INSERT INTO tenancy.rent_schedule (id, "tenancyId", "agencyId", "propertyId", "dueDate", amount, currency, status, "paidAt")
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [uuid(), t.id, agencyId, t.propertyId, dueDate, t.monthlyRent, t.currency,
             isPaid ? 'paid' : 'pending', isPaid ? dueDate : null],
          );
        }
      }
    }
    console.log(`  ✓ ${tenancies.length} tenancies with rent schedules`);

    // ── 9. COMMUNICATIONS ───────────────────────────────────
    console.log('▸ Seeding communications...');
    const threadId1 = uuid();
    const threadId2 = uuid();
    const comms = [
      { id: uuid(), senderId: agentTom, leadId: leads[0].id, clientId: mikeClient, channel: 'email', direction: 'outbound', subject: 'Welcome to NextRoof!', body: 'Hi Michael, thanks for your interest in our Canary Wharf apartment. I would love to arrange a viewing for you.', threadId: threadId1 },
      { id: uuid(), senderId: agentTom, leadId: leads[0].id, clientId: mikeClient, channel: 'email', direction: 'inbound', subject: 'Re: Welcome to NextRoof!', body: 'Hi Tom, yes I am available this Thursday afternoon. Would 2pm work?', threadId: threadId1 },
      { id: uuid(), senderId: agentAmara, leadId: leads[1].id, clientId: aishaClient, channel: 'whatsapp', direction: 'outbound', subject: null, body: 'Hello Aisha! The Banana Island property you enquired about is still available. When would you like to view?', threadId: threadId2 },
    ];

    for (const c of comms) {
      await qr.query(
        `INSERT INTO crm.communications (id, "agencyId", "senderId", "leadId", "clientId", channel, direction, subject, body, "threadId", "sentAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
        [c.id, agencyId, c.senderId, c.leadId, c.clientId, c.channel, c.direction, c.subject, c.body, c.threadId],
      );
    }
    console.log(`  ✓ ${comms.length} communications`);

    // ── 10. PROPERTY VIEWS ──────────────────────────────────
    console.log('▸ Seeding property views...');
    let viewCount = 0;
    for (const p of properties.filter(p => p.status === 'live')) {
      const numViews = Math.floor(Math.random() * 20) + 5;
      for (let i = 0; i < numViews; i++) {
        await qr.query(
          `INSERT INTO portal.property_views (id, "propertyId", "userId", "viewedAt")
           VALUES ($1, $2, $3, $4)`,
          [uuid(), p.id, users[Math.floor(Math.random() * users.length)].id, pastDate(Math.floor(Math.random() * 30))],
        );
        viewCount++;
      }
    }
    console.log(`  ✓ ${viewCount} property views`);

    // ── 11. OFFERS ─────────────────────────────────────────────
    console.log('▸ Seeding offers...');
    const offers = [
      { id: uuid(), leadId: leads[4].id, propertyId: properties[4].id, clientId: oliviaClient, amount: 575000, currency: 'GBP', depositAmount: 57500, status: 'submitted', financingType: 'mortgage', submittedBy: agentTom, expiresAt: futureDate(14) },
      { id: uuid(), leadId: leads[5].id, propertyId: properties[1].id, clientId: null, amount: 1550, currency: 'GBP', status: 'countered', financingType: 'cash', submittedBy: agentTom, respondedAt: pastDate(1), respondedBy: agentTom, counterAmount: 1600 },
      { id: uuid(), leadId: leads[6].id, propertyId: properties[6].id, clientId: aishaClient, amount: 145000000, currency: 'NGN', depositAmount: 29000000, status: 'accepted', financingType: 'mortgage', submittedBy: agentAmara, respondedAt: pastDate(6), respondedBy: agentAmara },
      { id: uuid(), leadId: leads[2].id, propertyId: properties[3].id, clientId: emmaClient, amount: 1200000, currency: 'GBP', depositAmount: 120000, status: 'submitted', financingType: 'mortgage', conditions: ['subject to survey', 'finance approval'], submittedBy: agentTom, expiresAt: futureDate(21) },
    ];

    for (const o of offers) {
      await qr.query(
        `INSERT INTO crm.offers (id, "agencyId", "leadId", "propertyId", "clientId", amount, currency, "depositAmount", status, "financingType", conditions, "expiresAt", "respondedAt", "respondedBy", "counterAmount", "submittedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())`,
        [o.id, agencyId, o.leadId, o.propertyId, o.clientId, o.amount, o.currency, o.depositAmount || null, o.status, o.financingType || null, JSON.stringify(o.conditions ?? []), o.expiresAt || null, o.respondedAt || null, o.respondedBy || null, o.counterAmount || null],
      );
    }
    console.log(`  ✓ ${offers.length} offers`);

    // ── 12. CONTRACTS ──────────────────────────────────────────
    console.log('▸ Seeding contracts...');
    const contracts = [
      { id: uuid(), type: 'tenancy', tenancyId: tenancies[0].id, propertyId: tenancies[0].propertyId, status: 'executed', title: 'Tenancy agreement — 33 Battersea Power Station', pdfUrl: 'https://storage.nextroof.co.uk/contracts/NR-CON-001.pdf' },
      { id: uuid(), type: 'tenancy', tenancyId: tenancies[1].id, propertyId: tenancies[1].propertyId, status: 'draft', title: 'Tenancy agreement — 15 Admiralty Way, Lekki Phase 1, Lagos' },
      { id: uuid(), type: 'sale', tenancyId: null, propertyId: properties[4].id, status: 'pending_signatures', title: 'Memorandum of sale — 14 Columbia Road' },
    ];

    for (const c of contracts) {
      await qr.query(
        `INSERT INTO contracts.contracts (id, "agencyId", "tenancyId", "propertyId", type, status, title, "pdfUrl", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())`,
        [c.id, agencyId, c.tenancyId, c.propertyId, c.type, c.status, c.title, c.pdfUrl || null],
      );
    }

    // Signatures for executed contract
    await qr.query(
      `INSERT INTO contracts.signatures (id, "contractId", role, "signatureHash", "ipAddress", "signedAt")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [uuid(), contracts[0].id, 'landlord', crypto.createHash('sha256').update('sig_landlord_fatima').digest('hex'), '203.0.113.1', pastDate(175)],
    );
    await qr.query(
      `INSERT INTO contracts.signatures (id, "contractId", role, "signatureHash", "ipAddress", "signedAt")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [uuid(), contracts[0].id, 'tenant', crypto.createHash('sha256').update('sig_tenant_emma').digest('hex'), '198.51.100.1', pastDate(175)],
    );

    console.log(`  ✓ ${contracts.length} contracts with signatures`);

    // ── 13. CONTRACTORS (entity-based) ─────────────────────────
    console.log('▸ Seeding contractors...');
    const contractors = [
      { id: uuid(), userId: contractorSteve, businessName: 'Mitchell Property Services', trades: ['plumbing', 'heating', 'general_repair'], regionCodes: ['GB'], phone: '+447700200001', email: 'contractor.steve@demo.com', city: 'London', postcode: 'E1 6AN', countryCode: 'GB', status: 'verified', rating: 4.7, ratingCount: 23, jobsCompleted: 89, hourlyRate: 45, currency: 'GBP', insuranceRef: 'INS-MPS-2024', insuranceExpiry: futureDate(200), bio: 'Family-run business specialising in plumbing, heating and general property maintenance across London. 15 years experience.', verifiedAt: pastDate(90), geoPoint: { type: 'Point', coordinates: [-0.0760, 51.5256] } },
      { id: uuid(), userId: contractorMaria, businessName: 'Garcia Electrical Ltd', trades: ['electrical', 'smart_home'], regionCodes: ['GB'], phone: '+447700200002', email: 'contractor.maria@demo.com', city: 'Manchester', postcode: 'M1 1AE', countryCode: 'GB', status: 'verified', rating: 4.9, ratingCount: 47, jobsCompleted: 203, hourlyRate: 55, currency: 'GBP', insuranceRef: 'INS-GEL-2024', insuranceExpiry: futureDate(365), bio: 'NICEIC approved electrical contractors. Smart home installation specialists. Covering North West England.', verifiedAt: pastDate(180), geoPoint: { type: 'Point', coordinates: [-2.2426, 53.4808] } },
      { id: uuid(), userId: contractorSeun, businessName: 'Balogun Construction Co.', trades: ['general_construction', 'roofing', 'tiling'], regionCodes: ['NG'], phone: '+2348023456789', email: 'contractor.seun@demo.com', city: 'Lagos', postcode: '106101', countryCode: 'NG', status: 'verified', rating: 4.5, ratingCount: 12, jobsCompleted: 34, hourlyRate: 950, currency: 'NGN', insuranceRef: 'INS-BCC-2024', insuranceExpiry: futureDate(180), bio: 'Full-service construction and renovation company based in Lagos. Expert roofing and tiling services.', verifiedAt: pastDate(60), geoPoint: { type: 'Point', coordinates: [3.4670, 6.4315] } },
    ];

    for (const c of contractors) {
      await qr.query(
        `INSERT INTO contractors.contractors (id, "userId", "businessName", trades, "regionCodes", phone, email, city, postcode, "countryCode", status, rating, "ratingCount", "jobsCompleted", "hourlyRate", currency, "insuranceRef", "insuranceExpiry", bio, "verifiedAt", "createdAt", "updatedAt", "geoPoint")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, NOW(), NOW(),
           ST_SetSRID(ST_MakePoint($21, $22), 4326)::geometry)`,
        [c.id, c.userId, c.businessName, c.trades, c.regionCodes, c.phone, c.email, c.city, c.postcode, c.countryCode, c.status, c.rating, c.ratingCount, c.jobsCompleted, c.hourlyRate, c.currency, c.insuranceRef, c.insuranceExpiry, c.bio, c.verifiedAt, c.geoPoint.coordinates[0], c.geoPoint.coordinates[1]],
      );
    }
    console.log(`  ✓ ${contractors.length} contractors`);

    // ── 14. JOBS ───────────────────────────────────────────────
    console.log('▸ Seeding jobs...');
    const jobs = [
      { id: uuid(), contractorId: contractors[0].id, propertyId: properties[0].id, tenancyId: tenancies[0].id, title: 'Boiler Service & Safety Check', description: 'Annual gas safety check and boiler service for 2-bed apartment. Include CO detector test.', category: 'heating', urgency: 'standard', status: 'completed', estimatedCost: 120, actualCost: 120, currency: 'GBP', assignedAt: pastDate(60), acceptedAt: pastDate(59), startedAt: pastDate(58), completedAt: pastDate(55), verifiedAt: pastDate(54), verifiedBy: tenantEmma, rating: 5, review: 'Steve was punctual, professional and identified a minor issue before it became a problem.' },
      { id: uuid(), contractorId: contractors[0].id, propertyId: properties[7].id, title: 'Leaky Tap Repair - Kitchen', description: 'Kitchen mixer tap dripping constantly. Under-sink cabinet showing signs of water damage.', category: 'plumbing', urgency: 'high', status: 'in_progress', estimatedCost: 85, budgetMax: 150, currency: 'GBP', preferredDate: futureDate(2), assignedAt: pastDate(1), notes: 'Tenant says the drip gets worse when cold water is used upstairs.' },
      { id: uuid(), contractorId: contractors[1].id, propertyId: properties[3].id, title: 'Smart Thermostat Installation', description: 'Install Hive smart thermostat to replace existing manual thermostat. Setup home app for landlord remote access.', category: 'smart_home', urgency: 'standard', status: 'created', estimatedCost: 250, budgetMax: 350, currency: 'GBP', preferredDate: futureDate(7) },
      { id: uuid(), contractorId: contractors[2].id, propertyId: properties[6].id, title: 'Roof Tile Replacement', description: 'Three cracked roof tiles from recent storm. Need matching replacements installed. Two-storey property.', category: 'roofing', urgency: 'high', status: 'created', estimatedCost: 180000, budgetMax: 250000, currency: 'NGN', preferredDate: futureDate(5) },
      { id: uuid(), contractorId: null, propertyId: properties[2].id, title: 'Garden Clearance & Fence Repair', description: 'Overgrown rear garden needs clearance. Fence panel blown down in winds needs replacement. Quote only.', category: 'general_repair', urgency: 'low', status: 'quotes_requested', estimatedCost: null, budgetMax: 800, currency: 'GBP', preferredDate: futureDate(14) },
    ];

    for (const j of jobs) {
      await qr.query(
        `INSERT INTO contractors.jobs (id, "agencyId", "propertyId", "tenancyId", "contractorId", title, description, category, urgency, status, "estimatedCost", "budgetMax", "actualCost", currency, "preferredDate", "assignedAt", "acceptedAt", "startedAt", "completedAt", "verifiedAt", "verifiedBy", rating, review, notes, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, NOW(), NOW())`,
        [j.id, agencyId, j.propertyId, j.tenancyId || null, j.contractorId, j.title, j.description, j.category, j.urgency, j.status, j.estimatedCost || null, j.budgetMax || null, j.actualCost || null, j.currency, j.preferredDate || null, j.assignedAt || null, j.acceptedAt || null, j.startedAt || null, j.completedAt || null, j.verifiedAt || null, j.verifiedBy || null, j.rating || null, j.review || null, j.notes || null],
      );
    }
    console.log(`  ✓ ${jobs.length} jobs`);

    // ── 15. MAINTENANCE REQUESTS ───────────────────────────────
    console.log('▸ Seeding maintenance requests...');
    const maintenanceRequests = [
      { id: uuid(), tenancyId: tenancies[0].id, propertyId: properties[10].id, title: 'Radiator not heating', description: 'Living room radiator is cold even when heating is on. Bleeding did not help.', category: 'heating', urgency: 'high', reportedByTenantId: tenantEmma, status: 'open', contractorId: contractors[0].id, notes: 'Tenant requests urgent visit if possible.' },
      { id: uuid(), tenancyId: tenancies[0].id, propertyId: properties[10].id, title: 'Smoke alarm chirping', description: 'Smoke detector in hallway beeps every 30 seconds. Battery change did not resolve.', category: 'electrical', urgency: 'medium', reportedByTenantId: tenantEmma, status: 'in_progress' },
      { id: uuid(), tenancyId: tenancies[1].id, propertyId: properties[5].id, title: 'Generator service overdue', description: 'Monthly generator check due. Warning light on control panel.', category: 'general_repair', urgency: 'medium', reportedByTenantId: tenantAisha, status: 'open', contractorId: contractors[2].id },
      { id: uuid(), tenancyId: tenancies[0].id, propertyId: properties[10].id, title: 'Kitchen tap replaced', description: 'Dripping kitchen tap replaced and leak under sink fixed.', category: 'plumbing', urgency: 'high', reportedByTenantId: tenantEmma, status: 'completed', contractorId: contractors[0].id, completedAt: pastDate(10), notes: 'Temporary fix applied — full replacement recommended within 6 months.' },
      { id: uuid(), tenancyId: null, propertyId: properties[3].id, title: 'Pre-sale electrical check', description: 'Full EICR required before sale completion. 3-bed penthouse.', category: 'electrical', urgency: 'standard', reportedByTenantId: agentTom, status: 'open', contractorId: contractors[1].id },
    ];

    for (const mr of maintenanceRequests) {
      await qr.query(
        `INSERT INTO tenancy.maintenance_requests (id, "agencyId", "tenancyId", "propertyId", title, description, category, urgency, "reportedByTenantId", status, "assignedContractorId", notes, "completedAt", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())`,
        [mr.id, agencyId, mr.tenancyId || null, mr.propertyId, mr.title, mr.description, mr.category, mr.urgency, mr.reportedByTenantId, mr.status, mr.contractorId || null, mr.notes || null, mr.completedAt || null],
      );
    }
    console.log(`  ✓ ${maintenanceRequests.length} maintenance requests`);

    // ── 16. WALLETS ────────────────────────────────────────────
    console.log('▸ Seeding wallets...');
    const wallets = [
      { id: uuid(), ownerId: agencyId, ownerType: 'agency', ownerEmail: 'admin@nextroof.co.uk', currency: 'GBP', balance: 45200, pendingIn: 3200, pendingOut: 1850, regionCode: 'GB', ledgerRef: 'NW-AG-001' },
      { id: uuid(), ownerId: tenantEmma, ownerType: 'tenant', ownerEmail: 'tenant.emma@demo.com', agencyId: agencyId, currency: 'GBP', balance: 1200, pendingOut: 1850, regionCode: 'GB', ledgerRef: 'NW-TE-001' },
      { id: uuid(), ownerId: tenantMike, ownerType: 'tenant', ownerEmail: 'tenant.mike@demo.com', agencyId: agencyId, currency: 'GBP', balance: 450, pendingIn: 200, regionCode: 'GB', ledgerRef: 'NW-TM-001' },
      { id: uuid(), ownerId: landlordJames, ownerType: 'landlord', ownerEmail: 'landlord.james@demo.com', agencyId: agencyId, currency: 'GBP', balance: 12500, pendingOut: 2400, regionCode: 'GB', ledgerRef: 'NW-LJ-001' },
      { id: uuid(), ownerId: landlordFatima, ownerType: 'landlord', ownerEmail: 'landlord.fatima@demo.com', agencyId: agencyId, currency: 'GBP', balance: 8900, pendingIn: 1850, regionCode: 'GB', ledgerRef: 'NW-LF-001' },
      { id: uuid(), ownerId: contractorSteve, ownerType: 'contractor', ownerEmail: 'contractor.steve@demo.com', agencyId: agencyId, currency: 'GBP', balance: 3400, pendingIn: 850, regionCode: 'GB', ledgerRef: 'NW-CS-001' },
    ];

    for (const w of wallets) {
      await qr.query(
        `INSERT INTO payments.wallets (id, "ownerId", "ownerType", "ownerEmail", "agencyId", currency, balance, "pendingIn", "pendingOut", status, "regionCode", "ledgerRef", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active', $10, $11, NOW(), NOW())`,
        [w.id, w.ownerId, w.ownerType, w.ownerEmail, w.agencyId || null, w.currency, w.balance, w.pendingIn ?? 0, w.pendingOut ?? 0, w.regionCode, w.ledgerRef || null],
      );
    }
    console.log(`  ✓ ${wallets.length} wallets`);

    // ── 17. TRANSACTIONS ───────────────────────────────────────
    console.log('▸ Seeding transactions...');
    const transactions = [
      { walletId: wallets[0].id, type: 'fee', direction: 'credit', amount: 5000, fee: 0, netAmount: 5000, currency: 'GBP', description: 'Agency service fee — property listing NR-UK-004', reference: 'TXN-NR-2024-001', status: 'settled', settledAt: pastDate(25) },
      { walletId: wallets[1].id, type: 'rent', direction: 'debit', amount: 1850, fee: 2.50, netAmount: 1847.50, currency: 'GBP', tenancyId: tenancies[0].id, description: 'Monthly rent — Battersea Power Station', reference: 'TXN-NR-2024-002', status: 'settled', settledAt: pastDate(5) },
      { walletId: wallets[1].id, type: 'topup', direction: 'credit', amount: 2000, fee: 0, netAmount: 2000, currency: 'GBP', description: 'Wallet top-up via debit card', reference: 'TXN-NR-2024-003', status: 'settled', settledAt: pastDate(10) },
      { walletId: wallets[4].id, type: 'rent', direction: 'credit', amount: 1850, fee: 0, netAmount: 1850, currency: 'GBP', tenancyId: tenancies[0].id, description: 'Rent received — Emma Williams', reference: 'TXN-NR-2024-004', status: 'settled', settledAt: pastDate(5) },
      { walletId: wallets[5].id, type: 'transfer', direction: 'credit', amount: 120, fee: 0, netAmount: 120, currency: 'GBP', description: 'Payment for boiler service — NR-UK-001', reference: 'TXN-NR-2024-005', status: 'settled', settledAt: pastDate(55) },
      { walletId: wallets[0].id, type: 'fee', direction: 'credit', amount: 2500, fee: 0, netAmount: 2500, currency: 'GBP', description: 'Tenancy management fee — Battersea', reference: 'TXN-NR-2024-006', status: 'pending' },
    ];

    for (const t of transactions) {
      await qr.query(
        `INSERT INTO payments.transactions ("agencyId", "walletId", "tenancyId", type, direction, amount, currency, description, reference, status, "settledAt", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())`,
        [agencyId, t.walletId, t.tenancyId || null, t.type, t.direction, t.amount, t.currency, t.description, t.reference, t.status, t.settledAt || null],
      );
    }
    console.log(`  ✓ ${transactions.length} transactions`);

    // ── 18. SAVED PROPERTIES ───────────────────────────────────
    console.log('▸ Seeding saved properties...');
    const savedProperties = [
      { userId: tenantMike, propertyId: properties[0].id },
      { userId: tenantMike, propertyId: properties[3].id },
      { userId: tenantAisha, propertyId: properties[5].id },
      { userId: tenantAisha, propertyId: properties[6].id },
      { userId: tenantEmma, propertyId: properties[1].id },
      { userId: tenantDavid, propertyId: properties[7].id },
    ];

    for (const sp of savedProperties) {
      await qr.query(
        `INSERT INTO portal.saved_properties (id, "userId", "propertyId", "createdAt")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("userId", "propertyId") DO NOTHING`,
        [uuid(), sp.userId, sp.propertyId, pastDate(Math.floor(Math.random() * 14))],
      );
    }
    console.log(`  ✓ ${savedProperties.length} saved properties`);

    // ── 19. SAVED SEARCHES ─────────────────────────────────────
    console.log('▸ Seeding saved searches...');
    const savedSearches = [
      { userId: tenantMike, name: 'Canary Wharf 2-beds', filters: { city: 'London', postcode: 'E14', minBedrooms: 2, maxPrice: 2800, listingType: 'rent' }, alertFrequency: 'instant' },
      { userId: tenantAisha, name: 'Lekki luxury', filters: { city: 'Lagos', minBedrooms: 3, maxPrice: 5000000, listingType: 'rent', features: ['swimming pool'] }, alertFrequency: 'daily' },
      { userId: tenantEmma, name: 'Zone 1 studios under 1200', filters: { city: 'London', maxPrice: 1200, propertyType: 'studio', listingType: 'rent' }, alertFrequency: 'weekly' },
      { userId: tenantDavid, name: 'DUMBO apartments', filters: { city: 'New York', postcode: '11201', minBedrooms: 2, listingType: 'rent' }, alertFrequency: 'instant' },
    ];

    for (const ss of savedSearches) {
      await qr.query(
        `INSERT INTO portal.saved_searches (id, "userId", name, filters, "alertFrequency", "createdAt")
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [uuid(), ss.userId, ss.name, JSON.stringify(ss.filters), ss.alertFrequency],
      );
    }
    console.log(`  ✓ ${savedSearches.length} saved searches`);

    // ── 20. TASKS ──────────────────────────────────────────────
    console.log('▸ Seeding tasks...');
    const tasks = [
      { id: uuid(), title: 'Prepare viewing pack for Michael Johnson', description: 'Compile property brochure, EPC certificate, floor plans and recent service history.', priority: 'high', status: 'in_progress', category: 'viewing', assignedTo: agentTom, propertyId: properties[0].id, leadId: leads[0].id, dueDate: futureDate(1), estimatedMinutes: 45 },
      { id: uuid(), title: 'Follow up on Olivia Brown offer', description: 'Contact seller agent regarding offer status on Columbia Road property. Update client.', priority: 'critical', status: 'in_progress', category: 'client', assignedTo: agentTom, propertyId: properties[4].id, leadId: leads[4].id, dueDate: futureDate(0), tags: ['offer', 'urgent'] },
      { id: uuid(), title: 'Upload EICR certificate for penthouse', description: 'Electrical safety certificate needs to be uploaded before sale can proceed.', priority: 'high', status: 'todo', category: 'compliance', assignedTo: agentTom, propertyId: properties[3].id, dueDate: futureDate(5), estimatedMinutes: 30, tags: ['compliance', 'sale'] },
      { id: uuid(), title: 'Aisha Bello — rent reminder', description: 'Annual rent of 4,500,000 NGN due in 7 days. Send reminder via WhatsApp and email.', priority: 'high', status: 'todo', category: 'financial', assignedTo: agentAmara, propertyId: properties[5].id, leadId: leads[1].id, tenancyId: tenancies[1].id, dueDate: futureDate(7), estimatedMinutes: 15, tags: ['rent', 'collection'] },
      { id: uuid(), title: 'Review contractor quotes — Garden clearance', description: 'Two quotes received for garden clearance at Richmond property. Compare and approve.', priority: 'medium', status: 'todo', category: 'maintenance', assignedTo: agentTom, propertyId: properties[2].id, dueDate: futureDate(3), estimatedMinutes: 30, tags: ['contractor', 'quotes'] },
      { id: uuid(), title: 'Quarterly compliance audit', description: 'Review all live properties for compliance documentation. Flag any missing certificates.', priority: 'medium', status: 'todo', category: 'compliance', assignedTo: agentTom, dueDate: futureDate(14), estimatedMinutes: 120, isRecurring: true, tags: ['audit'] },
      { id: uuid(), title: 'Update property photos — Canary Wharf', description: 'Schedule photographer for new listings and refresh existing property photos.', priority: 'low', status: 'cancelled', category: 'marketing', assignedTo: agentAmara, propertyId: properties[0].id, dueDate: pastDate(5), tags: ['photography'] },
      { id: uuid(), title: 'Respond to Emma Williams maintenance', description: 'Emma reported radiator issue. Assign to Steve Mitchell and arrange access.', priority: 'high', status: 'in_progress', category: 'maintenance', assignedTo: agentTom, propertyId: properties[10].id, tenancyId: tenancies[0].id, dueDate: futureDate(1), tags: ['maintenance', 'urgent'] },
      { id: uuid(), title: 'David Martinez — lease renewal', description: 'Discuss terms for lease renewal on DUMBO apartment. Market rate has increased ~5%.', priority: 'low', status: 'todo', category: 'admin', assignedTo: agentTom, propertyId: properties[7].id, leadId: leads[3].id, dueDate: futureDate(30), tags: ['renewal'] },
    ];

    for (const t of tasks) {
      await qr.query(
        `INSERT INTO crm.tasks (id, "agencyId", title, description, priority, status, category, "assignedTo", "propertyId", "leadId", "tenancyId", "dueDate", "estimatedMinutes", "isRecurring", tags, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())`,
        [t.id, agencyId, t.title, t.description || null, t.priority, t.status, t.category, t.assignedTo || null, t.propertyId || null, t.leadId || null, t.tenancyId || null, t.dueDate || null, t.estimatedMinutes || null, t.isRecurring || false, JSON.stringify(t.tags ?? [])],
      );
    }
    console.log(`  ✓ ${tasks.length} tasks`);

    // ── 21. KIKI AI PREDICTIONS ────────────────────────────────
    console.log('▸ Seeding Kiki AI predictions...');
    const predictions = [
      { entityType: 'property', entityId: properties[0].id, predictionType: 'price_optimisation', modelName: 'nextroof-price-v2', modelVersion: '2.1.0', score: 0.87, confidence: 0.82, result: { recommendedPrice: 2500, currentPrice: 2400, marketAverage: 2350, deltaPct: 4.17, reason: 'Demand surge in Canary Wharf post-Elizabeth line' }, recommendation: 'Increase rent by £100 to align with market', validUntil: futureDate(30) },
      { entityType: 'property', entityId: properties[3].id, predictionType: 'price_optimisation', modelName: 'nextroof-price-v2', modelVersion: '2.1.0', score: 0.92, confidence: 0.78, result: { recommendedPrice: 1350000, currentPrice: 1250000, marketAverage: 1280000, deltaPct: 5.47, reason: 'Limited penthouse inventory in E14 driving premium' }, recommendation: 'Consider listing at 1,350,000 for optimal sale velocity', validUntil: futureDate(30) },
      { entityType: 'property', entityId: properties[4].id, predictionType: 'time_on_market', modelName: 'nextroof-tom-v1', modelVersion: '1.0.3', score: 0.65, confidence: 0.71, result: { estimatedDays: 38, probabilityFastSale: 0.32, comparableAvg: 45, seasonality: 'strong' }, recommendation: 'Properties in this segment average 45 days. Current pricing is competitive.' },
      { entityType: 'tenancy', entityId: tenancies[0].id, predictionType: 'payment_default_risk', modelName: 'nextroof-risk-v3', modelVersion: '3.0.1', score: 0.12, confidence: 0.88, result: { riskLevel: 'low', factors: ['consistent_payment_history', 'low_ltv_ratio'], paymentHistory: 'on_time' }, recommendation: 'Low risk — no action required' },
      { entityType: 'lead', entityId: leads[0].id, predictionType: 'conversion_score', modelName: 'nextroof-l2c-v1', modelVersion: '1.2.0', score: 0.76, confidence: 0.73, result: { conversionProbability: 0.76, recommendedAction: 'schedule_viewing', engagementLevel: 'high', suggestedMessage: 'Offer weekend viewing with virtual tour option' }, recommendation: 'High conversion potential — prioritise viewing scheduling' },
    ];

    for (const p of predictions) {
      await qr.query(
        `INSERT INTO kiki.predictions (id, "entityType", "entityId", "predictionType", "modelName", "modelVersion", score, confidence, result, recommendation, "validUntil", "createdAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
        [uuid(), p.entityType, p.entityId, p.predictionType, p.modelName, p.modelVersion, p.score, p.confidence, JSON.stringify(p.result), p.recommendation, p.validUntil || null],
      );
    }
    console.log(`  ✓ ${predictions.length} Kiki AI predictions`);

    // ── 22. COMPLIANCE CHECKS & DOCUMENTS ──────────────────────
    console.log('▸ Seeding property documents & compliance checks...');
    const docDefs = [
      { propertyId: properties[0].id, documentKey: 'epc', label: 'EPC Certificate', status: 'verified', issuedDate: pastDate(365), expiryDate: futureDate(365), fileName: 'epc-e14-5ab.pdf', fileUrl: 'https://storage.nextroof.co.uk/docs/epc-e14-5ab.pdf', fileSizeBytes: 245000 },
      { propertyId: properties[0].id, documentKey: 'gas_safety', label: 'Gas Safety Certificate', status: 'verified', issuedDate: pastDate(200), expiryDate: futureDate(165), fileName: 'gas-e14-5ab.pdf', fileUrl: 'https://storage.nextroof.co.uk/docs/gas-e14-5ab.pdf', fileSizeBytes: 182000 },
      { propertyId: properties[0].id, documentKey: 'electrical_eicr', label: 'Electrical Installation Condition Report', status: 'pending', fileName: null, fileUrl: null },
      { propertyId: properties[3].id, documentKey: 'epc', label: 'EPC Certificate', status: 'verified', issuedDate: pastDate(180), expiryDate: futureDate(550), fileName: 'epc-e14-9gg.pdf', fileUrl: 'https://storage.nextroof.co.uk/docs/epc-e14-9gg.pdf', fileSizeBytes: 210000 },
      { propertyId: properties[3].id, documentKey: 'asbestos', label: 'Asbestos Survey', status: 'uploaded', issuedDate: pastDate(90), fileName: 'asbestos-e14-9gg.pdf', fileUrl: 'https://storage.nextroof.co.uk/docs/asbestos-e14-9gg.pdf', fileSizeBytes: 320000 },
      { propertyId: properties[5].id, documentKey: 'epc', label: 'EPC Certificate', status: 'verified', issuedDate: pastDate(60), expiryDate: futureDate(670), fileName: 'epc-ng-lagos.pdf', fileUrl: 'https://storage.nextroof.co.uk/docs/epc-ng-lagos.pdf', fileSizeBytes: 195000 },
    ];

    for (const d of docDefs) {
      await qr.query(
        `INSERT INTO compliance.property_documents (id, "propertyId", "documentKey", label, status, "fileUrl", "fileName", "fileSizeBytes", "issuedDate", "expiryDate")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT ("propertyId", "documentKey") DO UPDATE SET status = EXCLUDED.status`,
        [uuid(), d.propertyId, d.documentKey, d.label, d.status, d.fileUrl || null, d.fileName || null, d.fileSizeBytes || null, d.issuedDate || null, d.expiryDate || null],
      );
    }

    const complianceChecks = [
      { propertyId: properties[0].id, regionCode: 'GB', listingType: 'rent', canList: true, overallScore: 92, blockers: [], warnings: [{ code: 'EPC_EXPIRING', message: 'EPC certificate expires in 365 days', severity: 'warning' }], documentStates: [{ key: 'epc', status: 'verified' }, { key: 'gas_safety', status: 'verified' }, { key: 'electrical_eicr', status: 'pending' }] },
      { propertyId: properties[3].id, regionCode: 'GB', listingType: 'sale', canList: true, overallScore: 78, blockers: [], warnings: [{ code: 'ASBESTOS_PENDING_REVIEW', message: 'Asbestos survey uploaded but not yet reviewed', severity: 'info' }], documentStates: [{ key: 'epc', status: 'verified' }, { key: 'asbestos', status: 'uploaded' }] },
      { propertyId: properties[2].id, regionCode: 'GB', listingType: 'rent', canList: false, overallScore: 45, blockers: [{ code: 'MISSING_EPC', message: 'EPC certificate not found for this property', severity: 'blocker' }, { code: 'MISSING_GAS_SAFETY', message: 'Gas safety certificate missing', severity: 'blocker' }], warnings: [], documentStates: [] },
    ];

    for (const cc of complianceChecks) {
      await qr.query(
        `INSERT INTO compliance.compliance_checks (id, "propertyId", "regionCode", "listingType", "canList", "overallScore", blockers, warnings, "documentStates", "triggeredAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
        [uuid(), cc.propertyId, cc.regionCode, cc.listingType, cc.canList, cc.overallScore, JSON.stringify(cc.blockers), JSON.stringify(cc.warnings), JSON.stringify(cc.documentStates)],
      );
    }
    console.log(`  ✓ ${docDefs.length} property documents, ${complianceChecks.length} compliance checks`);

    // ── DONE ────────────────────────────────────────────────
    await qr.commitTransaction();

    console.log('\n╔══════════════════════════════════════════════╗');
    console.log('║         SEEDING COMPLETE                     ║');
    console.log('╚══════════════════════════════════════════════╝');
    console.log(`  Agencies:      ${agencies.length}`);
    console.log(`  Users:         ${users.length}`);
    console.log(`  Properties:        ${properties.length}`);
    console.log(`  Portal (public):   ${portalCount}`);
    console.log(`  Media:             ${mediaCount}`);
    console.log(`  Clients:           ${clients.length}`);
    console.log(`  Leads:             ${leads.length}`);
    console.log(`  Viewings:          ${viewings.length}`);
    console.log(`  Tenancies:         ${tenancies.length}`);
    console.log(`  Communications:    ${comms.length}`);
    console.log(`  Property Views:    ${viewCount}`);
    console.log(`  Offers:            ${offers.length}`);
    console.log(`  Contracts:         ${contracts.length}`);
    console.log(`  Contractors:       ${contractors.length}`);
    console.log(`  Jobs:              ${jobs.length}`);
    console.log(`  Maintenance Req:   ${maintenanceRequests.length}`);
    console.log(`  Wallets:           ${wallets.length}`);
    console.log(`  Transactions:      ${transactions.length}`);
    console.log(`  Saved Properties:  ${savedProperties.length}`);
    console.log(`  Saved Searches:    ${savedSearches.length}`);
    console.log(`  Tasks:             ${tasks.length}`);
    console.log(`  Kiki Predictions:  ${predictions.length}`);
    console.log(`  Documents:         ${docDefs.length}`);
    console.log(`  Compliance Checks: ${complianceChecks.length}`);
    console.log(`  Total records: ${agencies.length + users.length + properties.length + mediaCount + clients.length + leads.length + viewings.length + tenancies.length + comms.length + viewCount + offers.length + contracts.length + contractors.length + jobs.length + maintenanceRequests.length + wallets.length + transactions.length + savedProperties.length + savedSearches.length + tasks.length + predictions.length + docDefs.length + complianceChecks.length}`);
    console.log('\nDemo logins:');
    console.log('  Admin:        admin@nextroof.co.uk');
    console.log('  Agent:        agent.tom@nextroof.co.uk');
    console.log('  Landlord:     landlord.james@demo.com');
    console.log('  Tenant:       tenant.mike@demo.com');
    console.log('  Contractor:   contractor.steve@demo.com');

  } catch (err) {
    await qr.rollbackTransaction();
    console.error('\n✗ Seed failed:', err);
    throw err;
  } finally {
    await qr.release();
    await ds.destroy();
  }
}

seed().catch(() => process.exit(1));
