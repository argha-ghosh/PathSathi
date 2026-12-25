// middleware/validate.js
// Thin validation helper.
// Usage:
//   validate(req.body, ['email', 'password'])
//   — throws if any required field is missing or empty.
//
// Or use as Express middleware factory:
//   router.post('/login', validate.body(['email','password']), handler)

'use strict';

const { createError } = require('../lib/errorHandler');

/**
 * Returns Express middleware that checks req.body for required fields.
 * Responds with 400 BAD_REQUEST if any field is missing or blank.
 */
function body(fields) {
  return (req, res, next) => {
    const missing = fields.filter(
      (f) => req.body[f] === undefined || req.body[f] === null || String(req.body[f]).trim() === '',
    );
    if (missing.length > 0) {
      return next(
        createError(
          400,
          'VALIDATION_ERROR',
          `Missing required fields: ${missing.join(', ')}.`,
        ),
      );
    }
    return next();
  };
}

module.exports = { body };
