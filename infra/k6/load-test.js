// ============================================================
// NextRoof — k6 Load Test
// infra/k6/load-test.js
// ============================================================
import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';
import { randomItem } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

// Custom metrics
const authErrors   = new Counter('auth_errors');
const searchErrors = new Counter('search_errors');
const paymentErrors = new Counter('payment_errors');
const p95Response  = new Trend('p95_response_time');
const errorRate    = new Rate('error_rate');

const BASE_URL = __ENV.BASE_URL || 'https://staging-api.nextroof.co.uk';
const API = `${BASE_URL}/api/v1`;

// Load test thresholds — must pass for deploy to succeed
export const options = {
  stages: [
    { duration: '2m', target: 20 },   // ramp up
    { duration: '5m', target: 100 },  // steady state
    { duration: '2m', target: 200 },  // stress
    { duration: '1m', target: 0 },    // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],  // 95th < 500ms
    http_req_failed:   ['rate<0.01'],                 // < 1% errors
    error_rate:        ['rate<0.01'],
    p95_response_time: ['p(95)<500'],
  },
};

// Test scenarios
const postcodes = ['SW1A 1AA', 'E1 6AN', 'M1 1AE', 'B1 1BB', 'G1 1AB', 'LS1 1BA'];
const regions = ['GB', 'NG', 'US', 'AU'];

let tokens = [];
let propertyIds = [];

export function setup() {
  // Register test users
  const users = [];
  for (let i = 0; i < 10; i++) {
    const reg = http.post(`${API}/auth/register`, JSON.stringify({
      email: `loadtest+${Date.now()}-${i}@nextroof.co.uk`,
      password: 'LoadTest123!',
      role: 'tenant',
      regionCode: 'GB',
    }), { headers: { 'Content-Type': 'application/json' } });

    if (reg.status === 201) {
      const body = JSON.parse(reg.body);
      users.push(body.accessToken);
    }
  }

  // Get some property IDs
  const search = http.get(`${API}/properties/search?listingType=lettings&limit=20`);
  let pids = [];
  if (search.status === 200) {
    pids = JSON.parse(search.body).results?.map(p => p.id) || [];
  }

  return { tokens: users, propertyIds: pids };
}

export default function(data) {
  const token = randomItem(data.tokens || []);
  const headers = token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };

  group('Health Checks', () => {
    const res = http.get(`${API}/health/ready`);
    check(res, { 'health ready 200': r => r.status === 200 });
  });

  group('Property Search', () => {
    const postcode = randomItem(postcodes);
    const start = Date.now();
    const res = http.get(`${API}/properties/search?postcode=${encodeURIComponent(postcode)}&listingType=lettings&minBeds=2&maxPrice=2500`, { headers });
    p95Response.add(Date.now() - start);

    const ok = check(res, {
      'search status 200': r => r.status === 200,
      'search has results': r => {
        try { return JSON.parse(r.body).results !== undefined; } catch { return false; }
      },
      'search < 500ms': r => r.timings.duration < 500,
    });
    if (!ok) { searchErrors.add(1); errorRate.add(1); } else { errorRate.add(0); }
  });

  group('Property Detail', () => {
    if (!data.propertyIds?.length) return;
    const pid = randomItem(data.propertyIds);
    const res = http.get(`${API}/properties/${pid}`, { headers });
    check(res, {
      'property 200': r => r.status === 200,
      'property < 300ms': r => r.timings.duration < 300,
    });
  });

  group('Authentication', () => {
    const res = http.post(`${API}/auth/login`, JSON.stringify({
      email: 'loadtest@nextroof.co.uk',
      password: 'LoadTest123!',
    }), { headers });

    const ok = check(res, {
      'login 200 or 401': r => r.status === 200 || r.status === 401,
      'login < 1000ms': r => r.timings.duration < 1000,
    });
    if (!ok) authErrors.add(1);
  });

  group('Kiki AI Endpoints', () => {
    if (!token || !data.propertyIds?.length) return;
    const pid = randomItem(data.propertyIds);
    const res = http.get(`${API}/kiki/valuation/${pid}`, { headers });
    check(res, {
      'valuation 200 or 404': r => r.status === 200 || r.status === 404,
      'valuation < 2000ms': r => r.timings.duration < 2000,
    });
  });

  group('Wallet Balance', () => {
    if (!token) return;
    const res = http.get(`${API}/wallets/my`, { headers });
    check(res, {
      'wallet 200 or 404': r => r.status === 200 || r.status === 404,
      'wallet < 300ms': r => r.timings.duration < 300,
    });
  });

  sleep(Math.random() * 2 + 0.5); // 0.5–2.5s think time
}

export function teardown(data) {
  console.log(`Load test complete. Tokens used: ${data.tokens?.length}`);
}
