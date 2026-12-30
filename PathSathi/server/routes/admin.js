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

// ── GET /api/admin/stats ──────────────────────────────────────────
router.get(
  '/admin/stats',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(`
        SELECT
          (SELECT COUNT(*) FROM users WHERE role != 'admin')::int            AS "totalUsers",
          (SELECT COUNT(*) FROM users WHERE role = 'tutor')::int             AS "totalTutors",
          (SELECT COUNT(*) FROM users WHERE role = 'student')::int           AS "totalStudents",
          (SELECT COUNT(*) FROM users WHERE role = 'moderator')::int         AS "totalModerators",
          (SELECT COUNT(*) FROM tuition_posts WHERE status = 'open')::int    AS "activePosts",
          (SELECT COUNT(*) FROM applications WHERE status = 'accepted')::int AS "acceptedApplications"
      `);
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/admin/users ──────────────────────────────────────────
// Query params: search, role, status, page (default 1), limit (default 20)
router.get(
  '/admin/users',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const search = (req.query.search ?? '').trim();
      const role   = req.query.role   ?? 'all';
      const status = req.query.status ?? 'all';
      const page   = Math.max(1, parseInt(req.query.page  ?? '1',  10));
      const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit ?? '20', 10)));
      const offset = (page - 1) * limit;

      const conditions = [];
      const params     = [];

      if (search) {
        params.push(`%${search}%`);
        conditions.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
      }
      if (role !== 'all') {
        params.push(role);
        conditions.push(`u.role = $${params.length}`);
      }
      if (status !== 'all') {
        params.push(status);
        conditions.push(`u.status = $${params.length}`);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total FROM users u ${where}`,
        params,
      );
      const total = countRes.rows[0].total;

      params.push(limit, offset);
      const { rows } = await pool.query(
        `SELECT
           u.id, u.name, u.email, u.phone, u.role, u.status,
           u.created_at AS "joinedAt"
         FROM users u
         ${where}
         ORDER BY u.created_at DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params,
      );

      return res.json({ items: rows, total });
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/admin/users/:id ──────────────────────────────────────
router.get(
  '/admin/users/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, name, email, phone, role, status, created_at AS "joinedAt"
         FROM users WHERE id = $1`,
        [req.params.id],
      );
      if (!rows.length) return next(createError(404, 'NOT_FOUND', 'User not found.'));
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/admin/users/:id/status ────────────────────────────
router.patch(
  '/admin/users/:id/status',
  validateId,
  requireAuth,
  requireRole('admin'),
  body(['status']),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const { id }     = req.params;

      if (!['active', 'suspended', 'banned'].includes(status)) {
        return next(createError(400, 'VALIDATION_ERROR', 'status must be active, suspended, or banned.'));
      }

      // Fetch target user
      const userRes = await pool.query(
        'SELECT id, role FROM users WHERE id = $1',
        [id],
      );
      if (!userRes.rows.length) return next(createError(404, 'NOT_FOUND', 'User not found.'));

      const target = userRes.rows[0];

      // Admins cannot change their own or another admin's status
      if (target.id === req.user.id || target.role === 'admin') {
        return next(createError(409, 'CONFLICT', 'Cannot change the status of an admin account.'));
      }

      const { rows } = await pool.query(
        `UPDATE users SET status = $1 WHERE id = $2
         RETURNING id, name, email, phone, role, status, created_at AS "joinedAt"`,
        [status, id],
      );
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/admin/moderators ─────────────────────────────────────
router.get(
  '/admin/moderators',
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      // Hide banned moderators (soft-deleted)
      const { rows } = await pool.query(
        `SELECT id, name, email, created_at AS "joinedAt"
         FROM users
         WHERE role = 'moderator' AND status != 'banned'
         ORDER BY created_at DESC`,
      );
      return res.json(rows);
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/admin/moderators ────────────────────────────────────
router.post(
  '/admin/moderators',
  requireAuth,
  requireRole('admin'),
  body(['name', 'email', 'password']),
  async (req, res, next) => {
    try {
      const name     = req.body.name.trim();
      const email    = req.body.email.trim().toLowerCase();
      const password = req.body.password;

      if (password.length < 8) {
        return next(createError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.'));
      }

      // Duplicate email check
      const dup = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (dup.rows.length) {
        return next(createError(409, 'CONFLICT', 'A user with this email already exists.'));
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const { rows } = await pool.query(
        `INSERT INTO users (name, email, password_hash, role, status)
         VALUES ($1, $2, $3, 'moderator', 'active')
         RETURNING id, name, email, created_at AS "joinedAt"`,
        [name, email, passwordHash],
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/admin/moderators/:id ─────────────────────────────
// Real delete fails because moderators are linked to warnings and history.
// Instead: set status = 'banned' so the account is hidden from the list
// but all linked rows are preserved.
router.delete(
  '/admin/moderators/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, role FROM users WHERE id = $1`,
        [req.params.id],
      );
      if (!rows.length) return next(createError(404, 'NOT_FOUND', 'Moderator not found.'));
      if (rows[0].role !== 'moderator') {
        return next(createError(409, 'CONFLICT', 'User is not a moderator.'));
      }

      await pool.query(
        `UPDATE users SET status = 'banned' WHERE id = $1`,
        [req.params.id],
      );
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/admin/categories ────────────────────────────────────
router.post(
  '/admin/categories',
  requireAuth,
  requireRole('admin'),
  body(['name', 'type']),
  async (req, res, next) => {
    try {
      const name = req.body.name.trim();
      const type = req.body.type;

      if (!['subject', 'class_level'].includes(type)) {
        return next(createError(400, 'VALIDATION_ERROR', 'type must be subject or class_level.'));
      }
      if (!name) return next(createError(400, 'VALIDATION_ERROR', 'name cannot be empty.'));

      // Duplicate name check (case-insensitive, same type)
      const dup = await pool.query(
        'SELECT id FROM categories WHERE type = $1 AND LOWER(name) = LOWER($2)',
        [type, name],
      );
      if (dup.rows.length) {
        return next(createError(409, 'CONFLICT', `"${name}" already exists in this category type.`));
      }

      const { rows } = await pool.query(
        `INSERT INTO categories (type, name) VALUES ($1, $2)
         RETURNING id, type, name`,
        [type, name],
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/admin/categories/:id ──────────────────────────────
router.patch(
  '/admin/categories/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  body(['name']),
  async (req, res, next) => {
    try {
      const name = req.body.name.trim();
      const { id } = req.params;

      if (!name) return next(createError(400, 'VALIDATION_ERROR', 'name cannot be empty.'));

      const catRes = await pool.query('SELECT id, type, name FROM categories WHERE id = $1', [id]);
      if (!catRes.rows.length) return next(createError(404, 'NOT_FOUND', 'Category not found.'));

      const cat = catRes.rows[0];

      // Duplicate name check (case-insensitive, same type, excluding self)
      const dup = await pool.query(
        'SELECT id FROM categories WHERE type = $1 AND LOWER(name) = LOWER($2) AND id != $3',
        [cat.type, name, id],
      );
      if (dup.rows.length) {
        return next(createError(409, 'CONFLICT', `"${name}" already exists in this category type.`));
      }

      // In-use check: tuition_posts, tutor_profiles, tutor_preferences all store
      // category names as plain text / arrays — check all three
      const inUse = await pool.query(
        `SELECT 1 FROM tuition_posts
         WHERE $1 = ANY(subjects) OR class_level = $1
         LIMIT 1`,
        [cat.name],
      );
      const inProfile = await pool.query(
        `SELECT 1 FROM tutor_profiles
         WHERE $1 = ANY(subjects) OR $1 = ANY(class_levels)
         LIMIT 1`,
        [cat.name],
      );
      const inPrefs = await pool.query(
        `SELECT 1 FROM tutor_preferences
         WHERE $1 = ANY(subjects) OR $1 = ANY(class_levels)
         LIMIT 1`,
        [cat.name],
      );

      if (inUse.rows.length || inProfile.rows.length || inPrefs.rows.length) {
        return next(createError(409, 'CONFLICT', 'This category is in use.'));
      }

      const { rows } = await pool.query(
        `UPDATE categories SET name = $1 WHERE id = $2
         RETURNING id, type, name`,
        [name, id],
      );
      return res.json(rows[0]);
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/admin/categories/:id ─────────────────────────────
router.delete(
  '/admin/categories/:id',
  validateId,
  requireAuth,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      const catRes = await pool.query('SELECT id, name FROM categories WHERE id = $1', [id]);
      if (!catRes.rows.length) return next(createError(404, 'NOT_FOUND', 'Category not found.'));

      const cat = catRes.rows[0];

      // In-use check
      const inUse = await pool.query(
        `SELECT 1 FROM tuition_posts WHERE $1 = ANY(subjects) OR class_level = $1 LIMIT 1`,
        [cat.name],
      );
      const inProfile = await pool.query(
        `SELECT 1 FROM tutor_profiles WHERE $1 = ANY(subjects) OR $1 = ANY(class_levels) LIMIT 1`,
        [cat.name],
      );
      const inPrefs = await pool.query(
        `SELECT 1 FROM tutor_preferences WHERE $1 = ANY(subjects) OR $1 = ANY(class_levels) LIMIT 1`,
        [cat.name],
      );

      if (inUse.rows.length || inProfile.rows.length || inPrefs.rows.length) {
        return next(createError(409, 'CONFLICT', 'This category is in use.'));
      }

      await pool.query('DELETE FROM categories WHERE id = $1', [id]);
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  },
);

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
