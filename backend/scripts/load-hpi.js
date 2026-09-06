const https = require('https');
const { Pool } = require('pg');

// HMLR UK House Price Index (UKHPI) — monthly national statistic,
// jointly produced with ONS. Published ~18-22nd each month on
// publicdata.landregistry.gov.uk. One file per publication/data month
// containing the FULL back series (England & Wales from 1995), so a single
// download refreshes the whole HPI history.
const HPI_BASE = 'https://publicdata.landregistry.gov.uk/market-trend-data/house-price-index-data';

// Wide per-property-type file: Date,Region_Name,Area_Code,
//   Detached_Average_Price,Detached_Index,Detached_Monthly_Change,Detached_Annual_Change,
//   Semi_Detached_..., Terraced_..., Flat_...
const TYPE_FILE = (m) => `${HPI_BASE}/Average-prices-Property-Type-${m}.csv`;
// Overall average file: Date,Region_Name,Area_Code,Average_Price,Monthly_Change,Annual_Change,Average_Price_SA
const ALL_FILE = (m) => `${HPI_BASE}/Average-prices-${m}.csv`;

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

const PROPERTY_TYPES = [
  { key: 'detached', label: 'Detached' },
  { key: 'semi', label: 'Semi-Detached' },
  { key: 'terraced', label: 'Terraced' },
  { key: 'flat', label: 'Flat' },
];

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && r.statusCode !== 304) {
        r.resume();
        resolve(httpGet(r.headers.location));
        return;
      }
      if (r.statusCode !== 200) {
        r.resume();
        reject(Object.assign(new Error(`HTTP ${r.statusCode} for ${url}`), { statusCode: r.statusCode }));
        return;
      }
      resolve(r);
    });
    req.setTimeout(120000, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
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

const toInt = (v) => {
  const n = parseInt(String(v || '').replace(/,/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const toDec = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS hpi (
      id SERIAL PRIMARY KEY,
      date DATE NOT NULL,
      region VARCHAR(100) NOT NULL,
      area_code VARCHAR(20),
      average_price INTEGER,
      index_value DECIMAL(10,2),
      percentage_change_month DECIMAL(5,2),
      percentage_change_quarter DECIMAL(5,2),
      percentage_change_year DECIMAL(5,2),
      sales_count INTEGER,
      property_type VARCHAR(20),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_hpi_date ON hpi (date);
    CREATE INDEX IF NOT EXISTS idx_hpi_region ON hpi (region);
    CREATE INDEX IF NOT EXISTS idx_hpi_property_type ON hpi (property_type);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_hpi_date_region_type ON hpi (date, region, property_type);
    CREATE TABLE IF NOT EXISTS land_registry_ingest_meta (
      name TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMPTZ DEFAULT now()
    );
  `);
}

// Each row has the 9 bindable insert columns.
const FLUSH_LIMIT = 2000;

async function ingest(rows) {
  const batch = [];
  let ingested = 0;
  let rowParser = rows.parser;
  const url = rows.url;

  const flush = async () => {
    if (batch.length === 0) return;
    const params = [];
    const values = [];
    batch.forEach((r, i) => {
      const b = i * 9;
      params.push(
        r.date, r.region, r.area_code, r.average_price, r.index_value,
        r.percentage_change_month, r.percentage_change_year, r.sales_count, r.property_type,
      );
      values.push(
        `($${b + 1}::date,$${b + 2}::text,$${b + 3}::text,$${b + 4}::integer,$${b + 5}::decimal,$${b + 6}::decimal,$${b + 7}::decimal,$${b + 8}::integer,$${b + 9}::text, now())`,
      );
    });
    await pool.query(
      `INSERT INTO hpi (date, region, area_code, average_price, index_value, percentage_change_month, percentage_change_year, sales_count, property_type, updated_at)
       VALUES ${values.join(',')}
       ON CONFLICT (date, region, property_type) DO UPDATE SET
         area_code = EXCLUDED.area_code,
         average_price = EXCLUDED.average_price,
         index_value = EXCLUDED.index_value,
         percentage_change_month = EXCLUDED.percentage_change_month,
         percentage_change_year = EXCLUDED.percentage_change_year,
         updated_at = NOW()`,
      params,
    );
    ingested += batch.length;
    batch.length = 0;
  };

  const stream = await httpGet(url);
  stream.setEncoding('utf8');
  let buffer = '';
  for await (const chunk of stream) {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trimEnd('\r');
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      const cols = parseCsvLine(line);
      // Skip the header row (its first column is "Date", not a YYYY-MM-DD).
      if (cols.length < 4 || !/^\d{4}-\d{2}/.test((cols[0] || '').trim())) continue;
      rowParser(cols).forEach((r) => batch.push(r));
      if (batch.length >= FLUSH_LIMIT) await flush();
    }
  }
  await flush();
  return ingested;
}

// Row producers ────────────────────────────────────────────────
const typeRow = (cols) => {
  const date = cols[0] ? `${cols[0].substring(0, 10)}` : null;
  if (!date) return [];
  const region = (cols[1] || '').trim();
  const areaCode = (cols[2] || '').trim();
  if (!region || !areaCode) return [];
  return PROPERTY_TYPES.map((t, i) => {
    const b = 3 + i * 4;
    return {
      date,
      region,
      area_code: areaCode,
      property_type: t.label,
      average_price: toInt(cols[b]),
      index_value: toDec(cols[b + 1]),
      percentage_change_month: toDec(cols[b + 2]),
      percentage_change_year: toDec(cols[b + 3]),
      sales_count: null,
    };
  });
};

const allRow = (cols) => {
  const date = cols[0] ? `${cols[0].substring(0, 10)}` : null;
  if (!date) return [];
  const region = (cols[1] || '').trim();
  const areaCode = (cols[2] || '').trim();
  if (!region || !areaCode) return [];
  return [{
    date,
    region,
    area_code: areaCode,
    property_type: 'All',
    average_price: toInt(cols[3]),
    index_value: null,
    percentage_change_month: toDec(cols[4]),
    percentage_change_year: toDec(cols[5]),
    sales_count: null,
  }];
};

async function main() {
  await ensureSchema();

  // UKHPI publishes ~18-22nd; find the most recent published month available.
  const months = [];
  const now = new Date();
  for (let i = 0; i < 8; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  let run = null;
  for (const m of months) {
    try {
      const url = TYPE_FILE(m);
      const stream = await httpGet(url);
      stream.resume();
      run = { month: m, typeUrl: url, allUrl: ALL_FILE(m) };
      console.log(`Found published HPI data for ${m}`);
      break;
    } catch (e) {
      console.log(`No HPI file yet for ${m} (${e.statusCode || e.message})`);
    }
  }
  if (!run) {
    console.error('FATAL: no published UKHPI file found in the last 8 months');
    process.exit(1);
  }

  // Ingest per-property-type full series.
  const count = await ingest({ url: run.typeUrl, parser: typeRow });

  // Ingest the overall (all-properties) series when available.
  let countAll = 0;
  try {
    await httpGet(run.allUrl).then((s) => { s.resume(); });
    countAll = await ingest({ url: run.allUrl, parser: allRow });
  } catch (e) {
    console.log(`Overall average file not available (${e.statusCode || e.message}); skipping 'All' rows`);
  }
  const parsedRows = count + countAll;

  await pool.query(
    `INSERT INTO land_registry_ingest_meta (name, value) VALUES ('hpi_last_run', $1)
     ON CONFLICT (name) DO UPDATE SET value = $1, updated_at = now()`,
    [new Date().toISOString()],
  );

  const stats = await pool.query(
    `SELECT COUNT(*)::int AS total, MIN(date)::text AS earliest, MAX(date)::text AS latest
     FROM hpi`,
  );
  console.log(`DONE parsed=${parsedRows} rows=${stats.rows[0].total} range=${stats.rows[0].earliest}..${stats.rows[0].latest}`);
  await pool.end();
}

main().catch((e) => { console.error('FATAL', e.message); process.exit(1); });