// NextRoof — Stripe Setup Script
// Creates products, prices, and webhook endpoint for all regions
// Run: cd backend && node ../scripts/stripe-setup.mjs
const Stripe = require('stripe');

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!STRIPE_SECRET_KEY) {
  console.error('STRIPE_SECRET_KEY is required');
  process.exit(1);
}

const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });

const WEBHOOK_URL = 'https://api.nextroof.co.uk/api/v1/payments/webhooks/stripe';

const REGIONS = {
  GB: { currency: 'gbp', plans: {
    starter:      { monthly: 4900,   annual: 47000  },
    growth:       { monthly: 14900,  annual: 143000 },
    professional: { monthly: 34900,  annual: 335000 },
  }},
  NG: { currency: 'ngn', plans: {
    starter:      { monthly: 4900000,  annual: 47000000 },
    growth:       { monthly: 14900000, annual: 143000000 },
    professional: { monthly: 34900000, annual: 335000000 },
  }},
  GH: { currency: 'ghs', plans: {
    starter:      { monthly: 60000,   annual: 576000  },
    growth:       { monthly: 180000,  annual: 1728000 },
    professional: { monthly: 420000,  annual: 4032000 },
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

const PLAN_NAMES = {
  starter:      { monthly: 'NextRoof Starter',      annual: 'NextRoof Starter (Annual)' },
  growth:       { monthly: 'NextRoof Growth',        annual: 'NextRoof Growth (Annual)' },
  professional: { monthly: 'NextRoof Professional',  annual: 'NextRoof Professional (Annual)' },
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
      priceMap[region][tier] = {};

      // Create product
      const product = await stripe.products.create({
        name: `NextRoof ${tier.charAt(0).toUpperCase() + tier.slice(1)} — ${region}`,
        description: PLAN_DESCRIPTIONS[tier],
        metadata: { region, tier, platform: 'nextroof' },
      });
      console.log(`  Product: ${product.id} — ${product.name}`);

      // Create monthly price
      const monthlyPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: prices.monthly,
        currency: config.currency,
        recurring: { interval: 'month' },
        metadata: { region, tier, billing: 'monthly' },
      });
      priceMap[region][`${tier}_monthly`] = monthlyPrice.id;
      console.log(`  Monthly: ${monthlyPrice.id} — ${(prices.monthly / 100).toFixed(2)} ${config.currency.toUpperCase()}/mo`);

      // Create annual price
      const annualPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: prices.annual,
        currency: config.currency,
        recurring: { interval: 'year' },
        metadata: { region, tier, billing: 'annual' },
      });
      priceMap[region][`${tier}_annual`] = annualPrice.id;
      console.log(`  Annual:  ${annualPrice.id} — ${(prices.annual / 100).toFixed(2)} ${config.currency.toUpperCase()}/yr`);
    }
  }

  // Create webhook endpoint
  console.log('\n── Webhook ──');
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

  // Output the price map for copy-paste into code
  console.log('\n\n══════════════════════════════════════════════════════════');
  console.log('STRIPE_PRICE_MAP — Copy this into subscription.service.ts');
  console.log('══════════════════════════════════════════════════════════\n');
  console.log('const STRIPE_PRICE_MAP: Record<string, Record<string, string>> = {');
  for (const [region, prices] of Object.entries(priceMap)) {
    console.log(`  ${region}: {`);
    for (const [key, id] of Object.entries(prices)) {
      console.log(`    '${key}': '${id}',`);
    }
    console.log('  },');
  }
  console.log('};');

  console.log('\n\n══════════════════════════════════════════════════════════');
  console.log('Update .env.deploy:');
  console.log(`STRIPE_WEBHOOK_SECRET=${webhookEndpoint.secret}`);
  console.log('══════════════════════════════════════════════════════════');
}

main().catch(err => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
