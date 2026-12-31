'use strict';

function createError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'An unexpected error occurred.';

  // Don't expose stack traces in production
  if (process.env.NODE_ENV !== 'production') {
    console.error(`[${status}] ${code}: ${message}`);
    if (status === 500) console.error(err.stack);
  }

  res.status(status).json({ error: code, message });
}

module.exports = { createError, errorHandler };
