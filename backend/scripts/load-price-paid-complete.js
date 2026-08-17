/**
 * One-time full backfill of HM Land Registry Price Paid Data (pp-complete.csv).
 *
 * This is the ~2GB / ~25M-row full snapshot (all England & Wales transactions
 * since 1995). It is intentionally a DIFFERENT path from the monthly ingest in
 * price-paid.service.ts: it streams into a staging table with no indexes, then
 * merges into land_registry_price_paid with a single ON CONFLICT upsert.
 *
 * Usage:
 *   node scripts/load-price-paid-complete.js                      # full load
 *   node scripts/load-price-paid-complete.js --resume-from 5000000  # resume after a failed run
 *   node scripts/load-price-paid-complete.js --limit 100000       # smoke test (ingest N rows then stop)
 *   node scripts/load-price-paid-complete.js --source <url>       # custom source
 *
 * Idempotent: safe to re-run. Existing rows are overwritten by the newer
 * complete-file values; staging is dropped/truncated at the start of every run.
 */
const https = require('https');
const http = require('http');
const { Pool } = require('pg');
const readline = require('readline');

const DEFAULT_URL = 'https://price-paid-data.publicdata.landregistry.gov.uk/pp-complete.csv';
const STAGING = 'land_registry_price_paid_staging';
const BATCH_SIZE = 4000; // 4000 rows x 16 cols = 64,000 params (< PG 65,535 limit)

function arg(name, fallback) {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.split('=')[1];
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
function hasArg(name) {
  return process.argv.some((a) => a === `--${name}`);
}

const SOURCE_URL = arg('source', DEFAULT_URL);
const RESUME_FROM = parseInt(arg('resume-from', '0'), 10) || 0;
const LIMIT = parseInt(arg('limit', '0'), 10) || 0;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 8,
connectionTimeoutMillis: 30000,
  statement_timeout: 600000,
});
DROP TABLE IF EXISTS ${STAGING};

function httpGet(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && redirects < 5) {
        const loc = r.headers.location;
        const next = loc.startsWith('http') ? loc : (url.startsWith('https:') ? 'https:' : 'http:') + '//' + loc.replace(/^\/+/, '');
        console.log(`redirect -> ${next}`);
        r.resume();
        resolve(httpGet(next, redirects + 1));
      } else if (r.statusCode !== 200) {
        reject(new Error(`HTTP ${r.statusCode} from ${url}`));
      } else {
        resolve(r);
      }
    });
    req.setTimeout(120000, () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
  });
}

function mapRow(row) {
  const get = (i) => (row[i] ?? '').trim();
  return {
    transactionId: get(0).replace(/[{}]/g, ''),
    price: parseInt(get(1), 10) || 0,
    transferDate: get(2).split(' ')[0],
    postcode: get(3),
    propertyType: get(4),
    newBuild: get(5) === 'Y',
    tenure: get(6),
    paon: get(7),
    saon: get(8),
    street: get(9),
    locality: get(10),
    town: get(11),
    district: get(12),
    county: get(13),
    ppdCategory: get(14),
    recordStatus: get(15),
  };
}

function parseCsvLine(line) {
  const fields = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '"') {
          if (j + 1 < line.length && line[j + 1] === '"') { j += 2; continue; }
          break;
        }
        j++;
      }
      fields.push(line.slice(i + 1, j).replace(/""/g, '"'));
      i = j + 1 < line.length ? j + 2 : j + 1; // skip closing quote + comma, or end of line
    } else {
      let j = line.indexOf(',', i);
      if (j === -1) j = line.length;
      fields.push(line.slice(i, j));
      i = j + 1;
    }
  }
  return fields;
}

function insertSql(records) {
  const params = [];
  const values = [];
  records.forEach((r, i) => {
    const b = i * 16;
    params.push(
      r.transactionId, r.price, r.transferDate, r.postcode, r.propertyType,
      r.newBuild, r.tenure, r.paon, r.saon, r.street, r.locality, r.town,
      r.district, r.county, r.ppdCategory, r.recordStatus,
    );
    values.push(`($${b + 1}::text,$${b + 2}::bigint,$${b + 3}::date,$${b + 4}::text,$${b + 5}::text,$${b + 6}::boolean,$${b + 7}::text,$${b + 8}::text,$${b + 9}::text,$${b + 10}::text,$${b + 11}::text,$${b + 12}::text,$${b + 13}::text,$${b + 14}::text,$${b + 15}::text,$${b + 16}::text, now())`);
  });
  return {
    sql: `INSERT INTO ${STAGING}
            (transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
             paon, saon, street, locality, town, district, county, ppd_category, record_status, updated_at)
          VALUES ${values.join(',')}`,
    params,
  };
}

async function main() {
  console.log(`source: ${SOURCE_URL}`);
  console.log(`resume-from: ${RESUME_FROM}, limit: ${LIMIT || 'unlimited'}`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS land_registry_price_paid (
      transaction_id TEXT PRIMARY KEY,
      price INTEGER NOT NULL,
      transfer_date DATE NOT NULL,
      postcode TEXT NOT NULL,
      property_type TEXT,
      new_build BOOLEAN,
      tenure TEXT,
      paon TEXT,
      saon TEXT,
      street TEXT,
      locality TEXT,
      town TEXT,
      district TEXT,
      county TEXT,
      ppd_category TEXT,
      record_status TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  await pool.query(`DROP TABLE IF EXISTS ${STAGING}`);
  await pool.query(`
    CREATE TABLE ${STAGING} (
      transaction_id TEXT,
      price INTEGER NOT NULL,
      transfer_date DATE NOT NULL,
      postcode TEXT NOT NULL,
      property_type TEXT,
      new_build BOOLEAN,
      tenure TEXT,
      paon TEXT,
      saon TEXT,
      street TEXT,
      locality TEXT,
      town TEXT,
      district TEXT,
      county TEXT,
      ppd_category TEXT,
      record_status TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  const before = await pool.query(`SELECT count(*)::int AS c FROM land_registry_price_paid`);
  console.log(`target rows before: ${before.rows[0].c}`);

  console.log('downloading & streaming into staging...');
  const res = await httpGet(SOURCE_URL);

  const rl = readline.createInterface({ input: res, crlfDelay: Infinity });

  let batch = [];
  let ingested = 0;
  let skipped = 0;
  let errors = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    const { sql, params } = insertSql(batch);
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await pool.query(sql, params);
        batch = [];
        return;
      } catch (e) {
        errors++;
        if (attempt < 3) {
          const delay = 5000 * attempt;
          console.error(`staging insert attempt ${attempt}/3 failed: ${e.message}; retrying in ${delay / 1000}s`);
          await new Promise((r) => setTimeout(r, delay));
        } else {
          console.error(`staging insert failed after 3 attempts: ${e.message}`);
          throw e;
        }
      }
    }
    batch = [];
  };

  try {
    for await (const line of rl) {
      if (!line.trim()) continue;
      if (skipped < RESUME_FROM) { skipped++; continue; }
      const row = parseCsvLine(line);
      if (row.length < 16) continue;
      const rec = mapRow(row);
      if (rec.price > 0 && rec.transactionId) {
        batch.push(rec);
        if (batch.length >= BATCH_SIZE) await flush();
      }
      ingested++;
      if (ingested % 1000000 === 0) console.log(`processed ${ingested.toLocaleString()} rows`);
      if (LIMIT && ingested >= LIMIT) {
        await flush();
        rl.close();
        res.destroy();
        break;
      }
    }
  } finally {
    await flush();
  }

  const staged = await pool.query(`SELECT count(*)::int AS c FROM ${STAGING}`);
  console.log(`staged: ${staged.rows[0].c.toLocaleString()} rows`);

  try {
    console.log('dropping indexes before merge...');
    await pool.query(`DROP INDEX IF EXISTS idx_lrpp_postcode`);
    await pool.query(`DROP INDEX IF EXISTS idx_lrpp_postcode_date`);

    console.log('merging into land_registry_price_paid (ON CONFLICT upsert)...');
    await pool.query(`
      INSERT INTO land_registry_price_paid
        (transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
         paon, saon, street, locality, town, district, county, ppd_category, record_status, updated_at)
      SELECT transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
             paon, saon, street, locality, town, district, county, ppd_category, record_status, now()
      FROM ${STAGING}
      WHERE record_status <> 'D'
      ON CONFLICT (transaction_id) DO UPDATE SET
        price = EXCLUDED.price, transfer_date = EXCLUDED.transfer_date, postcode = EXCLUDED.postcode,
        property_type = EXCLUDED.property_type, new_build = EXCLUDED.new_build, tenure = EXCLUDED.tenure,
        paon = EXCLUDED.paon, saon = EXCLUDED.saon, street = EXCLUDED.street, locality = EXCLUDED.locality,
        town = EXCLUDED.town, district = EXCLUDED.district, county = EXCLUDED.county,
        ppd_category = EXCLUDED.ppd_category, record_status = EXCLUDED.record_status, updated_at = now()
    `);

    const deleted = await pool.query(`
      DELETE FROM land_registry_price_paid
      WHERE transaction_id IN (SELECT transaction_id FROM ${STAGING} WHERE record_status = 'D')
    `);
    console.log(`removed withdrawn (D) rows: ${deleted.rowCount}`);

    console.log('recreating indexes...');
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_lrpp_postcode ON land_registry_price_paid (postcode)`);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_lrpp_postcode_date ON land_registry_price_paid (postcode, transfer_date DESC)`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS land_registry_ingest_meta (
        name TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
    `);
    await pool.query(`
      INSERT INTO land_registry_ingest_meta (name, value) VALUES ('price_paid_last_run', now()::text)
      ON CONFLICT (name) DO UPDATE SET value = now()::text, updated_at = now()
    `);
  } finally {
    console.log('cleaning up staging table...');
    await pool.query(`DROP TABLE IF EXISTS ${STAGING}`).catch(() => {});
  }

  const after = await pool.query(`SELECT count(*)::int AS c FROM land_registry_price_paid`);
  const earliest = await pool.query(`SELECT min(transfer_date)::text AS min, max(transfer_date)::text AS max FROM land_registry_price_paid`);
  console.log('DONE');
  console.log(`  target rows: ${before.rows[0].c.toLocaleString()} -> ${after.rows[0].c.toLocaleString()} (+${(after.rows[0].c - before.rows[0].c).toLocaleString()})`);
  console.log(`  date range:  ${earliest.rows[0].min} -> ${earliest.rows[0].max}`);
  console.log(`  processed:   ${ingested.toLocaleString()} (errors: ${errors})`);

  await pool.end();
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
