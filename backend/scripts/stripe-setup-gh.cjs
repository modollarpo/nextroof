// NextRoof — Stripe Setup Script (Round 2: skip already-created, skip GHS)
// Run: cd backend && node scripts/stripe-setup.cjs
const Stripe = require('stripe');

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
if (!STRIPE_SECRET_KEY) { console.error('STRIPE_SECRET_KEY is required'); process.exit(1); }
const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });

const WEBHOOK_URL = 'https://api.nextroof.co.uk/api/v1/payments/webhooks/stripe';

// GHS not supported by this Stripe account — use USD at ~15.5 GHS/USD
const REGIONS = {
  GH: { currency: 'usd', plans: {
    starter:      { monthly: 3900,   annual: 37200  },
    growth:       { monthly: 11600,  annual: 111500 },
    professional: { monthly: 27100,  annual: 260100 },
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
      const product = await stripe.products.create({
        name: `NextRoof ${tier.charAt(0).toUpperCase() + tier.slice(1)} — ${region}`,
        description: PLAN_DESCRIPTIONS[tier],
        metadata: { region, tier, platform: 'nextroof' },
      });
      console.log(`  Product: ${product.id} — ${product.name}`);

      const monthlyPrice = await stripe.prices.create({
        product: product.id, unit_amount: prices.monthly, currency: config.currency,
        recurring: { interval: 'month' },
        metadata: { region, tier, billing: 'monthly' },
      });
      priceMap[region][`${tier}_monthly`] = monthlyPrice.id;
      console.log(`  Monthly: ${monthlyPrice.id} — ${(prices.monthly / 100).toFixed(2)} ${config.currency.toUpperCase()}/mo`);

      const annualPrice = await stripe.prices.create({
        product: product.id, unit_amount: prices.annual, currency: config.currency,
        recurring: { interval: 'year' },
        metadata: { region, tier, billing: 'annual' },
      });
      priceMap[region][`${tier}_annual`] = annualPrice.id;
      console.log(`  Annual:  ${annualPrice.id} — ${(prices.annual / 100).toFixed(2)} ${config.currency.toUpperCase()}/yr`);
    }
  }

  // Output price map
  console.log('\n══════════════════════════════════════════════════════════');
  console.log('STRIPE_PRICE_MAP — Add these to subscription.service.ts');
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
