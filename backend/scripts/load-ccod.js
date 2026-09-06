const fs = require('fs');
const https = require('https');
const path = require('path');
const os = require('os');
const readline = require('readline');
const yauzl = require('yauzl');
const { Pool } = require('pg');

// Commercial and Corporate Ownership Data (CCOD) — full backfill.
// Resolves the latest published Full File through the Use Land and Property
// Data API (pre-signed, ~seconds validity), downloads the zip, extracts the
// CSV and ingests it in batches (upserting on title_number for re-runs).
// Falls back to the hardcoded static URL when the API key is not configured.

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

const ULPD_BASE = (process.env.LAND_REGISTRY_ULPD_BASE_URL || 'https://use-land-property-data.service.gov.uk/api/v1/').replace(/\/+$/, '');
const API_KEY = process.env.LAND_REGISTRY_API_KEY || '';
const HARDCODED_URL = 'https://use-land-property-data.service.gov.uk/datasets/ccod/download/CCOD_FULL_2026_09.zip';

function httpGet(url, headers = {}, timeoutMs = 600000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
        r.resume();
        resolve(httpGet(r.headers.location, headers, timeoutMs));
        return;
      }
      if (r.statusCode !== 200) {
        r.resume();
        reject(Object.assign(new Error(`HTTP ${r.statusCode} for ${url}`), { statusCode: r.statusCode }));
        return;
      }
      resolve(r);
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

async function httpGetJson(url) {
  const res = await httpGet(url, { Authorization: API_KEY, Accept: 'application/json' });
  res.setEncoding('utf8');
  let body = '';
  for await (const chunk of res) body += chunk;
  return JSON.parse(body);
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    httpGet(url, {}, 1800000) // 30 min for the multi-GB Full file
      .then((res) => {
        const ws = fs.createWriteStream(dest);
        res.pipe(ws);
        ws.on('finish', () => ws.close(() => resolve()));
        ws.on('error', reject);
        res.on('error', reject);
      })
      .catch(reject);
  });
}

function unzipFirstCsv(zipPath, dest) {
  return new Promise((resolve, reject) => {
    yauzl.open(zipPath, { lazyEntries: true }, (err, zipfile) => {
      if (err || !zipfile) return reject(err ?? new Error('Failed to open zip'));
      zipfile.on('entry', (entry) => {
        if (!/\.csv$/i.test(entry.fileName)) { zipfile.readEntry(); return; }
        zipfile.openReadStream(entry, (se, readStream) => {
          if (se || !readStream) { zipfile.close(); return reject(se ?? new Error('Failed to open zip entry')); }
          const ws = fs.createWriteStream(dest);
          readStream.pipe(ws);
          ws.on('finish', () => { zipfile.close(); ws.close(() => resolve()); });
          ws.on('error', reject);
          readStream.on('error', reject);
        });
      });
      zipfile.on('end', () => reject(new Error('No CSV entry found in archive')));
      zipfile.on('error', reject);
      zipfile.readEntry();
    });
  });
}

async function resolveFullFileUrl() {
  const meta = await httpGetJson(`${ULPD_BASE}/datasets/ccod`);
  const resource = (meta.result?.resources ?? []).find(
    (r) => (typeof r.name === 'string' && /full/i.test(r.name)) ||
      (typeof r.file_name === 'string' && /_FULL_/i.test(r.file_name)),
  );
  if (!resource) throw new Error('No Full File resource found for ccod dataset');
  const dl = await httpGetJson(`${ULPD_BASE}/datasets/ccod/${encodeURIComponent(resource.file_name)}`);
  const url = dl.result?.download_url;
  if (!url) throw new Error(`No download URL for ${resource.file_name}`);
  return { fileName: resource.file_name, url };
}

function parseCsvLine(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

// 38 ingestable columns per row (title_number ... additional_proprietor_indicator)
const NCOLS = 38;
// PostgreSQL allows at most 65535 bound parameters per statement; keep well
// under that: 1500 rows x 38 params = 57000 placeholders.
const FLUSH_LIMIT = 1500;

async function main() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS land_registry_ccod (
      id SERIAL PRIMARY KEY,
      title_number TEXT,
      tenure TEXT,
      property_address TEXT,
      district TEXT,
      county TEXT,
      region TEXT,
      postcode TEXT,
      multiple_address_indicator TEXT,
      price_paid TEXT,
      proprietor_name_1 TEXT,
      company_registration_no_1 TEXT,
      proprietorship_category_1 TEXT,
      proprietor_address_line_1_1 TEXT,
      proprietor_address_line_2_1 TEXT,
      proprietor_address_line_3_1 TEXT,
      date_proprietor_added_1 DATE,
      proprietor_name_2 TEXT,
      company_registration_no_2 TEXT,
      proprietorship_category_2 TEXT,
      proprietor_address_line_1_2 TEXT,
      proprietor_address_line_2_2 TEXT,
      proprietor_address_line_3_2 TEXT,
      date_proprietor_added_2 DATE,
      proprietor_name_3 TEXT,
      company_registration_no_3 TEXT,
      proprietorship_category_3 TEXT,
      proprietor_address_line_1_3 TEXT,
      proprietor_address_line_2_3 TEXT,
      proprietor_address_line_3_3 TEXT,
      date_proprietor_added_3 DATE,
      proprietor_name_4 TEXT,
      company_registration_no_4 TEXT,
      proprietorship_category_4 TEXT,
      proprietor_address_line_1_4 TEXT,
      proprietor_address_line_2_4 TEXT,
      proprietor_address_line_3_4 TEXT,
      date_proprietor_added_4 DATE,
      additional_proprietor_indicator TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_ccod_title ON land_registry_ccod (title_number);
    CREATE INDEX IF NOT EXISTS idx_ccod_postcode ON land_registry_ccod (postcode);
    CREATE INDEX IF NOT EXISTS idx_ccod_title ON land_registry_ccod (title_number);
    CREATE INDEX IF NOT EXISTS idx_ccod_company ON land_registry_ccod (company_registration_no_1);
    CREATE TABLE IF NOT EXISTS land_registry_ingest_meta (
      name TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  let fileName;
  let url;
  if (API_KEY) {
    console.log('resolving latest CCOD Full File via ULPD API...');
    const r = await resolveFullFileUrl();
    fileName = r.fileName;
    url = r.url;
    console.log(`resolved ${fileName}`);
  } else {
    fileName = url.split('/').pop();
    url = HARDCODED_URL;
    console.log('no LAND_REGISTRY_API_KEY; using hardcoded URL');
  }

  const zipPath = path.join(os.tmpdir(), `lr-ccod-${Date.now()}.zip`);
  const csvPath = path.join(os.tmpdir(), `lr-ccod-${Date.now()}.csv`);
  console.log('downloading CCOD data...');
  await downloadFile(url, zipPath);
  console.log('extracting...');
  await unzipFirstCsv(zipPath, csvPath);
  fs.unlinkSync(zipPath);

  console.log('ingesting', fileName);
  const rl = readline.createInterface({ input: fs.createReadStream(csvPath), crlfDelay: Infinity });

  let batch = [];
  let ingested = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    const params = [];
    const values = [];
    batch.forEach((r, i) => {
      const b = i * NCOLS;
      params.push(
        r.titleNumber, r.tenure, r.propertyAddress, r.district, r.county, r.region, r.postcode, r.multipleAddressIndicator, r.pricePaid,
        r.pname1, r.crn1, r.pcat1, r.addr1_1, r.addr1_2, r.addr1_3, r.pdate1,
        r.pname2, r.crn2, r.pcat2, r.addr2_1, r.addr2_2, r.addr2_3, r.pdate2,
        r.pname3, r.crn3, r.pcat3, r.addr3_1, r.addr3_2, r.addr3_3, r.pdate3,
        r.pname4, r.crn4, r.pcat4, r.addr4_1, r.addr4_2, r.addr4_3, r.pdate4, r.addPropIndicator,
      );
      const ph = [];
      for (let k = 1; k <= NCOLS; k++) ph.push(`$${b + k}`);
      values.push(`(${ph.join(',')}, now())`);
    });
    await pool.query(
      `INSERT INTO land_registry_ccod
         (title_number, tenure, property_address, district, county, region, postcode, multiple_address_indicator, price_paid,
          proprietor_name_1, company_registration_no_1, proprietorship_category_1, proprietor_address_line_1_1, proprietor_address_line_2_1, proprietor_address_line_3_1, date_proprietor_added_1,
          proprietor_name_2, company_registration_no_2, proprietorship_category_2, proprietor_address_line_1_2, proprietor_address_line_2_2, proprietor_address_line_3_2, date_proprietor_added_2,
          proprietor_name_3, company_registration_no_3, proprietorship_category_3, proprietor_address_line_1_3, proprietor_address_line_2_3, proprietor_address_line_3_3, date_proprietor_added_3,
          proprietor_name_4, company_registration_no_4, proprietorship_category_4, proprietor_address_line_1_4, proprietor_address_line_2_4, proprietor_address_line_3_4, date_proprietor_added_4,
          additional_proprietor_indicator, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (title_number) DO UPDATE SET
         tenure = EXCLUDED.tenure, property_address = EXCLUDED.property_address, district = EXCLUDED.district, county = EXCLUDED.county,
         region = EXCLUDED.region, postcode = EXCLUDED.postcode, multiple_address_indicator = EXCLUDED.multiple_address_indicator, price_paid = EXCLUDED.price_paid,
         proprietor_name_1 = EXCLUDED.proprietor_name_1, company_registration_no_1 = EXCLUDED.company_registration_no_1, proprietorship_category_1 = EXCLUDED.proprietorship_category_1,
         proprietor_address_line_1_1 = EXCLUDED.proprietor_address_line_1_1, proprietor_address_line_2_1 = EXCLUDED.proprietor_address_line_2_1, proprietor_address_line_3_1 = EXCLUDED.proprietor_address_line_3_1, date_proprietor_added_1 = EXCLUDED.date_proprietor_added_1,
         proprietor_name_2 = EXCLUDED.proprietor_name_2, company_registration_no_2 = EXCLUDED.company_registration_no_2, proprietorship_category_2 = EXCLUDED.proprietorship_category_2,
         proprietor_address_line_1_2 = EXCLUDED.proprietor_address_line_1_2, proprietor_address_line_2_2 = EXCLUDED.proprietor_address_line_2_2, proprietor_address_line_3_2 = EXCLUDED.proprietor_address_line_3_2, date_proprietor_added_2 = EXCLUDED.date_proprietor_added_2,
         proprietor_name_3 = EXCLUDED.proprietor_name_3, company_registration_no_3 = EXCLUDED.company_registration_no_3, proprietorship_category_3 = EXCLUDED.proprietorship_category_3,
         proprietor_address_line_1_3 = EXCLUDED.proprietor_address_line_1_3, proprietor_address_line_2_3 = EXCLUDED.proprietor_address_line_2_3, proprietor_address_line_3_3 = EXCLUDED.proprietor_address_line_3_3, date_proprietor_added_3 = EXCLUDED.date_proprietor_added_3,
         proprietor_name_4 = EXCLUDED.proprietor_name_4, company_registration_no_4 = EXCLUDED.company_registration_no_4, proprietorship_category_4 = EXCLUDED.proprietorship_category_4,
         proprietor_address_line_1_4 = EXCLUDED.proprietor_address_line_1_4, proprietor_address_line_2_4 = EXCLUDED.proprietor_address_line_2_4, proprietor_address_line_3_4 = EXCLUDED.proprietor_address_line_3_4, date_proprietor_added_4 = EXCLUDED.date_proprietor_added_4,
         additional_proprietor_indicator = EXCLUDED.additional_proprietor_indicator, updated_at = NOW()`,
      params,
    );
    batch = [];
  };

  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    if (cols.length < 34) continue;
    // Skip the header/column-name row.
    if (/title\s*number/i.test((cols[0] || '').trim())) continue;
    const clean = (i) => (cols[i] ? cols[i].replace(/['"]/g, '').trim() : '');
    const date = (i) => {
      const s = clean(i);
      if (!s) return null;
      // CCOD dates are DD/MM/YYYY; also accept ISO YYYY-MM-DD.
      let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      let y, mo, d;
      if (m) { y = +m[3]; mo = +m[2]; d = +m[1]; }
      else { m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } }
      if (!m) return null;
      // Guard against malformed/extreme years (JS Date can expand to e.g. year 65679).
      if (!(y >= 1500 && y <= 2100) || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const dt = new Date(Date.UTC(y, mo - 1, d));
      return dt.toISOString().split('T')[0];
    };
    batch.push({
      titleNumber: clean(0), tenure: clean(1), propertyAddress: clean(2), district: clean(3), county: clean(4),
      region: clean(5), postcode: clean(6), multipleAddressIndicator: clean(7), pricePaid: clean(8),
      pname1: clean(9), crn1: clean(10), pcat1: clean(11), addr1_1: clean(12), addr1_2: clean(13), addr1_3: clean(14), pdate1: date(15),
      pname2: clean(16), crn2: clean(17), pcat2: clean(18), addr2_1: clean(19), addr2_2: clean(20), addr2_3: clean(21), pdate2: date(22),
      pname3: clean(23), crn3: clean(24), pcat3: clean(25), addr3_1: clean(26), addr3_2: clean(27), addr3_3: clean(28), pdate3: date(29),
      pname4: clean(30), crn4: clean(31), pcat4: clean(32), addr4_1: clean(33), addr4_2: clean(34), addr4_3: clean(35), pdate4: date(36),
      addPropIndicator: clean(37),
    });
    if (batch.length >= FLUSH_LIMIT) await flush();
    ingested++;
    if (ingested % 50000 === 0) console.log('processed', ingested);
  }
  await flush();
  fs.unlinkSync(csvPath);

  await pool.query(
    `INSERT INTO land_registry_ingest_meta (name, value) VALUES ('ccod_last_run', $1)
     ON CONFLICT (name) DO UPDATE SET value = $1, updated_at = now()`,
    [new Date().toISOString()],
  );

  const stats = await pool.query(`SELECT count(*)::int AS total FROM land_registry_ccod`);
  console.log('DONE processed=' + ingested + ' rows=' + stats.rows[0].total);
  await pool.end();
}

main().catch((e) => { console.error('FATAL', e.message); process.exit(1); });