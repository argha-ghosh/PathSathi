// scripts/set-password.js
// Give one account a new password.
//
// Why: the demo admin and moderator passwords are written in seed.js, and the
// code is public. Before the server goes online they must be changed.
//
// Usage (from server/):
//   npm run set-password -- admin@pathsathi.com
//
// The new password is typed twice and is never shown or printed.

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const readline = require('readline');
const bcrypt   = require('bcryptjs');
const pool     = require('../lib/db');

const MIN_LENGTH = 12;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: process.stdin.isTTY,
});
const lines = rl[Symbol.asyncIterator]();

// Print the question, then hide everything that is typed after it.
async function askHidden(question) {
  process.stdout.write(question);
  rl._writeToOutput = () => {};
  const { value } = await lines.next();
  process.stdout.write('\n');
  return value ?? '';
}

async function run() {
  const email = (process.argv[2] ?? '').trim();
  if (!email) throw new Error('Write the email too: npm run set-password -- admin@pathsathi.com');

  const { rows } = await pool.query('SELECT id, name, role FROM users WHERE email = $1', [email]);
  if (rows.length === 0) throw new Error(`No account uses ${email}.`);
  const user = rows[0];
  console.log(`Changing the password of ${user.name} (${user.role}).`);

  const password = await askHidden(`New password (at least ${MIN_LENGTH} characters): `);
  if (password.length < MIN_LENGTH) throw new Error(`Use at least ${MIN_LENGTH} characters. Nothing was changed.`);
  const again = await askHidden('Type it again: ');
  if (password !== again) throw new Error('The two passwords are different. Nothing was changed.');

  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(password, 10), user.id]);
  console.log('Password changed.');
}

run()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await pool.end();
  });
