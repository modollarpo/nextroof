const fs = require('fs');
const https = require('https');
const path = require('path');
const os = require('os');
const readline = require('readline');
const yauzl = require('yauzl');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

const CSV_PATH = process.env.CSV_PATH || '/tmp/leases_full.csv';

const ULPD_BASE = (process.env.LAND_REGISTRY_ULPD_BASE_URL || 'https://use-land-property-data.service.gov.uk/api/v1/').replace(/\/+$/, '');
const API_KEY = process.env.LAND_REGISTRY_API_KEY || '';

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
    // Large Full-file downloads over a potentially slow link need a generous
    // socket timeout; a default 120s can trip mid-stream on a multi-GB file.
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
  const meta = await httpGetJson(`${ULPD_BASE}/datasets/leases`);
  const resource = (meta.result?.resources ?? []).find(
    (r) => (typeof r.name === 'string' && r.name === 'Full File') ||
      (typeof r.file_name === 'string' && /_FULL_/i.test(r.file_name)),
  );
  const name = resource?.name === 'Full File' ? 'Full File' : resource?.file_name;
  if (!resource) throw new Error('Full File resource not found for leases dataset');
  const dl = await httpGetJson(`${ULPD_BASE}/datasets/leases/${encodeURIComponent(resource.file_name)}`);
  const url = dl.result?.download_url;
  if (!url) throw new Error(`No download URL for ${resource.file_name}`);
  return { fileName: name || resource.file_name, url };
}

async function withRetry(fn, label, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      console.error(`${label} attempt ${i} failed: ${e.message}`);
      if (i < attempts) await new Promise((r) => setTimeout(r, 15000 * i));
    }
  }
  throw lastErr;
}

// Downloads the latest Full File zip via the ULPD API and extracts the CSV so
// the existing file-based ingestion below can run unchanged.
async function ensureCsv() {
  if (fs.existsSync(CSV_PATH)) return;
  if (!API_KEY) throw new Error(`CSV not found at ${CSV_PATH} and no LAND_REGISTRY_API_KEY configured`);
  await withRetry(async () => {
    console.log('resolving leases Full File via ULPD API...');
    const r = await resolveFullFileUrl();
    const zipPath = path.join(os.tmpdir(), `lr-leases-${Date.now()}.zip`);
    console.log(`downloading ${r.fileName} ...`);
    await downloadFile(r.url, zipPath);
    console.log('extracting CSV...');
    await unzipFirstCsv(zipPath, CSV_PATH);
    fs.unlinkSync(zipPath);
  }, 'leases Full File fetch', 3);
}

function parseDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  let m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (m) {
    const d = new Date(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
    return sanitize(d);
  }
  // Leading date only: "25 December 1913 renewable as therein mentioned" -> 25 December 1913
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\s+(\d{4})/);
  if (m) {
    const months = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
    const mon = months[m[2].toLowerCase()];
    if (mon !== undefined) {
      const d = new Date(parseInt(m[3], 10), mon, parseInt(m[1], 10));
      return sanitize(d);
    }
  }
  const d = new Date(s);
  return sanitize(d);
}

function sanitize(d) {
  if (!d || isNaN(d.getTime())) return null;
  const iso = d.toISOString().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const yr = parseInt(iso.substring(0, 4), 10);
  // Guard against malformed/extreme years (JS Date can expand to e.g. year 65679).
  if (!(yr >= 1500 && yr <= 2100)) return null;
  return iso;
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += c;
    } else {
      if (c === '"') inQ = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
  }
  out.push(cur);
  return out;
}

function parseTerm(term) {
  if (!term) return { years: null, days: null, start: null, end: null };
  const cleaned = term.trim();
  const m = cleaned.match(/^(\d+)\s+years?(?:\s*\(?less\s+(\d+)\s+days?\)?)?\s+from\s+(.+)$/i);
  if (!m) return { years: null, days: null, start: null, end: null };
  const years = parseInt(m[1], 10) || null;
  const days = m[2] ? parseInt(m[2], 10) : null;
  const start = parseDate(m[3].trim());
  let end = null;
  if (start) {
    const e = new Date(start);
    e.setFullYear(e.getFullYear() + (years || 0));
    if (days) e.setDate(e.getDate() - days);
    if (e.getUTCFullYear() > 9999) end = '9999-12-31';
    else end = e.toISOString().split('T')[0];
  }
  return { years, days, start, end };
}

async function main() {
  await ensureCsv();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS land_registry_leases (
      unique_identifier TEXT PRIMARY KEY,
      tenure TEXT,
      register_property_description TEXT,
      county TEXT,
      region TEXT,
      associated_property_description_id TEXT,
      associated_property_description TEXT,
      os_uprn TEXT,
      price_paid BIGINT,
      reg_order INTEGER,
      date_of_lease DATE,
      term TEXT,
      term_years INTEGER,
      term_days INTEGER,
      lease_start DATE,
      lease_end DATE,
      alienation_clause_indicator TEXT,
      change_indicator TEXT,
      change_date DATE,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_lrl_uprn ON land_registry_leases (os_uprn);
    CREATE INDEX IF NOT EXISTS idx_lrl_postcode ON land_registry_leases (register_property_description);
    CREATE INDEX IF NOT EXISTS idx_lrl_lease_end ON land_registry_leases (lease_end);
    CREATE INDEX IF NOT EXISTS idx_lrl_region ON land_registry_leases (region);
    CREATE TABLE IF NOT EXISTS land_registry_ingest_meta (
      name TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);

  console.log('loading leases FULL from', CSV_PATH);
  const stream = fs.createReadStream(CSV_PATH);
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });

  let batch = [];
  let ingested = 0;
  let deleted = 0;
  let first = true;

  const flush = async () => {
    if (batch.length === 0) return;
    // FULL file can contain multiple rows per unique_identifier (change history);
    // Postgres rejects duplicate keys within a single INSERT, so keep the LAST
    // occurrence per key before upserting against the table.
    const deduped = [...new Map(batch.map((r) => [r.uniqueIdentifier, r])).values()];
    batch = [];
    const params = [];
    const values = [];
    deduped.forEach((r, i) => {
      const b = i * 17;
      params.push(
        r.uniqueIdentifier, r.tenure, r.registerPropertyDescription, r.county, r.region,
        r.associatedPropertyDescriptionId, r.associatedPropertyDescription, r.osUprn,
        r.pricePaid, r.regOrder, r.dateOfLease, r.term, r.termYears, r.termDays,
        r.leaseStart, r.leaseEnd, r.changeIndicator,
      );
      values.push(`($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11},$${b + 12},$${b + 13},$${b + 14},$${b + 15},$${b + 16},$${b + 17}, now())`);
    });
    await pool.query(
      `INSERT INTO land_registry_leases
         (unique_identifier, tenure, register_property_description, county, region,
          associated_property_description_id, associated_property_description, os_uprn,
          price_paid, reg_order, date_of_lease, term, term_years, term_days, lease_start, lease_end,
          change_indicator, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (unique_identifier) DO UPDATE SET
         tenure = EXCLUDED.tenure,
         register_property_description = EXCLUDED.register_property_description,
         county = EXCLUDED.county,
         region = EXCLUDED.region,
         associated_property_description_id = EXCLUDED.associated_property_description_id,
         associated_property_description = EXCLUDED.associated_property_description,
         os_uprn = EXCLUDED.os_uprn,
         price_paid = EXCLUDED.price_paid,
         reg_order = EXCLUDED.reg_order,
         date_of_lease = EXCLUDED.date_of_lease,
         term = EXCLUDED.term,
         term_years = EXCLUDED.term_years,
         term_days = EXCLUDED.term_days,
         lease_start = EXCLUDED.lease_start,
         lease_end = EXCLUDED.lease_end,
         change_indicator = EXCLUDED.change_indicator,
         updated_at = now()`,
      params,
    );
  };

  for await (const line of rl) {
    if (first) {
      first = false;
      if (line.toLowerCase().includes('unique identifier')) continue;
    }
    // Parse CSV line with quoted fields
    const cols = parseCsvLine(line);
    if (cols.length < 13) continue;
    const changeIndicator = cols.length > 13 ? cols[13].trim() : '';
    const changeDate = cols.length > 14 ? cols[14].trim() : null;
    const price = cols[8].trim();
    const term = parseTerm(cols[11]);
    const rec = {
      uniqueIdentifier: cols[0].trim(),
      tenure: cols[1].trim(),
      registerPropertyDescription: cols[2].trim(),
      county: cols[3].trim(),
      region: cols[4].trim(),
      associatedPropertyDescriptionId: cols[5].trim(),
      associatedPropertyDescription: cols[6].trim(),
      osUprn: cols[7].trim(),
      pricePaid: price ? (parseInt(price, 10) || null) : null,
      regOrder: parseInt(cols[9].trim(), 10) || 0,
      dateOfLease: parseDate(cols[10]),
      term: cols[11].trim(),
      termYears: term.years,
      termDays: term.days,
      leaseStart: term.start,
      leaseEnd: term.end,
      changeIndicator,
      changeDate: parseDate(changeDate),
    };

    batch.push(rec);
    if (batch.length >= 500) await flush();
    ingested++;
    if (ingested % 50000 === 0) console.log(`processed ${ingested}`);
  }
  await flush();
  console.log(`DONE processed=${ingested}`);
  const stats = await pool.query(`SELECT count(*) FROM land_registry_leases`);
  console.log(`total rows: ${stats.rows[0].count}`);
  await pool.query(
    `INSERT INTO land_registry_ingest_meta (name, value) VALUES ('leases_last_run', $1)
     ON CONFLICT (name) DO UPDATE SET value = $1, updated_at = now()`,
    [new Date().toISOString()],
  );
  await pool.end();
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });