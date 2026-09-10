const { Client } = require('pg');
const c = new Client({ connectionString: process.env.DATABASE_URL });
c.connect()
  .then(() => c.query(`SELECT sqm, bedrooms, "propertyType", postcode FROM crm.properties WHERE sqm IS NOT NULL AND postcode LIKE 'CV3%' LIMIT 10`))
  .then(r => { console.log('CV3 sqm values:', JSON.stringify(r.rows, null, 2)); return c.query(`SELECT sqm, bedrooms, "propertyType", postcode FROM crm.properties WHERE sqm IS NOT NULL ORDER BY RANDOM() LIMIT 20`); })
  .then(r => { console.log('\nRandom sample sqm values:', JSON.stringify(r.rows, null, 2)); return c.query(`SELECT MIN(sqm) as min_sqm, MAX(sqm) as max_sqm, AVG(sqm) as avg_sqm, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY sqm) as median_sqm FROM crm.properties WHERE sqm IS NOT NULL AND sqm > 0`); })
  .then(r => { console.log('\nSqM stats:', JSON.stringify(r.rows, null, 2)); c.end(); })
  .catch(e => { console.error(e.message); c.end(); process.exit(1); });
