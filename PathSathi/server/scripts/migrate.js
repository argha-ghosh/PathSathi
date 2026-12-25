// scripts/migrate.js
// Migration runner.
// - Reads all .sql files in server/migrations/ sorted by filename.
// - Creates a schema_migrations table on first run.
// - Runs only files that have NOT been recorded yet (idempotent).
// - Wraps each migration in a transaction; rolls back and exits on error.

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const path = require('path');
const fs   = require('fs');
const pool = require('../lib/db');

const MIGRATIONS_DIR = path.join(__dirname, '../migrations');

async function run() {
  const client = await pool.connect();
  try {
    // Ensure the tracking table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename   TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Collect all .sql files, sorted alphabetically (001 < 002 < … < 400)
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      console.log('No migration files found.');
      return;
    }

    // Fetch already-applied filenames
    const { rows } = await client.query('SELECT filename FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.filename));

    let ranCount = 0;

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`  skip  ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file],
        );
        await client.query('COMMIT');
        console.log(`  apply ${file}`);
        ranCount++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`\nMigration FAILED: ${file}`);
        console.error(err.message);
        process.exit(1);
      }
    }

    if (ranCount === 0) {
      console.log('Database is already up to date.');
    } else {
      console.log(`\nApplied ${ranCount} migration(s).`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration runner error:', err.message);
  process.exit(1);
});
