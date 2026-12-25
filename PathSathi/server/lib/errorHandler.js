// lib/errorHandler.js
// Central Express error-handling middleware.
// All errors thrown with { status, code, message } are formatted consistently.
// Shape: { "error": "CODE", "message": "human-readable text" }

'use strict';

/**
 * Create a structured API error.
 * @param {number} status  HTTP status code
 * @param {string} code    Machine-readable code (e.g. "NOT_FOUND")
 * @param {string} message Human-readable message
 */
function createError(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

/**
 * Express error handler — must be registered LAST (after all routes).
 */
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
