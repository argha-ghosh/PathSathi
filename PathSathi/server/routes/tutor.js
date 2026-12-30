// routes/tutor.js
// Tutor endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
// All routes require login.
//
// OWNER: Argha (migrations 200-299)
//
// Full paths this file owns:
//   GET    /api/tutors/me/profile                 ← literal /me before /:id
//   PUT    /api/tutors/me/profile
//   GET    /api/posts
//   GET    /api/posts/:id                         (validateId guards :id)
//   POST   /api/posts/:id/applications            (validateId guards :id)
//   GET    /api/applications/mine
//   DELETE /api/applications/:id                  (validateId guards :id)
//   GET    /api/tutors/me/documents
//   POST   /api/tutors/me/documents
//   DELETE /api/tutors/me/documents/:id           (validateId guards :id)
//   GET    /api/tutors/me/preferences
//   PUT    /api/tutors/me/preferences
//   GET    /api/tutors/me/recommendations
//   GET    /api/tutors/me/notifications
//   PATCH  /api/tutors/me/notifications/seen
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /me/profile) before param routes (/:id).

'use strict';

const crypto      = require('crypto');
const { Router } = require('express');
const multer      = require('multer');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const validate    = require('../middleware/validate');
const validateId  = require('../middleware/validateId');
const pool        = require('../lib/db');
const storage     = require('../lib/storage');
const { createError } = require('../lib/errorHandler');

const router = Router();

// ── Helpers ───────────────────────────────────────────────────────

// Valid day abbreviations for the availability field.
const VALID_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

/**
 * Map a tutor_profiles row (plus the joined users.name) into the shape
 * the client expects.
 *
 * DB column → client field:
 *   users.name             → name
 *   university             → university
 *   department             → department
 *   study_year             → year
 *   subjects (TEXT[])      → subjects
 *   class_levels (TEXT[])  → classLevels
 *   areas (TEXT[])         → areas
 *   expected_salary        → expectedSalary  (cast to Number)
 *   experience             → experience
 *   availability           → availability    (comma-split, filtered to valid days)
 *   bio                    → bio
 *   verification_status    → verification.status
 *                            "approved" in DB → "verified" in app
 *   rejection_reason       → verification.reason  (only when status is rejected)
 */
function formatProfile(row) {
  // availability is stored as a comma-separated string, e.g. "Sat,Sun,Mon"
  const availabilityRaw = row.availability ?? '';
  const availability = availabilityRaw
    .split(',')
    .map((d) => d.trim())
    .filter((d) => VALID_DAYS.includes(d));

  // Map DB "approved" → app "verified"; keep "pending" and "rejected" as-is
  const dbStatus = row.verification_status;
  const verificationStatus = dbStatus === 'approved' ? 'verified' : dbStatus;

  const verification = { status: verificationStatus };
  if (verificationStatus === 'rejected' && row.rejection_reason) {
    verification.reason = row.rejection_reason;
  }

  return {
    id:             row.user_id,
    name:           row.name,
    university:     row.university    ?? '',
    department:     row.department    ?? '',
    year:           row.study_year    ?? '',
    subjects:       row.subjects      ?? [],
    classLevels:    row.class_levels  ?? [],
    areas:          row.areas         ?? [],
    expectedSalary: row.expected_salary !== null
                      ? Number(row.expected_salary)
                      : 0,
    experience:     row.experience    ?? '',
    availability,
    bio:            row.bio           ?? '',
    verification,
  };
}

// ── GET /api/tutors/me/profile ────────────────────────────────────

router.get(
  '/tutors/me/profile',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT
           tp.user_id,
           u.name,
           tp.bio,
           tp.education,
           tp.experience,
           tp.subjects,
           tp.class_levels,
           tp.areas,
           tp.expected_salary,
           tp.availability,
           tp.verification_status,
           tp.rejection_reason,
           tp.university,
           tp.department,
           tp.study_year
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE tp.user_id = $1`,
        [req.user.id],
      );

      if (rows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tutor profile not found.'));
      }

      return res.json(formatProfile(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

// ── PUT /api/tutors/me/profile ────────────────────────────────────

router.put(
  '/tutors/me/profile',
  requireAuth,
  requireRole('tutor'),
  validate.body(['name', 'university', 'department', 'year', 'subjects', 'classLevels', 'areas', 'expectedSalary']),
  async (req, res, next) => {
    const {
      name,
      university,
      department,
      year,
      subjects,
      classLevels,
      areas,
      expectedSalary,
      experience,
      availability,
      bio,
    } = req.body;

    // ── Validate field types and values ───────────────────────────

    if (typeof name !== 'string' || name.trim().length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Name must be a non-empty string.'));
    }
    if (typeof university !== 'string' || university.trim().length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'University must be a non-empty string.'));
    }
    if (typeof department !== 'string' || department.trim().length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Department must be a non-empty string.'));
    }
    if (typeof year !== 'string' || year.trim().length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Year must be a non-empty string.'));
    }
    if (!Array.isArray(subjects) || subjects.length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'At least one subject is required.'));
    }
    if (!Array.isArray(classLevels) || classLevels.length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'At least one class level is required.'));
    }
    if (!Array.isArray(areas) || areas.length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'At least one area is required.'));
    }

    const salary = Number(expectedSalary);
    if (!Number.isFinite(salary) || salary <= 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Expected salary must be a positive number.'));
    }

    // availability is optional; sanitise to only valid day abbreviations
    const rawDays = Array.isArray(availability) ? availability : [];
    const cleanDays = rawDays.filter((d) => VALID_DAYS.includes(d));
    const availabilityStr = cleanDays.join(',');

    // Derive the education string so student-facing screens keep working.
    // Format: "BSc {department}, {university} ({year})"
    const educationStr = `${department.trim()}, ${university.trim()} (${year.trim()})`;

    const bioStr        = typeof bio === 'string'        ? bio.trim()        : '';
    const experienceStr = typeof experience === 'string' ? experience.trim() : '';

    // ── Determine the new verification status ────────────────────
    // If the tutor is currently rejected, saving the profile resets them to
    // pending so the moderator reviews the updated submission.
    // If already pending or approved, the status is left alone.

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Fetch current verification status
      const { rows: current } = await client.query(
        'SELECT verification_status FROM tutor_profiles WHERE user_id = $1',
        [req.user.id],
      );

      if (current.length === 0) {
        await client.query('ROLLBACK');
        return next(createError(404, 'NOT_FOUND', 'Tutor profile not found.'));
      }

      const currentStatus = current[0].verification_status;
      // "rejected" → reset to "pending" and clear the rejection reason
      const newStatus        = currentStatus === 'rejected' ? 'pending' : currentStatus;
      const newRejection     = currentStatus === 'rejected' ? null : undefined; // see query below

      // 2. Update users.name
      await client.query(
        'UPDATE users SET name = $1 WHERE id = $2',
        [name.trim(), req.user.id],
      );

      // 3. Update tutor_profiles
      await client.query(
        `UPDATE tutor_profiles SET
           bio                 = $1,
           education           = $2,
           experience          = $3,
           subjects            = $4,
           class_levels        = $5,
           areas               = $6,
           expected_salary     = $7,
           availability        = $8,
           university          = $9,
           department          = $10,
           study_year          = $11,
           verification_status = $12,
           rejection_reason    = $13
         WHERE user_id = $14`,
        [
          bioStr,
          educationStr,
          experienceStr,
          subjects,
          classLevels,
          areas,
          salary,
          availabilityStr,
          university.trim(),
          department.trim(),
          year.trim(),
          newStatus,
          currentStatus === 'rejected' ? null : current[0].rejection_reason ?? null,
          req.user.id,
        ],
      );

      await client.query('COMMIT');

      // 4. Re-read and return the updated profile
      const { rows } = await client.query(
        `SELECT
           tp.user_id,
           u.name,
           tp.bio,
           tp.education,
           tp.experience,
           tp.subjects,
           tp.class_levels,
           tp.areas,
           tp.expected_salary,
           tp.availability,
           tp.verification_status,
           tp.rejection_reason,
           tp.university,
           tp.department,
           tp.study_year
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE tp.user_id = $1`,
        [req.user.id],
      );

      return res.json(formatProfile(rows[0]));
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

// ── Helpers ───────────────────────────────────────────────────────

/**
 * Map a tuition_posts row (with guardian_name joined from users) into the
 * camelCase shape the TuitionPost type expects.
 *
 * DB column       → client field
 * class_level     → classLevel
 * days_per_week   → daysPerWeek
 * details         → description
 * salary (NUMERIC)→ salary as Number
 * users.name      → guardianName
 * created_at      → createdAt (ISO string)
 */
function formatPost(row) {
  return {
    id:           row.id,
    title:        row.title,
    subject:      row.subject,          // first subject (older apps read this)
    subjects:     row.subjects,
    classLevel:   row.class_level,
    area:         row.area,
    salary:       Number(row.salary),
    daysPerWeek:  row.days_per_week,
    description:  row.details ?? '',
    status:       row.status,
    guardianName: row.guardian_name,
    createdAt:    row.created_at instanceof Date
                    ? row.created_at.toISOString()
                    : row.created_at,
  };
}

// ── GET /api/posts ────────────────────────────────────────────────
// Returns open posts only, newest first.
// Query params (all optional):
//   search      – matches title, subject or area (case-insensitive)
//   subject     – posts that include this subject
//   classLevel  – exact match
//   area        – exact match
//   minSalary   – inclusive lower bound
//   maxSalary   – inclusive upper bound
//   page        – 1-based (default 1)
//   limit       – rows per page (default 20, max 50)

router.get(
  '/posts',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      // ── Parse and validate pagination ─────────────────────────
      const rawPage  = req.query.page  ?? '1';
      const rawLimit = req.query.limit ?? '20';

      const page  = parseInt(rawPage,  10);
      const limit = parseInt(rawLimit, 10);

      if (!Number.isFinite(page)  || page  < 1) {
        return next(createError(400, 'VALIDATION_ERROR', 'page must be a positive integer.'));
      }
      if (!Number.isFinite(limit) || limit < 1) {
        return next(createError(400, 'VALIDATION_ERROR', 'limit must be a positive integer.'));
      }
      if (limit > 50) {
        return next(createError(400, 'VALIDATION_ERROR', 'limit must not exceed 50.'));
      }

      // ── Parse and validate salary filters ─────────────────────
      let minSalary = undefined;
      let maxSalary = undefined;

      if (req.query.minSalary !== undefined) {
        minSalary = Number(req.query.minSalary);
        if (!Number.isFinite(minSalary) || minSalary < 0) {
          return next(createError(400, 'VALIDATION_ERROR', 'minSalary must be a non-negative number.'));
        }
      }
      if (req.query.maxSalary !== undefined) {
        maxSalary = Number(req.query.maxSalary);
        if (!Number.isFinite(maxSalary) || maxSalary < 0) {
          return next(createError(400, 'VALIDATION_ERROR', 'maxSalary must be a non-negative number.'));
        }
      }
      if (minSalary !== undefined && maxSalary !== undefined && minSalary > maxSalary) {
        return next(createError(400, 'VALIDATION_ERROR', 'minSalary must not be greater than maxSalary.'));
      }

      // ── Build the WHERE clause dynamically ────────────────────
      // We start with status = 'open' as the fixed condition, then push
      // one clause and one value per active filter.
      // $1 is always reserved for the fixed 'open' status value so the
      // parameter indices stay predictable.

      const conditions = [`tp.status = $1`];
      const params     = ['open'];

      // Helper: add a clause and its value, returning the new $N index.
      function addParam(clause, value) {
        params.push(value);
        conditions.push(clause.replace('?', `$${params.length}`));
      }

      // search: title, subject or area contains the term (ILIKE = case-insensitive LIKE)
      if (req.query.search && String(req.query.search).trim()) {
        const term = `%${String(req.query.search).trim()}%`;
        params.push(term);
        const n = params.length;
        // Title, every subject in the list, and area checked against the same value.
        // We push only one parameter and reference it three times.
        conditions.push(
          `(tp.title ILIKE $${n}
            OR EXISTS (SELECT 1 FROM unnest(tp.subjects) s WHERE s ILIKE $${n})
            OR tp.area ILIKE $${n})`
        );
      }

      if (req.query.subject) {
        addParam(`? = ANY(tp.subjects)`, String(req.query.subject));
      }
      if (req.query.classLevel) {
        addParam(`tp.class_level = ?`, String(req.query.classLevel));
      }
      if (req.query.area) {
        addParam(`tp.area = ?`,        String(req.query.area));
      }
      if (minSalary !== undefined) {
        addParam(`tp.salary >= ?`,     minSalary);
      }
      if (maxSalary !== undefined) {
        addParam(`tp.salary <= ?`,     maxSalary);
      }

      const whereClause = conditions.join(' AND ');

      // ── Count total matching rows (for the client's pagination UI) ──
      const countResult = await pool.query(
        `SELECT COUNT(*) AS total
         FROM tuition_posts tp
         WHERE ${whereClause}`,
        params,
      );
      const total = parseInt(countResult.rows[0].total, 10);

      // ── Fetch the requested page ──────────────────────────────
      // OFFSET = (page - 1) * limit rows skipped.
      const offset = (page - 1) * limit;
      params.push(limit, offset);
      const limitN  = params.length - 1;  // $N for LIMIT
      const offsetN = params.length;      // $N for OFFSET

      const { rows } = await pool.query(
        `SELECT
           tp.id,
           tp.title,
           tp.subject,
           tp.subjects,
           tp.class_level,
           tp.area,
           tp.salary,
           tp.days_per_week,
           tp.details,
           tp.status,
           tp.created_at,
           u.name AS guardian_name
         FROM tuition_posts tp
         JOIN users u ON u.id = tp.student_id
         WHERE ${whereClause}
         ORDER BY tp.created_at DESC, tp.id
         LIMIT $${limitN} OFFSET $${offsetN}`,
        params,
      );

      return res.json({ items: rows.map(formatPost), total });
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/posts/:id ────────────────────────────────────────────
// Returns a single post by UUID.
// 404 if the post does not exist OR its status is 'removed'.
// Closed posts are returned — the tutor may have an application on them.

router.get(
  '/posts/:id',
  validateId,
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT
           tp.id,
           tp.title,
           tp.subject,
           tp.subjects,
           tp.class_level,
           tp.area,
           tp.salary,
           tp.days_per_week,
           tp.details,
           tp.status,
           tp.created_at,
           u.name AS guardian_name
         FROM tuition_posts tp
         JOIN users u ON u.id = tp.student_id
         WHERE tp.id = $1
           AND tp.status != 'removed'`,
        [req.params.id],
      );

      if (rows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tuition post not found.'));
      }

      return res.json(formatPost(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

// ── POST /api/posts/:id/applications ─────────────────────────────
// Apply to an open tuition post.
// Body: { message }
//
// Message length: 20–300 characters (trimmed).
//   The client enforces the same 300-char ceiling in validateApplyMessage(),
//   so server and client are aligned.
//
// Error cases:
//   400 – message too short or too long
//   404 – post does not exist or is removed
//   409 – post is closed  |  already applied (UNIQUE violation caught as PG 23505)
//   201 – created; body is the new Application with the full post nested

router.post(
  '/posts/:id/applications',
  validateId,
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const postId  = req.params.id;
    const tutorId = req.user.id;              // never trust the body for identity

    // ── Validate message ──────────────────────────────────────────
    const raw = req.body.message;
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'message is required.'));
    }
    const message = raw.trim();
    if (message.length < 20) {
      return next(createError(400, 'VALIDATION_ERROR', 'Message must be at least 20 characters.'));
    }
    if (message.length > 300) {
      return next(createError(400, 'VALIDATION_ERROR', 'Message must be at most 300 characters.'));
    }

    try {
      // ── Check the post exists and is open ────────────────────────
      const { rows: postRows } = await pool.query(
        `SELECT
           tp.id,
           tp.title,
           tp.subject,
           tp.subjects,
           tp.class_level,
           tp.area,
           tp.salary,
           tp.days_per_week,
           tp.details,
           tp.status,
           tp.created_at,
           u.name AS guardian_name
         FROM tuition_posts tp
         JOIN users u ON u.id = tp.student_id
         WHERE tp.id = $1
           AND tp.status != 'removed'`,
        [postId],
      );

      if (postRows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tuition post not found.'));
      }

      const post = postRows[0];

      if (post.status === 'closed') {
        return next(createError(409, 'POST_CLOSED',
          'This tuition post is no longer accepting applications.'));
      }

      // ── Insert the application ────────────────────────────────────
      // The UNIQUE(post_id, tutor_id) constraint is the final guard against
      // duplicates even if two requests arrive simultaneously (PG code 23505).
      let appRow;
      try {
        const { rows } = await pool.query(
          `INSERT INTO applications (post_id, tutor_id, message, status)
           VALUES ($1, $2, $3, 'pending')
           RETURNING id, post_id, tutor_id, message, status, created_at`,
          [postId, tutorId, message],
        );
        appRow = rows[0];
      } catch (insertErr) {
        if (insertErr.code === '23505') {
          return next(createError(409, 'ALREADY_APPLIED',
            'You have already applied to this post.'));
        }
        throw insertErr;         // unexpected DB error – re-throw to error handler
      }

      // ── Return 201 with the full Application shape ────────────────
      return res.status(201).json({
        id:         appRow.id,
        postId:     appRow.post_id,
        message:    appRow.message,
        status:     appRow.status,
        appliedAt:  appRow.created_at instanceof Date
                      ? appRow.created_at.toISOString()
                      : appRow.created_at,
        post:       formatPost(post),
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/applications/mine ────────────────────────────────────
// List the calling tutor's applications, newest first (created_at DESC, id).
// Optional ?status=pending|accepted|rejected — anything else is 400.

router.get(
  '/applications/mine',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const VALID_STATUSES = ['pending', 'accepted', 'rejected'];

    // ── Optional status filter ────────────────────────────────────
    let statusFilter = undefined;
    if (req.query.status !== undefined) {
      const s = String(req.query.status);
      if (!VALID_STATUSES.includes(s)) {
        return next(createError(400, 'VALIDATION_ERROR',
          `status must be one of: ${VALID_STATUSES.join(', ')}.`));
      }
      statusFilter = s;
    }

    try {
      // Build the WHERE clause: always filter by tutor_id; optionally by status
      const params = [req.user.id];
      let statusClause = '';
      if (statusFilter) {
        params.push(statusFilter);
        statusClause = `AND a.status = $${params.length}`;
      }

      const { rows } = await pool.query(
        `SELECT
           a.id,
           a.post_id,
           a.message,
           a.status,
           a.created_at,
           tp.id          AS p_id,
           tp.title       AS p_title,
           tp.subject     AS p_subject,
           tp.subjects    AS p_subjects,
           tp.class_level AS p_class_level,
           tp.area        AS p_area,
           tp.salary      AS p_salary,
           tp.days_per_week AS p_days_per_week,
           tp.details     AS p_details,
           tp.status      AS p_status,
           tp.created_at  AS p_created_at,
           gu.name        AS p_guardian_name
         FROM applications a
         JOIN tuition_posts tp ON tp.id = a.post_id
         JOIN users gu         ON gu.id = tp.student_id
         WHERE a.tutor_id = $1
           ${statusClause}
         ORDER BY a.created_at DESC, a.id`,
        params,
      );

      const applications = rows.map((row) => ({
        id:        row.id,
        postId:    row.post_id,
        message:   row.message,
        status:    row.status,
        appliedAt: row.created_at instanceof Date
                     ? row.created_at.toISOString()
                     : row.created_at,
        post: formatPost({
          id:           row.p_id,
          title:        row.p_title,
          subject:      row.p_subject,
          subjects:     row.p_subjects,
          class_level:  row.p_class_level,
          area:         row.p_area,
          salary:       row.p_salary,
          days_per_week: row.p_days_per_week,
          details:      row.p_details,
          status:       row.p_status,
          created_at:   row.p_created_at,
          guardian_name: row.p_guardian_name,
        }),
      }));

      return res.json(applications);
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/applications/:id ──────────────────────────────────
// Withdraw (delete) one of my own pending applications.
//
// The DELETE query itself includes the ownership and status check in its
// WHERE clause.  This means the student who owns the post accepting the
// application at the exact same moment cannot race: if status is no longer
// 'pending' by the time our DELETE executes, 0 rows are affected → 409.
//
// Error cases:
//   404 – not found, or belongs to another tutor
//   409 – found but status is not pending (accepted or rejected)
//   204 – deleted

router.delete(
  '/applications/:id',
  validateId,
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const appId   = req.params.id;
    const tutorId = req.user.id;

    try {
      // First check whether the application exists and belongs to this tutor,
      // so we can return the right error (404 vs 409) rather than just 0 rows.
      const { rows: found } = await pool.query(
        `SELECT id, status FROM applications WHERE id = $1 AND tutor_id = $2`,
        [appId, tutorId],
      );

      if (found.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Application not found.'));
      }

      if (found[0].status !== 'pending') {
        return next(createError(409, 'CONFLICT',
          'Only pending applications can be withdrawn.'));
      }

      // The WHERE clause repeats the pending guard so a concurrent status
      // change between the SELECT and this DELETE is never silently lost.
      const { rowCount } = await pool.query(
        `DELETE FROM applications
         WHERE id = $1
           AND tutor_id = $2
           AND status = 'pending'`,
        [appId, tutorId],
      );

      if (rowCount === 0) {
        // The post's student accepted/rejected it between our SELECT and DELETE
        return next(createError(409, 'CONFLICT',
          'Only pending applications can be withdrawn.'));
      }

      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  },
);

// ══════════════════════════════════════════════════════════════════
// Verification documents (N1)
// ══════════════════════════════════════════════════════════════════

const DOC_TYPES     = ['nid', 'student_id', 'certificate'];
const MAX_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

// multer keeps the upload in memory (req.file.buffer) so we can check its
// bytes before anything is written to disk. Only one file, at most 5 MB.
const uploadOneDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_BYTES, files: 1, fields: 5 },
}).single('file');

// Runs multer and turns its errors into our { error, message } format.
function parseDocumentUpload(req, res, next) {
  uploadOneDocument(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(createError(413, 'FILE_TOO_LARGE', 'File must be 5 MB or smaller.'));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(createError(400, 'VALIDATION_ERROR',
          'Send exactly one file in the "file" field.'));
      }
      return next(createError(400, 'VALIDATION_ERROR', `Upload failed: ${err.message}`));
    }
    // e.g. a broken multipart body
    return next(createError(400, 'VALIDATION_ERROR', 'Could not read the uploaded file.'));
  });
}

/**
 * Work out the real file type from its first bytes ("magic numbers").
 * The file name and the MIME type sent by the phone can be faked; the
 * bytes inside the file cannot be faked as easily.
 *   JPG → FF D8 FF
 *   PNG → 89 50 4E 47 0D 0A 1A 0A
 *   PDF → 25 50 44 46 2D  ("%PDF-")
 * @returns {'jpg' | 'png' | 'pdf' | null}
 */
function detectFileType(buffer) {
  const starts = (bytes) =>
    buffer.length >= bytes.length && bytes.every((b, i) => buffer[i] === b);

  if (starts([0xff, 0xd8, 0xff]))                                 return 'jpg';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))   return 'png';
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d]))                     return 'pdf';
  return null;
}

// Seed documents point at shared sample files; those must never be deleted.
function isSampleFile(storedPath) {
  return String(storedPath).replace(/\\/g, '/').startsWith('uploads/samples/');
}

/**
 * Map a tutor_documents row to the client shape.
 * file_path stays on the server; the client only gets a short-lived link
 * (15 minutes) to GET /api/files/:token.
 */
function formatDocument(row) {
  return {
    id:            row.id,
    docType:       row.doc_type,
    status:        row.status,
    reviewComment: row.review_comment ?? null,
    uploadedAt:    row.uploaded_at instanceof Date
                     ? row.uploaded_at.toISOString()
                     : row.uploaded_at,
    fileUrl:       `/api/files/${storage.createSignedLink(row.file_path)}`,
  };
}

// ── POST /api/tutors/me/documents ─────────────────────────────────
// Upload one verification document (multipart/form-data).
//   file    – JPG, PNG or PDF, at most 5 MB
//   docType – nid | student_id | certificate
//
// Error cases:
//   400 – bad docType, missing file, or not a real JPG/PNG/PDF
//   413 – file larger than 5 MB
//   201 – created; body is the new document (status "pending")

router.post(
  '/tutors/me/documents',
  requireAuth,
  requireRole('tutor'),
  parseDocumentUpload,
  async (req, res, next) => {
    const tutorId = req.user.id;           // never trust the body for identity
    const docType = req.body?.docType;

    if (!DOC_TYPES.includes(docType)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `docType must be one of: ${DOC_TYPES.join(', ')}.`));
    }
    if (!req.file || !req.file.buffer || req.file.size === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Please attach a file in the "file" field.'));
    }

    const ext = detectFileType(req.file.buffer);
    if (!ext) {
      return next(createError(400, 'INVALID_FILE_TYPE', 'Only JPG, PNG and PDF files are allowed.'));
    }

    // Our own safe name: random UUID + the extension we detected.
    // The phone's original file name is never used.
    const safeName = `${crypto.randomUUID()}.${ext}`;

    let storedPath;
    try {
      storedPath = await storage.save(req.file.buffer, safeName);
    } catch (err) {
      return next(err);
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO tutor_documents (tutor_id, doc_type, file_path, status)
         VALUES ($1, $2, $3, 'pending')
         RETURNING id, doc_type, file_path, status, review_comment, uploaded_at`,
        [tutorId, docType, storedPath],
      );
      return res.status(201).json(formatDocument(rows[0]));
    } catch (err) {
      // The row was not saved, so don't leave an orphan file behind.
      try {
        await storage.remove(storedPath);
      } catch (removeErr) {
        console.error('Could not remove file after failed insert:', removeErr.message);
      }
      return next(err);
    }
  },
);

// ── GET /api/tutors/me/documents ──────────────────────────────────
// My documents only, newest first (uploaded_at DESC, then id).

router.get(
  '/tutors/me/documents',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, doc_type, file_path, status, review_comment, uploaded_at
         FROM tutor_documents
         WHERE tutor_id = $1
         ORDER BY uploaded_at DESC, id`,
        [req.user.id],
      );
      return res.json(rows.map(formatDocument));
    } catch (err) {
      return next(err);
    }
  },
);

// ── DELETE /api/tutors/me/documents/:id ───────────────────────────
// Delete one of my own documents while it is still pending.
//
// The ownership and pending checks are inside the DELETE itself, so a
// moderator approving the document at the same moment cannot race us.
// If nothing was deleted, a second query tells us why (404 vs 409).
//
// Error cases:
//   404 – not found, or belongs to another tutor
//   409 – already reviewed (approved or rejected)
//   204 – deleted

router.delete(
  '/tutors/me/documents/:id',
  validateId,
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const docId   = req.params.id;
    const tutorId = req.user.id;

    try {
      const { rows: deleted } = await pool.query(
        `DELETE FROM tutor_documents
         WHERE id = $1
           AND tutor_id = $2
           AND status = 'pending'
         RETURNING file_path`,
        [docId, tutorId],
      );

      if (deleted.length === 0) {
        const { rows: found } = await pool.query(
          `SELECT status FROM tutor_documents WHERE id = $1 AND tutor_id = $2`,
          [docId, tutorId],
        );
        if (found.length === 0) {
          return next(createError(404, 'NOT_FOUND', 'Document not found.'));
        }
        return next(createError(409, 'CONFLICT',
          'Only pending documents can be deleted.'));
      }

      // The row is gone; now remove its file (never a shared sample file).
      const filePath = deleted[0].file_path;
      if (!isSampleFile(filePath)) {
        try {
          await storage.remove(filePath);
        } catch (removeErr) {
          // The document is already deleted; a leftover file is only logged.
          console.error('Could not remove document file:', removeErr.message);
        }
      }

      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  },
);

// ══════════════════════════════════════════════════════════════════
// Preferences and recommended tuitions (N2)
// ══════════════════════════════════════════════════════════════════

const MAX_PREF_SALARY = 10_000_000;   // keeps values well inside NUMERIC(10,2)

/** Map a tutor_preferences row to the client shape (NUMERIC → number). */
function formatPreferences(row) {
  return {
    subjects:    row.subjects     ?? [],
    classLevels: row.class_levels ?? [],
    areas:       row.areas        ?? [],
    minSalary:   row.min_salary !== null && row.min_salary !== undefined
                   ? Number(row.min_salary)
                   : null,
  };
}

/**
 * Check one string-array field from the body.
 * Returns { value } on success or { error } with a message for the 400.
 *   - must be an array (or missing when optional → [])
 *   - every item a non-empty string after trimming
 *   - no duplicates
 */
function readStringArray(raw, field, { required }) {
  if (raw === undefined || raw === null) {
    return required
      ? { error: `${field} must have at least one item.` }
      : { value: [] };
  }
  if (!Array.isArray(raw)) {
    return { error: `${field} must be an array of strings.` };
  }
  const value = [];
  for (const item of raw) {
    if (typeof item !== 'string' || item.trim() === '') {
      return { error: `${field} must contain only non-empty strings.` };
    }
    const trimmed = item.trim();
    if (value.includes(trimmed)) {
      return { error: `${field} must not contain duplicates ("${trimmed}").` };
    }
    value.push(trimmed);
  }
  if (required && value.length === 0) {
    return { error: `${field} must have at least one item.` };
  }
  return { value };
}

// ── GET /api/tutors/me/preferences ────────────────────────────────
// My saved preferences, or null if I have never saved any.

router.get(
  '/tutors/me/preferences',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT subjects, class_levels, areas, min_salary
         FROM tutor_preferences
         WHERE tutor_id = $1`,
        [req.user.id],
      );
      return res.json(rows.length > 0 ? formatPreferences(rows[0]) : null);
    } catch (err) {
      return next(err);
    }
  },
);

// ── PUT /api/tutors/me/preferences ────────────────────────────────
// Body: { subjects, classLevels?, areas?, minSalary? }
//   subjects    – at least one
//   classLevels – optional array
//   areas       – optional array
//   minSalary   – optional: null / "" / missing, or a number ≥ 0
// Inserts the row the first time, updates it after that (ON CONFLICT).
// 400 – invalid data.  200 – the saved values.

router.put(
  '/tutors/me/preferences',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const body = req.body ?? {};

    const subjects    = readStringArray(body.subjects,    'subjects',    { required: true });
    if (subjects.error)    return next(createError(400, 'VALIDATION_ERROR', subjects.error));
    const classLevels = readStringArray(body.classLevels, 'classLevels', { required: false });
    if (classLevels.error) return next(createError(400, 'VALIDATION_ERROR', classLevels.error));
    const areas       = readStringArray(body.areas,       'areas',       { required: false });
    if (areas.error)       return next(createError(400, 'VALIDATION_ERROR', areas.error));

    // minSalary: empty means "no minimum" (stored as NULL)
    let minSalary = null;
    const rawSalary = body.minSalary;
    if (rawSalary !== undefined && rawSalary !== null && rawSalary !== '') {
      if (typeof rawSalary !== 'number' || !Number.isFinite(rawSalary) || rawSalary < 0) {
        return next(createError(400, 'VALIDATION_ERROR',
          'minSalary must be empty or a number that is zero or more.'));
      }
      if (rawSalary > MAX_PREF_SALARY) {
        return next(createError(400, 'VALIDATION_ERROR',
          `minSalary must not exceed ${MAX_PREF_SALARY}.`));
      }
      minSalary = rawSalary;
    }

    try {
      // One statement for first save and later saves: if a row for this
      // tutor already exists, ON CONFLICT turns the INSERT into an UPDATE.
      const { rows } = await pool.query(
        `INSERT INTO tutor_preferences
           (tutor_id, subjects, class_levels, areas, min_salary, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (tutor_id) DO UPDATE SET
           subjects     = EXCLUDED.subjects,
           class_levels = EXCLUDED.class_levels,
           areas        = EXCLUDED.areas,
           min_salary   = EXCLUDED.min_salary,
           updated_at   = NOW()
         RETURNING subjects, class_levels, areas, min_salary`,
        [req.user.id, subjects.value, classLevels.value, areas.value, minSalary],
      );
      return res.json(formatPreferences(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/tutors/me/recommendations?page=&limit= ───────────────
// Open posts that match my preferences, best match first.
//
// A post is a candidate when:
//   - it is open
//   - at least one of its subjects is one of my subjects (required)
//   - I have NOT applied to it yet (NOT EXISTS)
//
// Score (computed in SQL), one point each:
//   subject       – always 1 (every candidate matches a subject)
//   class level   – post's class level is in my classLevels
//   area          – post's area is in my areas
//   salary        – post's salary ≥ my minSalary
// A preference I left empty can never match, and it is not counted in
// maxScore either, so maxScore = 1 + (number of optional preferences set).
//
// Order: score high → low, then newest, then id (stable paging).
// Response: { items, total, maxScore, hasPreferences }
//   items[] = normal post + matchScore + matched (e.g. ["subject","area"])

// The FROM / WHERE part is shared by the COUNT query and the page query,
// so both always agree on which posts count.
//   $1 = my user id
const RECOMMENDATION_FROM_WHERE = `
  FROM tuition_posts tp
  JOIN users u            ON u.id = tp.student_id
  JOIN tutor_preferences p ON p.tutor_id = $1
  WHERE tp.status = 'open'
    AND tp.subjects && p.subjects
    AND NOT EXISTS (
      SELECT 1
      FROM applications a
      WHERE a.post_id  = tp.id
        AND a.tutor_id = $1
    )`;

router.get(
  '/tutors/me/recommendations',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    // ── Paging: default 20, max 50 ─────────────────────────────────
    const page  = parseInt(req.query.page  ?? '1',  10);
    const limit = parseInt(req.query.limit ?? '20', 10);
    if (!Number.isFinite(page) || page < 1) {
      return next(createError(400, 'VALIDATION_ERROR', 'page must be a positive integer.'));
    }
    if (!Number.isFinite(limit) || limit < 1 || limit > 50) {
      return next(createError(400, 'VALIDATION_ERROR', 'limit must be between 1 and 50.'));
    }
    const tutorId = req.user.id;

    try {
      // ── My preferences decide everything else ─────────────────────
      const { rows: prefRows } = await pool.query(
        `SELECT subjects, class_levels, areas, min_salary
         FROM tutor_preferences
         WHERE tutor_id = $1`,
        [tutorId],
      );
      const prefs = prefRows.length > 0 ? formatPreferences(prefRows[0]) : null;

      if (!prefs || prefs.subjects.length === 0) {
        return res.json({ items: [], total: 0, maxScore: 0, hasPreferences: false });
      }

      // Subject always counts; the others only if I set them.
      const maxScore = 1
        + (prefs.classLevels.length > 0 ? 1 : 0)
        + (prefs.areas.length       > 0 ? 1 : 0)
        + (prefs.minSalary !== null     ? 1 : 0);

      // ── How many posts match in total (for "Load more") ───────────
      const { rows: countRows } = await pool.query(
        `SELECT COUNT(*) AS total ${RECOMMENDATION_FROM_WHERE}`,
        [tutorId],
      );
      const total = parseInt(countRows[0].total, 10);

      // ── One page, scored and sorted in SQL ────────────────────────
      const { rows } = await pool.query(
        `SELECT
           tp.id, tp.title, tp.subject, tp.subjects, tp.class_level, tp.area, tp.salary,
           tp.days_per_week, tp.details, tp.status, tp.created_at,
           u.name AS guardian_name,
           (tp.class_level = ANY(p.class_levels))                       AS class_match,
           (tp.area        = ANY(p.areas))                              AS area_match,
           (p.min_salary IS NOT NULL AND tp.salary >= p.min_salary)     AS salary_match,
           1
             + (tp.class_level = ANY(p.class_levels))::int
             + (tp.area        = ANY(p.areas))::int
             + (p.min_salary IS NOT NULL AND tp.salary >= p.min_salary)::int
                                                                        AS match_score
         ${RECOMMENDATION_FROM_WHERE}
         ORDER BY match_score DESC, tp.created_at DESC, tp.id
         LIMIT $2 OFFSET $3`,
        [tutorId, limit, (page - 1) * limit],
      );

      const items = rows.map((row) => {
        const matched = ['subject'];
        if (row.class_match)  matched.push('classLevel');
        if (row.area_match)   matched.push('area');
        if (row.salary_match) matched.push('salary');
        return {
          ...formatPost(row),
          matchScore: Number(row.match_score),
          matched,
        };
      });

      return res.json({ items, total, maxScore, hasPreferences: true });
    } catch (err) {
      return next(err);
    }
  },
);

// ══════════════════════════════════════════════════════════════════
// Accepted notifications
// ══════════════════════════════════════════════════════════════════
//
// When a student accepts my application, the student route only sets
// applications.status = 'accepted'. Migration 201 added tutor_seen_at:
//   NULL  → I have not seen this acceptance yet → show a notification
//   time  → I have seen it → no notification

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SEEN_IDS = 50;

// ── GET /api/tutors/me/notifications ──────────────────────────────
// My accepted applications that I have not seen yet, newest first.
// Response: { items: [{ applicationId, postId, postTitle, guardianName,
//                       appliedAt }], count }

router.get(
  '/tutors/me/notifications',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT a.id          AS application_id,
                a.post_id,
                a.created_at,
                tp.title      AS post_title,
                u.name        AS guardian_name
         FROM applications a
         JOIN tuition_posts tp ON tp.id = a.post_id
         JOIN users u          ON u.id  = tp.student_id
         WHERE a.tutor_id = $1
           AND a.status = 'accepted'
           AND a.tutor_seen_at IS NULL
         ORDER BY a.created_at DESC, a.id`,
        [req.user.id],
      );

      const items = rows.map((row) => ({
        applicationId: row.application_id,
        postId:        row.post_id,
        postTitle:     row.post_title,
        guardianName:  row.guardian_name,
        appliedAt:     row.created_at instanceof Date
                         ? row.created_at.toISOString()
                         : row.created_at,
      }));

      return res.json({ items, count: items.length });
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/tutors/me/notifications/seen ───────────────────────
// Body: { ids: [applicationId, ...] }  – the notifications the app showed.
// Only those ids are marked, so an acceptance that arrives a second later
// is not hidden before I see it. Only MY accepted applications change.
// 400 – bad ids.  200 – { marked: <number of rows changed> }

router.patch(
  '/tutors/me/notifications/seen',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const ids = req.body?.ids;

    if (!Array.isArray(ids) || ids.length === 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'ids must be a non-empty array.'));
    }
    if (ids.length > MAX_SEEN_IDS) {
      return next(createError(400, 'VALIDATION_ERROR',
        `ids must not have more than ${MAX_SEEN_IDS} items.`));
    }
    if (!ids.every((id) => typeof id === 'string' && UUID_RE.test(id))) {
      return next(createError(400, 'VALIDATION_ERROR', 'Every id must be a valid UUID.'));
    }

    try {
      const { rowCount } = await pool.query(
        `UPDATE applications
         SET tutor_seen_at = NOW()
         WHERE id = ANY($1::uuid[])
           AND tutor_id = $2
           AND status = 'accepted'
           AND tutor_seen_at IS NULL`,
        [ids, req.user.id],
      );
      return res.json({ marked: rowCount });
    } catch (err) {
      return next(err);
    }
  },
);

module.exports = router;
