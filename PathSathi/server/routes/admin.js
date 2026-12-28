// routes/admin.js
// Admin endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
//
// OWNER: Safin (migrations 400-499)
//
// Full paths this file owns:
//   GET    /api/admin/stats
//   GET    /api/admin/users
//   GET    /api/admin/users/:id                  (validateId guards :id)
//   PATCH  /api/admin/users/:id/status           (validateId guards :id)
//   GET    /api/admin/moderators
//   POST   /api/admin/moderators
//   DELETE /api/admin/moderators/:id             (validateId guards :id)
//   POST   /api/admin/categories
//   PATCH  /api/admin/categories/:id             (validateId guards :id)
//   DELETE /api/admin/categories/:id             (validateId guards :id)
//   GET    /api/admin/escalations
//   GET    /api/admin/escalations/:id            (validateId guards :id)
//   PATCH  /api/admin/escalations/:id            (validateId guards :id)
//   GET    /api/admin/announcements
//   POST   /api/admin/announcements
//   DELETE /api/admin/announcements/:id          (validateId guards :id)
//   GET    /api/announcements                    (logged-in students and tutors)
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - validateId before every :id param handler.

'use strict';

const { Router }   = require('express');
const bcrypt       = require('bcryptjs');
const requireAuth  = require('../middleware/requireAuth');
const requireRole  = require('../middleware/requireRole');
const { body }     = require('../middleware/validate');
const validateId   = require('../middleware/validateId');
const pool         = require('../lib/db');
const { createError } = require('../lib/errorHandler');

const router = Router();
// ── GET /api/admin/announcements 
router.get(
  '/admin/announcements',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, title, body, audience,
                expires_at AS "expiresAt", created_at AS "createdAt",
                CASE WHEN expires_at IS NULL OR expires_at > NOW()
                     THEN 'active' ELSE 'expired' END AS "displayStatus"
         FROM announcements
         ORDER BY created_at DESC`,
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/admin/announcements
router.post(
  '/admin/announcements',
  requireAuth,
  requireRole('admin'),
  body(['title', 'message', 'audience']),
  async (req, res, next) => {
    try {
      const title    = req.body.title.trim();
      const message  = req.body.message.trim();
      const audience = req.body.audience;
      const expiresAt = req.body.expiresAt ?? null;

      if (title.length > 80) {
        return next(createError(400, 'VALIDATION_ERROR', 'Title must be 80 characters or fewer.'));
      }
      if (message.length > 500) {
        return next(createError(400, 'VALIDATION_ERROR', 'Message must be 500 characters or fewer.'));
      }
      if (!['all', 'student', 'tutor'].includes(audience)) {
        return next(createError(400, 'VALIDATION_ERROR', 'audience must be all, student, or tutor.'));
      }
      if (expiresAt) {
        const exp = new Date(expiresAt);
        if (isNaN(exp.getTime()) || exp <= new Date()) {
          return next(createError(400, 'VALIDATION_ERROR', 'expiresAt must be a future date.'));
        }
      }

      const { rows } = await pool.query(
        `INSERT INTO announcements (admin_id, title, body, audience, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, title, body, audience,
                   expires_at AS "expiresAt", created_at AS "createdAt"`,
        [req.user.id, title, message, audience, expiresAt],
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/admin/announcements/:id 
router.delete(
  '/admin/announcements/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rowCount } = await pool.query(
        'DELETE FROM announcements WHERE id = $1',
        [req.params.id],
      );
      if (!rowCount) return next(createError(404, 'NOT_FOUND', 'Announcement not found.'));
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/announcements — logged-in students and tutors 
router.get(
  '/announcements',
  requireAuth,
  async (req, res, next) => {
    try {
      const role = req.user.role;
      if (role !== 'student' && role !== 'tutor') return res.json([]);

      const { rows } = await pool.query(
        `SELECT id, title, body, audience, expires_at AS "expiresAt", created_at AS "createdAt"
         FROM announcements
         WHERE (audience = 'all' OR audience = $1)
           AND (expires_at IS NULL OR expires_at > NOW())
         ORDER BY created_at DESC`,
        [role],
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);


module.exports = router;
// ── GET /api/admin/escalations
router.get(
  '/admin/escalations',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const status = req.query.status === 'resolved' ? 'resolved' : 'open';

      const { rows } = await pool.query(
        `SELECT
           e.id, e.source, e.reason, e.status,
           e.resolution, e.note, e.created_at AS "createdAt",
           u.id AS "userId", u.name AS "userName", u.email AS "userEmail", u.status AS "userStatus",
           r.id AS "reportId", r.reason AS "reportReason",
           rb.name AS "resolvedByName"
         FROM escalations e
         JOIN users u ON u.id = e.user_id
         LEFT JOIN reports r ON r.id = e.report_id
         LEFT JOIN users rb ON rb.id = e.resolved_by
         WHERE e.status = $1
         ORDER BY e.created_at DESC`,
        [status],
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/admin/escalations/:id 
router.get(
  '/admin/escalations/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const escRes = await pool.query(
        `SELECT
           e.id, e.source, e.reason, e.status,
           e.resolution, e.note, e.created_at AS "createdAt",
           u.id AS "userId", u.name AS "userName", u.email AS "userEmail", u.status AS "userStatus",
           r.id AS "reportId", r.reason AS "reportReason", r.details AS "reportDetails",
           rb.name AS "resolvedByName"
         FROM escalations e
         JOIN users u ON u.id = e.user_id
         LEFT JOIN reports r ON r.id = e.report_id
         LEFT JOIN users rb ON rb.id = e.resolved_by
         WHERE e.id = $1`,
        [req.params.id],
      );
      if (!escRes.rows.length) return next(createError(404, 'NOT_FOUND', 'Escalation not found.'));

      const esc = escRes.rows[0];

      // Attach warnings for the user
      const warnRes = await pool.query(
        `SELECT w.id, w.reason, w.severity, w.status, w.created_at AS "createdAt",
                m.name AS "moderatorName"
         FROM warnings w
         JOIN users m ON m.id = w.moderator_id
         WHERE w.user_id = $1
         ORDER BY w.created_at DESC`,
        [esc.userId],
      );
      esc.warnings = warnRes.rows;

      return res.json(esc);
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/admin/escalations/:id 
router.patch(
  '/admin/escalations/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  body(['resolution', 'note']),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      const { resolution, note } = req.body;

      if (!['dismiss', 'suspend', 'ban'].includes(resolution)) {
        return next(createError(400, 'VALIDATION_ERROR', 'resolution must be dismiss, suspend, or ban.'));
      }

      await client.query('BEGIN');

      const escRes = await client.query(
        'SELECT id, status, user_id FROM escalations WHERE id = $1 FOR UPDATE',
        [req.params.id],
      );
      if (!escRes.rows.length) {
        await client.query('ROLLBACK');
        return next(createError(404, 'NOT_FOUND', 'Escalation not found.'));
      }
      if (escRes.rows[0].status === 'resolved') {
        await client.query('ROLLBACK');
        return next(createError(409, 'CONFLICT', 'Escalation is already resolved.'));
      }

      const targetUserId = escRes.rows[0].user_id;

      // Never suspend or ban an admin
      const userRes = await client.query('SELECT role FROM users WHERE id = $1', [targetUserId]);
      if (userRes.rows[0]?.role === 'admin') {
        await client.query('ROLLBACK');
        return next(createError(409, 'CONFLICT', 'Cannot suspend or ban an admin.'));
      }

      // Update escalation
      const { rows } = await client.query(
        `UPDATE escalations
         SET status = 'resolved', resolution = $1, note = $2, resolved_by = $3
         WHERE id = $4
         RETURNING id, source, reason, status, resolution, note, created_at AS "createdAt"`,
        [resolution, note, req.user.id, req.params.id],
      );

      // Update user status if needed
      if (resolution === 'suspend' || resolution === 'ban') {
        const newStatus = resolution === 'suspend' ? 'suspended' : 'banned';
        await client.query('UPDATE users SET status = $1 WHERE id = $2', [newStatus, targetUserId]);
      }

      await client.query('COMMIT');
      return res.json(rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);


// ── GET /api/admin/announcements ──────────────────────────────────
router.get(
  '/admin/announcements',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, title, body, audience,
                expires_at AS "expiresAt", created_at AS "createdAt",
                CASE WHEN expires_at IS NULL OR expires_at > NOW()
                     THEN 'active' ELSE 'expired' END AS "displayStatus"
         FROM announcements
         ORDER BY created_at DESC`,
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/admin/announcements ─────────────────────────────────
router.post(
  '/admin/announcements',
  requireAuth,
  requireRole('admin'),
  body(['title', 'message', 'audience']),
  async (req, res, next) => {
    try {
      const title     = req.body.title.trim();
      const message   = req.body.message.trim();
      const audience  = req.body.audience;
      const expiresAt = req.body.expiresAt ?? null;

      if (title.length > 80) {
        return next(createError(400, 'VALIDATION_ERROR', 'Title must be 80 characters or fewer.'));
      }
      if (message.length > 500) {
        return next(createError(400, 'VALIDATION_ERROR', 'Message must be 500 characters or fewer.'));
      }
      if (!['all', 'student', 'tutor'].includes(audience)) {
        return next(createError(400, 'VALIDATION_ERROR', 'audience must be all, student, or tutor.'));
      }
      if (expiresAt) {
        const exp = new Date(expiresAt);
        if (isNaN(exp.getTime()) || exp <= new Date()) {
          return next(createError(400, 'VALIDATION_ERROR', 'expiresAt must be a future date.'));
        }
      }

      const { rows } = await pool.query(
        `INSERT INTO announcements (admin_id, title, body, audience, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, title, body, audience,
                   expires_at AS "expiresAt", created_at AS "createdAt"`,
        [req.user.id, title, message, audience, expiresAt],
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/admin/announcements/:id ───────────────────────────
router.delete(
  '/admin/announcements/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rowCount } = await pool.query(
        'DELETE FROM announcements WHERE id = $1',
        [req.params.id],
      );
      if (!rowCount) return next(createError(404, 'NOT_FOUND', 'Announcement not found.'));
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/announcements — logged-in students and tutors ────────
router.get(
  '/announcements',
  requireAuth,
  async (req, res, next) => {
    try {
      const role = req.user.role;
      if (role !== 'student' && role !== 'tutor') return res.json([]);

      const { rows } = await pool.query(
        `SELECT id, title, body, audience,
                expires_at AS "expiresAt", created_at AS "createdAt"
         FROM announcements
         WHERE (audience = 'all' OR audience = $1)
           AND (expires_at IS NULL OR expires_at > NOW())
         ORDER BY created_at DESC`,
        [role],
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);

module.exports = router;
