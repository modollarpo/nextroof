/**
 * apply-expanded-content.js
 * 
 * Reads expanded post bodies from JSON files and applies them to the database.
 * 
 * Usage:
 *   node scripts/apply-expanded-content.js
 * 
 * Requires:
 *   - Database connection (via DATABASE_URL env var)
 *   - JSON files in scripts/expanded-posts-month-*.json
 * 
 * The script reads each JSON file, extracts the id and body for each post,
 * and runs UPDATE statements against the content.posts table.
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

const JSON_FILES = [
  'expanded-posts-month-01-02.json',
  'expanded-posts-month-03-04.json',
  'expanded-posts-month-05-06.json',
  'expanded-posts-month-07-08.json',
  'expanded-posts-month-09-12.json',
];

const SHOWCASE_FILE = 'blog-showcase-post.json';

async function main() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log('Connected to database.');

  let totalUpdated = 0;

  for (const file of JSON_FILES) {
    const filePath = path.join(__dirname, file);
    if (!fs.existsSync(filePath)) {
      console.warn(`File not found: ${filePath}`);
      continue;
    }

    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    console.log(`Processing ${file}...`);

    for (const [monthKey, posts] of Object.entries(data)) {
      for (const post of posts) {
        if (!post.id || !post.body) {
          console.warn(`  Skipping invalid post: ${JSON.stringify(post).slice(0, 100)}`);
          continue;
        }

        try {
          const result = await client.query(
            'UPDATE content.posts SET body = $1 WHERE id = $2',
            [post.body, post.id]
          );
          if (result.rowCount > 0) {
            totalUpdated++;
            console.log(`  Updated: ${post.id} (${post.body.split(/\s+/).length} words)`);
          } else {
            console.warn(`  Not found: ${post.id}`);
          }
        } catch (err) {
          console.error(`  Error updating ${post.id}: ${err.message}`);
        }
      }
    }
  }

  // Insert showcase post if not already present
  const showcasePath = path.join(__dirname, SHOWCASE_FILE);
  if (fs.existsSync(showcasePath)) {
    const showcase = JSON.parse(fs.readFileSync(showcasePath, 'utf-8'));
    const exists = await client.query(
      'SELECT id FROM content.posts WHERE slug = $1',
      [showcase.slug]
    );
    if (exists.rows.length === 0) {
      await client.query(
        `INSERT INTO content.posts (id, title, slug, excerpt, body, category, tags, "coverImageUrl", status, featured, "seoTitle", "seoDescription", "seoKeywords", "publishedAt")
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())`,
        [
          showcase.title, showcase.slug, showcase.excerpt, showcase.body,
          showcase.category, JSON.stringify(showcase.tags), showcase.coverImageUrl,
          showcase.status, showcase.featured, showcase.seoTitle,
          showcase.seoDescription, JSON.stringify(showcase.seoKeywords),
        ]
      );
      console.log(`Inserted showcase post: ${showcase.slug}`);
    } else {
      console.log(`Showcase post already exists: ${showcase.slug}`);
    }
  }

  await client.end();
  console.log(`\nDone. ${totalUpdated} posts updated.`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
