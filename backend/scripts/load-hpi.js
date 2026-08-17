const http = require('http');
const https = require('https');
const { Pool } = require('pg');

const HPI_URL = 'https://landregistry.data.gov.uk/app/statistics';
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    mod.get(url, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && redirects < 3) {
        resolve(httpGet(r.headers.location, redirects + 1));
      } else {
        resolve(r);
      }
    }).on('error', reject);
  });
}

// HM Land Registry HPI CSV columns (based on known format):
// Date, Region, Area Code, Average Price, Index Value,
// Percentage Change (Month), Percentage Change (Quarter),
// Percentage Change (Year), Sales Count, Property Type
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
    CREATE TABLE IF NOT EXISTS land_registry_hpi (
      id SERIAL PRIMARY KEY,
      date DATE NOT NULL,
      region TEXT NOT NULL,
      area_code TEXT,
      average_price INTEGER,
      index_value DECIMAL(10,2),
      percentage_change_month DECIMAL(5,2),
      percentage_change_quarter DECIMAL(5,2),
      percentage_change_year DECIMAL(5,2),
      sales_count INTEGER,
      property_type TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_hpi_date ON land_registry_hpi (date);
    CREATE INDEX IF NOT EXISTS idx_hpi_region ON land_registry_hpi (region);
    CREATE INDEX IF NOT EXISTS idx_hpi_property_type ON land_registry_hpi (property_type);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_hpi_date_region_type ON land_registry_hpi (date, region, property_type);
  `);

  console.log('downloading HPI data...');
  let res;
  try {
    res = await httpGet(HPI_URL);
  } catch (e) {
    console.error('STREAM ERR', e);
    process.exit(1);
  }

  let buffer = '';
  let batch = [];
  let ingested = 0;
  const batchSize = 5000;

  const flush = async () => {
    if (batch.length === 0) return;
    const params = [];
    const values = [];
    batch.forEach((r, i) => {
      const b = i * 10;
      params.push(
        `$${b + 1}::date`, `$${b + 2}::text`, `$${b + 3}::text`,
        `$${b + 4}::integer`, `$${b + 5}::decimal`, `$${b + 6}::decimal`,
        `$${b + 7}::decimal`, `$${b + 8}::decimal`, `$${b + 9}::integer`, `$${b + 10}::text`
      );
      values.push(`(${b + 1}::date,${b + 2}::text,${b + 3}::text,${b + 4}::integer,${b + 5}::decimal,${b + 6}::decimal,${b + 7}::decimal,${b + 8}::decimal,${b + 9}::integer,${b + 10}::text)`);
    });
    await pool.query(
      `INSERT INTO land_registry_hpi (date, region, area_code, average_price, index_value, percentage_change_month, percentage_change_quarter, percentage_change_year, sales_count, property_type) VALUES ${values.join(',')} ON CONFLICT (date, region, property_type) DO UPDATE SET average_price = EXCLUDED.average_price, index_value = EXCLUDED.index_value, percentage_change_month = EXCLUDED.percentage_change_month, percentage_change_quarter = EXCLUDED.percentage_change_quarter, percentage_change_year = EXCLUDED.percentage_change_year, sales_count = EXCLUDED.sales_count, property_type = EXCLUDED.property_type, updated_at = NOW()`,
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
      if (cols.length < 10) continue;
      const date = new Date(cols[0]).toISOString().split('T')[0];
      const region = cols[1].trim();
      const areaCode = cols[2] ? cols[2].trim() : null;
      const avgPrice = cols[3] ? parseInt(cols[3].replace(/,/g, ''), 10) : null;
      const indexValue = cols[4] ? parseFloat(cols[4]) : null;
      const pctMonth = cols[5] ? parseFloat(cols[5]) : null;
      const pctQuarter = cols[6] ? parseFloat(cols[6]) : null;
      const pctYear = cols[7] ? parseFloat(cols[7]) : null;
      const sales = cols[8] ? parseInt(cols[8], 10) : null;
      const propType = cols[9] ? cols[9].trim() : null;
      batch.push({ date, region, areaCode, avgPrice, indexValue, pctMonth, pctQuarter, pctYear, sales, propType });
      if (batch.length >= batchSize) await flush();
      ingested++;
      if (ingested % 50000 === 0) console.log('processed', ingested);
    }
    res.resume();
  });
  res.on('end', async () => {
    await flush();
    const stats = await pool.query(`SELECT count(*) FROM land_registry_hpi`);
    console.log('DONE processed=' + ingested + ' rows=' + stats.rows[0].count);
    await pool.end();
  });
  res.on('error', (e) => { console.error('STREAM ERR', e); process.exit(1); });
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });