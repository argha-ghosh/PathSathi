// routes/auth.js
// POST /api/auth/register   — student or tutor only
// POST /api/auth/login      — all roles; 403 if suspended or banned
// GET  /api/auth/me         — returns the current user from the token

'use strict';

const { Router } = require('express');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');

const pool        = require('../lib/db');
const requireAuth = require('../middleware/requireAuth');
const validate    = require('../middleware/validate');
const { createError } = require('../lib/errorHandler');

const router = Router();

// ── Helper: sign a JWT ────────────────────────────────────────────
function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// ── POST /api/auth/register ───────────────────────────────────────
router.post(
  '/register',
  validate.body(['name', 'email', 'password', 'role']),
  async (req, res, next) => {
    try {
      const { name, email, password, phone, role } = req.body;

      // Only students and tutors can self-register
      if (!['student', 'tutor'].includes(role)) {
        return next(createError(400, 'INVALID_ROLE', 'Role must be student or tutor.'));
      }

      if (password.length < 6) {
        return next(createError(400, 'VALIDATION_ERROR', 'Password must be at least 6 characters.'));
      }

      // Check duplicate email (any role)
      const { rows: existing } = await pool.query(
        'SELECT id FROM users WHERE email = $1',
        [email.toLowerCase().trim()],
      );
      if (existing.length > 0) {
        return next(createError(409, 'EMAIL_TAKEN', 'An account with this email already exists.'));
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, phone, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, email, role, status`,
        [
          name.trim(),
          email.toLowerCase().trim(),
          passwordHash,
          phone ? phone.trim() : null,
          role,
        ],
      );

      const user = rows[0];

      // Create a blank tutor profile automatically
      if (role === 'tutor') {
        await pool.query(
          `INSERT INTO tutor_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING`,
          [user.id],
        );
      }

      const token = signToken(user.id);
      return res.status(201).json({ token, user });
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/auth/login ──────────────────────────────────────────
router.post(
  '/login',
  validate.body(['email', 'password']),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const { rows } = await pool.query(
        'SELECT id, name, email, password_hash, role, status FROM users WHERE email = $1',
        [email.toLowerCase().trim()],
      );

      if (rows.length === 0) {
        return next(createError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.'));
      }

      const user = rows[0];

      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        return next(createError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.'));
      }

      if (user.status === 'suspended') {
        return next(createError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.'));
      }
      if (user.status === 'banned') {
        return next(createError(403, 'ACCOUNT_BANNED', 'Your account has been banned.'));
      }

      const token = signToken(user.id);
      return res.json({
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/auth/me ──────────────────────────────────────────────
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, email, phone, role, status, created_at FROM users WHERE id = $1',
      [req.user.id],
    );
    if (rows.length === 0) {
      return next(createError(404, 'NOT_FOUND', 'User not found.'));
    }
    return res.json(rows[0]);
  } catch (err) {
    return next(err);
  }
});

// ── PUT /api/auth/profile ─────────────────────────────────────────
// Update the logged-in user's name and/or phone number.
// Body: { name, phone? }
// Returns the updated user (same shape as GET /me).

router.put(
  '/profile',
  requireAuth,
  validate.body(['name']),
  async (req, res, next) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2) {
      return next(createError(400, 'VALIDATION_ERROR', 'Name must be at least 2 characters.'));
    }

    const phone = typeof req.body.phone === 'string' && req.body.phone.trim()
      ? req.body.phone.trim()
      : null;

    try {
      const { rows } = await pool.query(
        `UPDATE users SET name = $1, phone = $2
         WHERE id = $3
         RETURNING id, name, email, phone, role`,
        [name, phone, req.user.id],
      );
      if (rows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'User not found.'));
      }
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

module.exports = router;
