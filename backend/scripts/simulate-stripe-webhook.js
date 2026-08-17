const crypto = require('crypto');
const https = require('https');

const WEBHOOK_SECRET = process.env.WH_SECRET;
const WEBHOOK_URL = 'https://api.nextroof.co.uk/api/v1/payments/webhooks/stripe';
const REFERENCE = 'NR-T-1786741524789-2ead06a8';

const now = Math.floor(Date.now() / 1000);
const id = `evt_test_sim_${Date.now()}`;

const payload = JSON.stringify({
  id,
  object: 'event',
  api_version: '2023-10-16',
  created: now,
  data: {
    object: {
      id: `cs_test_sim_${Date.now()}`,
      object: 'checkout.session',
      amount_total: 5000,
      currency: 'gbp',
      payment_status: 'paid',
      status: 'complete',
      metadata: { reference: REFERENCE },
      payment_intent: `pi_test_sim_${Date.now()}`,
      livemode: true,
    },
  },
  livemode: true,
  pending_webhooks: 0,
  request: { id: null, idempotency_key: null },
  type: 'checkout.session.completed',
});

const signedPayload = `${now}.${payload}`;
const signature = crypto.createHmac('sha256', WEBHOOK_SECRET).update(signedPayload).digest('hex');
const stripeSignature = `t=${now},v1=${signature}`;

const data = Buffer.from(payload);
const req = https.request({
  hostname: 'api.nextroof.co.uk',
  path: '/api/v1/payments/webhooks/stripe',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': data.length,
    'Stripe-Signature': stripeSignature,
    'User-Agent': 'Stripe/1.0 (SimulatedTest)',
  },
}, (res) => {
  let body = '';
  res.on('data', (c) => body += c);
  res.on('end', () => {
    console.log('STATUS:', res.statusCode);
    console.log('BODY:', body);
  });
});
req.on('error', (e) => console.error('REQ ERR:', e.message));
req.write(data);
req.end();
