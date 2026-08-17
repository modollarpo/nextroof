const http = require('http');
const https = require('https');
const { Pool } = require('pg');

const URL = 'http://prod.publicdata.landregistry.gov.uk.s3-website-eu-west-1.amazonaws.com/pp-monthly-update-new-version.csv';
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

function httpGet(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && redirects < 3) {
        const loc = r.headers.location;
        const next = loc.startsWith('http') ? loc : (url.startsWith('https:') ? 'https:' : 'http:') + '//' + loc.replace(/^\/+/, '');
        console.log('redirect to', next);
        resolve(httpGet(next, redirects + 1));
      } else {
        resolve(r);
      }
    }).on('error', reject);
  });
}

function parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
  }
  out.push(cur);
  return out;
}

async function main() {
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
    CREATE INDEX IF NOT EXISTS idx_lrpp_postcode ON land_registry_price_paid (postcode);
    CREATE INDEX IF NOT EXISTS idx_lrpp_postcode_date ON land_registry_price_paid (postcode, transfer_date DESC);
  `);

  console.log('downloading...');
  const res = await httpGet(URL);

  let buffer = '';
  let batch = [];
  let ingested = 0;
  const batchSize = 1000;

  const flush = async () => {
    if (batch.length === 0) return;
    const params = [];
    const values = [];
    batch.forEach((r, i) => {
      const b = i * 16;
      params.push(
        r.transactionId, r.price, r.transferDate, r.postcode, r.propertyType,
        r.newBuild, r.tenure, r.paon, r.saon, r.street, r.locality, r.town,
        r.district, r.county, r.ppdCategory, r.recordStatus,
      );
      values.push(`($${b + 1}::text,$${b + 2}::bigint,$${b + 3}::date,$${b + 4}::text,$${b + 5}::text,$${b + 6}::boolean,$${b + 7}::text,$${b + 8}::text,$${b + 9}::text,$${b + 10}::text,$${b + 11}::text,$${b + 12}::text,$${b + 13}::text,$${b + 14}::text,$${b + 15}::text,$${b + 16}::text, now())`);
    });
    await pool.query(
      `INSERT INTO land_registry_price_paid
         (transaction_id, price, transfer_date, postcode, property_type, new_build, tenure,
          paon, saon, street, locality, town, district, county, ppd_category, record_status, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (transaction_id) DO UPDATE SET
         price = EXCLUDED.price, transfer_date = EXCLUDED.transfer_date, postcode = EXCLUDED.postcode,
         property_type = EXCLUDED.property_type, new_build = EXCLUDED.new_build, tenure = EXCLUDED.tenure,
         paon = EXCLUDED.paon, saon = EXCLUDED.saon, street = EXCLUDED.street, locality = EXCLUDED.locality,
         town = EXCLUDED.town, district = EXCLUDED.district, county = EXCLUDED.county,
         ppd_category = EXCLUDED.ppd_category, record_status = EXCLUDED.record_status, updated_at = now()`,
      params,
    );
    batch = [];
  };

  res.setEncoding('utf8');
  res.on('data', async (chunk) => {
    res.pause();
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl);
      buffer = buffer.slice(nl + 1);
      if (!line.trim()) continue;
      const cols = parseCsvLine(line);
      if (cols.length < 16) continue;
      const price = parseInt(cols[1], 10);
      if (!price) continue;
      batch.push({
        transactionId: cols[0].replace(/[{}]/g, '').trim(),
        price,
        transferDate: cols[2].trim().split(' ')[0],
        postcode: cols[3].trim(),
        propertyType: cols[4].trim(),
        newBuild: cols[5].trim() === 'Y',
        tenure: cols[6].trim(),
        paon: cols[7].trim(),
        saon: cols[8].trim(),
        street: cols[9].trim(),
        locality: cols[10].trim(),
        town: cols[11].trim(),
        district: cols[12].trim(),
        county: cols[13].trim(),
        ppdCategory: cols[14].trim(),
        recordStatus: cols[15].trim(),
      });
      if (batch.length >= batchSize) await flush();
      ingested++;
      if (ingested % 50000 === 0) console.log('processed', ingested);
    }
    res.resume();
  });
  res.on('end', async () => {
    await flush();
    const stats = await pool.query(`SELECT count(*) FROM land_registry_price_paid`);
    console.log('DONE processed=' + ingested + ' rows=' + stats.rows[0].count);
    await pool.end();
  });
  res.on('error', (e) => { console.error('STREAM ERR', e); process.exit(1); });
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });
