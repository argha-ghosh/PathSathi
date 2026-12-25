// lib/db.js
// Single shared pg Pool.  Every module that needs the database imports this.

'use strict';

const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Neon (and most cloud Postgres) requires SSL; local Postgres usually does not.
  // If DATABASE_URL contains "sslmode=require" pg will honour it automatically.
  // This extra option also covers URLs that don't carry the query param.
  ssl: process.env.DATABASE_URL.includes('sslmode=require')
    ? { rejectUnauthorized: false }
    : false,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

module.exports = pool;
