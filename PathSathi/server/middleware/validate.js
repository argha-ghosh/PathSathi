'use strict';

const { createError } = require('../lib/errorHandler');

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
