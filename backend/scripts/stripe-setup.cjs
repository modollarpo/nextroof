// NextRoof — Stripe Setup Script (all regions, handles GHS→USD fallback)
// Run: cd backend && node scripts/stripe-setup.cjs
const Stripe = require('stripe');

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!STRIPE_SECRET_KEY) { console.error('STRIPE_SECRET_KEY is required'); process.exit(1); }
const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });

const WEBHOOK_URL = 'https://api.nextroof.co.uk/api/v1/payments/webhooks/stripe';

// Only regions that failed or weren't created yet.
// GHS not supported → USD fallback at ~15.5 GHS/USD
const REGIONS = {
  GH: { currency: 'usd', plans: {
    starter:      { monthly: 3900,   annual: 37200  },
    growth:       { monthly: 11600,  annual: 111500 },
    professional: { monthly: 27100,  annual: 260100 },
  }},
  KE: { currency: 'kes', plans: {
    starter:      { monthly: 500000,  annual: 4800000  },
    growth:       { monthly: 1500000, annual: 14400000 },
    professional: { monthly: 3500000, annual: 33600000 },
  }},
  ZA: { currency: 'zar', plans: {
    starter:      { monthly: 79900,   annual: 767000  },
    growth:       { monthly: 249900,  annual: 2399000 },
    professional: { monthly: 599900,  annual: 5759000 },
  }},
  AE: { currency: 'aed', plans: {
    starter:      { monthly: 19900,  annual: 191000  },
    growth:       { monthly: 59900,  annual: 575000  },
    professional: { monthly: 149900, annual: 1439000 },
  }},
};

const PLAN_DESCRIPTIONS = {
  starter:      '10 listings, basic CRM, rent collection, email support',
  growth:       '50 listings, full CRM, tenant portal, Kiki AI, priority support',
  professional: '250 listings, AI screening, blockchain docs, white-label, API access, dedicated CSM',
};

async function main() {
  const priceMap = {};

  for (const [region, config] of Object.entries(REGIONS)) {
    priceMap[region] = {};
    console.log(`\n── ${region} (${config.currency.toUpperCase()}) ──`);

    for (const [tier, prices] of Object.entries(config.plans)) {
      try {
        const product = await stripe.products.create({
          name: `NextRoof ${tier.charAt(0).toUpperCase() + tier.slice(1)} — ${region}`,
          description: PLAN_DESCRIPTIONS[tier],
          metadata: { region, tier, platform: 'nextroof' },
        });

        const monthlyPrice = await stripe.prices.create({
          product: product.id, unit_amount: prices.monthly, currency: config.currency,
          recurring: { interval: 'month' },
          metadata: { region, tier, billing: 'monthly' },
        });
        priceMap[region][`${tier}_monthly`] = monthlyPrice.id;

        const annualPrice = await stripe.prices.create({
          product: product.id, unit_amount: prices.annual, currency: config.currency,
          recurring: { interval: 'year' },
          metadata: { region, tier, billing: 'annual' },
        });
        priceMap[region][`${tier}_annual`] = annualPrice.id;

        console.log(`  ${tier}: monthly=${monthlyPrice.id}, annual=${annualPrice.id}`);
      } catch (err) {
        console.error(`  ${tier}: FAILED — ${err.message}`);
      }
    }
  }

  // Create webhook endpoint
  console.log('\n── Webhook ──');
  try {
    const webhookEndpoint = await stripe.webhookEndpoints.create({
      url: WEBHOOK_URL,
      enabled_events: [
        'customer.subscription.created',
        'customer.subscription.updated',
        'customer.subscription.deleted',
        'invoice.paid',
        'invoice.payment_failed',
        'invoice.created',
        'invoice.finalized',
        'payment_intent.succeeded',
        'payment_intent.payment_failed',
        'customer.created',
        'customer.updated',
        'payment_method.attached',
        'payment_method.detached',
      ],
      description: 'NextRoof production webhook',
    });
    console.log(`  Endpoint: ${webhookEndpoint.id}`);
    console.log(`  Secret:   ${webhookEndpoint.secret}`);
    console.log(`  URL:      ${WEBHOOK_URL}`);
    console.log(`\n  UPDATE .env.deploy: STRIPE_WEBHOOK_SECRET=${webhookEndpoint.secret}`);
  } catch (err) {
    console.error(`  Webhook FAILED: ${err.message}`);
  }

  // Output price map
  console.log('\n══════════════════════════════════════════════════════════');
  console.log('ADD THESE TO subscription.service.ts STRIPE_PRICE_MAP:');
  console.log('══════════════════════════════════════════════════════════\n');
  for (const [region, prices] of Object.entries(priceMap)) {
    console.log(`${region}: {`);
    for (const [key, id] of Object.entries(prices)) {
      console.log(`  '${key}': '${id}',`);
    }
    console.log('},');
  }
}

main().catch(err => { console.error('Fatal:', err.message); process.exit(1); });
