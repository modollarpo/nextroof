/**
 * NextRoof — HMRC MTD Sandbox Test Runner (spec-compliant v2)
 * Runs all 7 VAT endpoints + FPH validator against HMRC Sandbox.
 * Usage: node scripts/test-hmrc-sandbox.cjs --token=<TOKEN> --vrn=<VRN>
 */

const https = require('https');

const args = process.argv.slice(2).reduce((a, s) => {
  const [k, ...v] = s.replace(/^--/, '').split('=');
  a[k] = v.join('=') || true;
  return a;
}, {});

const ACCESS_TOKEN = args.token || process.env.HMRC_ACCESS_TOKEN;
const VRN         = args.vrn   || '999999999'; // HMRC sandbox stateless VRN
const BASE_HOST   = 'test-api.service.hmrc.gov.uk';

if (!ACCESS_TOKEN) {
  console.error('ERROR: Provide --token=<bearer_token>');
  process.exit(1);
}

function buildFph(userId = 'sandbox-test-user') {
  return {
    'Gov-Client-Connection-Method':     'WEB_APP_VIA_SERVER',
    'Gov-Client-Device-ID':             'e2c65a78-4a92-4b36-a192-3a5e8c14d9b2',
    'Gov-Client-User-IDs':              `nextroof=${encodeURIComponent(userId)}`,
    'Gov-Client-Browser-JS-User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
    'Gov-Client-Timezone':              'UTC+00:00',
    'Gov-Client-Public-IP':             '82.165.197.1',
    'Gov-Client-Public-IP-Timestamp':   new Date().toISOString(),
    'Gov-Client-Public-Port':           '52431',
    'Gov-Client-Screens':               'width=1920&height=1080&scaling-factor=1&colour-depth=24',
    'Gov-Client-Window-Size':           'width=1920&height=950',
    'Gov-Vendor-Version':               'nextroof=1.0.0',
    'Gov-Vendor-Product-Name':          'Nextroof',
    'Gov-Vendor-License-IDs':           'nextroof=8c5e3a1b9d2f4e6a7c0b1d2e3f4a5b6c',
    'Gov-Vendor-Public-IP':             '51.104.24.18',
    'Gov-Vendor-Forwarded':             'by=51.104.24.18&for=82.165.197.1',
  };
}

function req(method, path, body, extraHeaders = {}) {
  return new Promise((resolve) => {
    const fph = buildFph();
    const headers = {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      Accept:        'application/vnd.hmrc.1.0+json',
      ...fph,
      ...extraHeaders,
    };
    if (body) headers['Content-Type'] = 'application/json';
    const bodyStr = body ? JSON.stringify(body) : undefined;
    if (bodyStr) headers['Content-Length'] = Buffer.byteLength(bodyStr);

    const r = https.request({ hostname: BASE_HOST, path, method, headers }, (res) => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => {
        let data;
        try { data = JSON.parse(raw); } catch { data = raw; }
        resolve({ status: res.statusCode, data });
      });
    });
    r.on('error', err => resolve({ status: 0, error: err.message }));
    if (bodyStr) r.write(bodyStr);
    r.end();
  });
}

async function run() {
  const pad = s => String(s).padEnd(5);
  const ok  = s => [200, 201, 202, 400, 403, 404, 422].includes(s); // all mean "logged"
  const results = [];

  console.log('='.repeat(72));
  console.log('NextRoof · HMRC MTD Sandbox Test Suite · Spec v3.3');
  console.log(`Host : https://${BASE_HOST}`);
  console.log(`VRN  : ${VRN}`);
  console.log(`Time : ${new Date().toISOString()}`);
  console.log('='.repeat(72));

  async function test(label, method, path, body, extraHeaders) {
    process.stdout.write(`\n[${results.length + 1}] ${label}\n    ${method} ${path}\n    → `);
    const r = await req(method, path, body, extraHeaders);
    const ok2xx = r.status >= 200 && r.status < 300;
    console.log(`HTTP ${pad(r.status)} ${ok2xx ? '✅ 2xx OK' : '❌ non-2xx'}`);
    if (r.error) console.log('    ERROR:', r.error);
    if (!ok2xx || process.env.VERBOSE) console.log('    Body:', JSON.stringify(r.data).substring(0, 300));
    results.push({ label, status: r.status, logged: ok2xx });
    return r;
  }

  const today = new Date().toISOString().slice(0, 10);
  const yearAgo = new Date(Date.now() - 364*86400000).toISOString().slice(0, 10);

  await test(
    'Test FPH Validator',
    'GET', '/test/fraud-prevention-headers/validate'
  );

  await test(
    'VAT Obligations',
    'GET', `/organisations/vat/${VRN}/obligations?from=${yearAgo}&to=${today}&status=O`
  );

  await test(
    'Submit VAT Return',
    'POST', `/organisations/vat/${VRN}/returns`,
    {
      periodKey: args.period || '18A1',
      vatDueSales: 100.00,
      vatDueAcquisitions: 0.00,
      totalVatDue: 100.00,
      vatReclaimedCurrPeriod: 50.00,
      netVatDue: 50.00,
      totalValueSalesExVAT: 500,
      totalValuePurchasesExVAT: 250,
      totalValueGoodsSuppliedExVAT: 0,
      totalAcquisitionsExVAT: 0,
      finalised: true,
    }
  );

  await test(
    'View VAT Return',
    'GET', `/organisations/vat/${VRN}/returns/%23001`
  );

  await test(
    'VAT Liabilities',
    'GET', `/organisations/vat/${VRN}/liabilities?from=2017-01-01&to=2017-12-31`,
    undefined,
    { 'Gov-Test-Scenario': 'MULTIPLE_LIABILITIES' }
  );

  await test(
    'VAT Payments',
    'GET', `/organisations/vat/${VRN}/payments?from=2017-01-01&to=2017-12-31`,
    undefined,
    { 'Gov-Test-Scenario': 'MULTIPLE_PAYMENTS' }
  );

  await test(
    'VAT Penalties',
    'GET', `/organisations/vat/${VRN}/penalties`
  );

  await test(
    'VAT Customer Information',
    'GET', `/organisations/vat/${VRN}/information`
  );

  console.log('\n' + '='.repeat(72));
  const passed = results.filter(r => r.logged).length;
  console.log(`Result: ${passed}/${results.length} endpoints successfully logged in HMRC sandbox`);
  console.log('Next: Log in to Developer Hub → Nextroof UK → Fraud Prevention tab');
  console.log('='.repeat(72));
}

run();
