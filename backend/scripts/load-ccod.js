const http = require('http');
const https = require('https');
const { Pool } = require('pg');

const CCOD_URL = 'https://use-land-property-data.service.gov.uk/datasets/ccod/download/CCOD_FULL_2026_08.zip';
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

function httpGet(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    mod.get(url, (r) => {
      resolve(r);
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
    CREATE INDEX IF NOT EXISTS idx_ccod_postcode ON land_registry_ccod (postcode);
    CREATE INDEX IF NOT EXISTS idx_ccod_title ON land_registry_ccod (title_number);
    CREATE INDEX IF NOT EXISTS idx_ccod_company ON land_registry_ccod (company_registration_no_1);
  `);

  console.log('downloading CCOD data...');
  let res;
  try {
    res = await httpGet(CCOD_URL);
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
      const b = i * 32;
      params.push(
        `$${b + 1}::text`, `$${b + 2}::text`, `$${b + 3}::text`, `$${b + 4}::text`, `$${b + 5}::text`,
        `$${b + 6}::text`, `$${b + 7}::text`, `$${b + 8}::text`, `$${b + 9}::text`, `$${b + 10}::text`,
        `$${b + 11}::text`, `$${b + 12}::text`, `$${b + 13}::text`, `$${b + 14}::text`, `$${b + 15}::text`,
        `$${b + 16}::text`, `$${b + 17}::text`, `$${b + 18}::text`, `$${b + 19}::text`, `$${b + 20}::text`,
        `$${b + 21}::text`, `$${b + 22}::text`, `$${b + 23}::text`, `$${b + 24}::text`, `$${b + 25}::text`,
        `$${b + 26}::text`, `$${b + 27}::text`, `$${b + 28}::date`, `$${b + 29}::text`, `$${b + 30}::text`, `$${b + 31}::text`,
        `$${b + 32}::text`
      );
      values.push(`(${b + 1}::text,${b + 2}::text,${b + 3}::text,${b + 4}::text,${b + 5}::text,${b + 6}::text,${b + 7}::text,${b + 8}::text,${b + 9}::text,${b + 10}::text,${b + 11}::text,${b + 12}::text,${b + 13}::text,${b + 14}::text,${b + 15}::text,${b + 16}::text,${b + 17}::text,${b + 18}::text,${b + 19}::text,${b + 20}::text,${b + 21}::text,${b + 22}::text,${b + 23}::text,${b + 24}::text,${b + 25}::text,${b + 26}::text,${b + 27}::text,${b + 28}::date,${b + 29}::text,${b + 30}::text,${b + 31}::text,${b + 32}::text)`);
    });
    await pool.query(
      `INSERT INTO land_registry_ccod 
       (title_number, tenure, property_address, district, county, region, postcode, multiple_address_indicator, price_paid,
        proprietor_name_1, company_registration_no_1, proprietorship_category_1, proprietor_address_line_1_1, proprietor_address_line_2_1, proprietor_address_line_3_1, date_proprietor_added_1,
        proprietor_name_2, company_registration_no_2, proprietorship_category_2, proprietor_address_line_1_2, proprietor_address_line_2_2, proprietor_address_line_3_2, date_proprietor_added_2,
        proprietor_name_3, company_registration_no_3, proprietorship_category_3, proprietor_address_line_1_3, proprietor_address_line_2_3, proprietor_address_line_3_3, date_proprietor_added_3,
        proprietor_name_4, company_registration_no_4, proprietorship_category_4, proprietor_address_line_1_4, proprietor_address_line_2_4, proprietor_address_line_3_4, date_proprietor_added_4,
        additional_proprietor_indicator) VALUES ${values.join(',')} ON CONFLICT (title_number) DO UPDATE SET 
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
      if (cols.length < 32) continue;
      const titleNumber = cols[0].replace(/['"]/g, '').trim();
      const tenure = cols[1].replace(/['"]/g, '').trim();
      const propertyAddress = cols[2].replace(/['"]/g, '').trim();
      const district = cols[3].replace(/['"]/g, '').trim();
      const county = cols[4].replace(/['"]/g, '').trim();
      const region = cols[5].replace(/['"]/g, '').trim();
      const postcode = cols[6].replace(/['"]/g, '').trim();
      const multipleAddressIndicator = cols[7].replace(/['"]/g, '').trim();
      const pricePaid = cols[8].replace(/['"]/g, '').trim();
      const pname1 = cols[9].replace(/['"]/g, '').trim();
      const crn1 = cols[10].replace(/['"]/g, '').trim();
      const pcat1 = cols[11].replace(/['"]/g, '').trim();
      const addr1_1 = cols[12].replace(/['"]/g, '').trim();
      const addr1_2 = cols[13].replace(/['"]/g, '').trim();
      const addr1_3 = cols[14].replace(/['"]/g, '').trim();
      const pdate1 = cols[15] ? new Date(cols[15].replace(/['"]/g, '').trim()).toISOString().split('T')[0] : null;
      const pname2 = cols[16].replace(/['"]/g, '').trim();
      const crn2 = cols[17].replace(/['"]/g, '').trim();
      const pcat2 = cols[18].replace(/['"]/g, '').trim();
      const addr2_1 = cols[19].replace(/['"]/g, '').trim();
      const addr2_2 = cols[20].replace(/['"]/g, '').trim();
      const addr2_3 = cols[21].replace(/['"]/g, '').trim();
      const pdate2 = cols[22] ? new Date(cols[22].replace(/['"]/g, '').trim()).toISOString().split('T')[0] : null;
      const pname3 = cols[23].replace(/['"]/g, '').trim();
      const crn3 = cols[24].replace(/['"]/g, '').trim();
      const pcat3 = cols[25].replace(/['"]/g, '').trim();
      const addr3_1 = cols[26].replace(/['"]/g, '').trim();
      const addr3_2 = cols[27].replace(/['"]/g, '').trim();
      const addr3_3 = cols[28].replace(/['"]/g, '').trim();
      const pdate3 = cols[29] ? new Date(cols[29].replace(/['"]/g, '').trim()).toISOString().split('T')[0] : null;
      const pname4 = cols[30].replace(/['"]/g, '').trim();
      const crn4 = cols[31].replace(/['"]/g, '').trim();
      const pcat4 = cols[32] ? cols[32].replace(/['"]/g, '').trim() : '';
      const addPropIndicator = cols[33] ? cols[33].replace(/['"]/g, '').trim() : '';
      batch.push({ titleNumber, tenure, propertyAddress, district, county, region, postcode, multipleAddressIndicator, pricePaid, pname1, crn1, pcat1, addr1_1, addr1_2, addr1_3, pdate1, pname2, crn2, pcat2, addr2_1, addr2_2, addr2_3, pdate2, pname3, crn3, pcat3, addr3_1, addr3_2, addr3_3, pdate3, pname4, crn4, pcat4, addPropIndicator });
      if (batch.length >= batchSize) await flush();
      ingested++;
      if (ingested % 50000 === 0) console.log('processed', ingested);
    }
    res.resume();
  });
  res.on('end', async () => {
    await flush();
    const stats = await pool.query(`SELECT count(*) FROM land_registry_ccod`);
    console.log('DONE processed=' + ingested + ' rows=' + stats.rows[0].count);
    await pool.end();
  });
  res.on('error', (e) => { console.error('STREAM ERR', e); process.exit(1); });
}

main().catch((e) => { console.error('FATAL', e); process.exit(1); });