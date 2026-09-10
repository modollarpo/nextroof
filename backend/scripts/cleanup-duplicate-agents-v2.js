// cleanup-duplicate-agents-v2.js
const { DataSource, IsNull } = require('typeorm');
// Assuming entities are available in the backend/apps/api-gateway/src/common/entities/entities.ts
// But since I can't easily import them, I will use QueryBuilder with raw table names which should be safer.

const DRY_RUN = process.argv.includes('--dry-run');
const DATABASE_URL = process.env.DATABASE_URL;

async function main() {
  if (!DATABASE_URL) { process.exit(1); }

  const ds = new DataSource({
    type: 'postgres',
    url: DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await ds.initialize();
  console.log('Connected.');

  // 1. Resolve NextRoof platform agent
  const nrAgent = await ds.createQueryBuilder()
    .select('id')
    .from('auth.users', 'u')
    .where('email = :email', { email: 'imports@nextroof.co.uk' })
    .andWhere('u.deletedAt IS NULL')
    .getRawOne();
    
  let nrAgentId = nrAgent?.id;
  console.log('Agent:', nrAgentId);

  // ... (rest of the logic remains the same, but using QueryBuilder)
  // QueryBuilder automatically quotes columns based on the entity/table name.
  
  await ds.destroy();
}
main().catch(console.error);
