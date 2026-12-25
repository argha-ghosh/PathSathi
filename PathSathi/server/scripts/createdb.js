// scripts/createdb.js
// One-time script to create the pathsathi database if it does not exist.
// Run BEFORE migrate: node scripts/createdb.js
// Uses the DATABASE_URL from .env but connects to 'postgres' (the default DB).

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { Client } = require('pg');

async function run() {
  const url = new URL(process.env.DATABASE_URL);
  const dbName = url.pathname.replace('/', ''); // e.g. "pathsathi"

  // Connect to the default postgres database to run CREATE DATABASE
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.toString(),
    ssl: process.env.DATABASE_URL.includes('sslmode=require')
      ? { rejectUnauthorized: false } : false,
  });

  await client.connect();

  const { rows } = await client.query(
    `SELECT 1 FROM pg_database WHERE datname = $1`,
    [dbName],
  );

  if (rows.length > 0) {
    console.log(`Database "${dbName}" already exists.`);
  } else {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Database "${dbName}" created.`);
  }

  await client.end();
}

run().catch((err) => {
  console.error('createdb error:', err.message);
  process.exit(1);
});
