// middleware/requireAuth.js
// Verifies the JWT in the Authorization header and attaches req.user.
// Also re-checks the user's current status in the DB so a banned/suspended
// user is blocked even if they still hold a valid token.

'use strict';

const jwt  = require('jsonwebtoken');
const pool = require('../lib/db');
const { createError } = require('../lib/errorHandler');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(createError(401, 'UNAUTHORIZED', 'Authentication token required.'));
  }

  const token = header.slice(7);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(createError(401, 'INVALID_TOKEN', 'Token is invalid or has expired.'));
  }

  // Re-read the user from the DB so we always have the current status
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, role, status FROM users WHERE id = $1',
      [payload.sub],
    );

    if (rows.length === 0) {
      return next(createError(401, 'INVALID_TOKEN', 'User no longer exists.'));
    }

    const user = rows[0];

    if (user.status === 'suspended') {
      return next(createError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.'));
    }
    if (user.status === 'banned') {
      return next(createError(403, 'ACCOUNT_BANNED', 'Your account has been banned.'));
    }

    req.user = user; // { id, name, email, role, status }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = requireAuth;
