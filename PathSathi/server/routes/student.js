'use strict';

const { Router }   = require('express');
const requireAuth  = require('../middleware/requireAuth');
const requireRole  = require('../middleware/requireRole');
const validate     = require('../middleware/validate');
const validateId   = require('../middleware/validateId');
const pool         = require('../lib/db');
const { createError } = require('../lib/errorHandler');

const router = Router();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TUTOR_GENDERS   = ['Male', 'Female', 'Any'];
const TEACHING_METHODS = ['Home Tuition', 'Online', 'Both'];

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value;
}

/**
 * tutor_profiles.availability is free text: either a comma-separated day
 * list ("Sat,Sun,Mon") or a plain phrase ("Weekdays", "Evenings"). Return
 * a string[] the client can join: day lists split into tokens; single
 * phrases come back as a one-element array; NULL becomes [].
 */
function parseAvailability(raw) {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) return [];
  const tokens = text.split(',').map((t) => t.trim()).filter(Boolean);
  return tokens.length > 0 ? tokens : [];
}

/**
 * Map one approved tutor row (users + tutor_profiles + review aggregates)
 * into the public camelCase shape. Email, phone and password_hash are
 * never selected, so they can never leak through this formatter.
 *
 * verification.status is derived from tutor_profiles.is_verified:
 *   TRUE  → "verified"  (the app shows its Verified badge)
 *   FALSE → "pending"
 */
function formatTutor(row) {
  const reviewCount = parseInt(row.review_count, 10) || 0;
  const rating = reviewCount > 0
    ? Math.round(Number(row.avg_rating) * 10) / 10
    : 0;

  return {
    id:             row.id,
    name:           row.name,
    bio:            row.bio             ?? '',
    education:      row.education       ?? '',
    university:      row.university      ?? '',
    department:     row.department      ?? '',
    year:           row.study_year      ?? '',
    subjects:       row.subjects        ?? [],
    classLevels:    row.class_levels    ?? [],
    areas:          row.areas           ?? [],
    expectedSalary: row.expected_salary !== null && row.expected_salary !== undefined
                      ? Number(row.expected_salary)
                      : 0,
    experience:     row.experience      ?? '',
    availability:   parseAvailability(row.availability),
    verification:   { status: row.is_verified ? 'verified' : 'pending' },
    rating,
    reviewCount,
  };
}

function formatPost(row) {
  return {
    id:               row.id,
    studentId:        row.student_id,
    studentName:      row.student_name,
    title:            row.title,
    subject:          row.subject,          // first subject (older apps read this)
    subjects:         row.subjects,
    classLevel:       row.class_level,
    numberOfStudents: row.number_of_students ?? null,
    tutorGender:      row.tutor_gender       ?? null,
    teachingMethod:   row.teaching_method    ?? null,
    daysPerWeek:      row.days_per_week,
    preferredTime:    row.preferred_time     ?? null,
    division:         row.division           ?? null,
    district:         row.district           ?? null,
    area:             row.area,
    minSalary:        row.salary !== null ? Number(row.salary) : 0,
    maxSalary:        row.max_salary !== null && row.max_salary !== undefined
                       ? Number(row.max_salary)
                       : null,
    description:      row.details ?? '',
    status:           row.status,
    createdAt:        toIso(row.created_at),
    applicantCount:   parseInt(row.applicant_count, 10) || 0,
  };
}

function formatApplication(row) {
  const reviewCount = parseInt(row.tutor_review_count, 10) || 0;
  return {
    id:         row.id,
    postId:     row.post_id,
    tutorId:    row.tutor_id,
    message:    row.message ?? '',
    status:     row.status,
    appliedAt:  toIso(row.created_at),
    tutor: {
      id:             row.tutor_id,
      name:           row.tutor_name,
      university:     row.tutor_university ?? '',
      education:      row.tutor_education  ?? '',
      subjects:       row.tutor_subjects   ?? [],
      expectedSalary: row.tutor_expected_salary !== null
                       ? Number(row.tutor_expected_salary)
                       : 0,
      rating: reviewCount > 0 ? Math.round(Number(row.tutor_avg_rating) * 10) / 10 : 0,
      reviewCount,
    },
  };
}

// Public tutor columns + review aggregates. u.email/u.phone and
// u.password_hash are deliberately absent.
const TUTOR_SELECT = `
  u.id                AS id,
  u.name              AS name,
  tp.bio              AS bio,
  tp.education        AS education,
  tp.university       AS university,
  tp.department       AS department,
  tp.study_year       AS study_year,
  tp.experience       AS experience,
  tp.subjects         AS subjects,
  tp.class_levels     AS class_levels,
  tp.areas            AS areas,
  tp.expected_salary  AS expected_salary,
  tp.availability     AS availability,
  tp.is_verified      AS is_verified,
  agg.review_count    AS review_count,
  agg.avg_rating      AS avg_rating
`;

const TUTOR_SOURCE = `
  FROM tutor_profiles tp
  JOIN users u ON u.id = tp.user_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
    FROM reviews r
    WHERE r.tutor_id = tp.user_id
  ) agg ON TRUE
`;

const POST_SELECT = `
  SELECT
    tp.*,
    u.name AS student_name,
    (SELECT COUNT(*) FROM applications a WHERE a.post_id = tp.id) AS applicant_count
  FROM tuition_posts tp
  JOIN users u ON u.id = tp.student_id
`;

const APP_SELECT = `
  SELECT
    a.id,
    a.post_id,
    a.tutor_id,
    a.message,
    a.status,
    a.created_at,
    tu.name               AS tutor_name,
    tp.university         AS tutor_university,
    tp.education          AS tutor_education,
    tp.subjects           AS tutor_subjects,
    tp.expected_salary    AS tutor_expected_salary,
    agg.review_count      AS tutor_review_count,
    agg.avg_rating        AS tutor_avg_rating
  FROM applications a
  JOIN users tu        ON tu.id = a.tutor_id
  JOIN tutor_profiles tp ON tp.user_id = a.tutor_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
    FROM reviews r
    WHERE r.tutor_id = a.tutor_id
  ) agg ON TRUE
`;

function parsePageLimit(req) {
  const page  = parseInt(req.query.page  ?? '1', 10);
  const limit = parseInt(req.query.limit ?? '20', 10);
  if (!Number.isFinite(page) || page < 1) {
    return { error: createError(400, 'VALIDATION_ERROR', 'page must be a positive integer.') };
  }
  if (!Number.isFinite(limit) || limit < 1) {
    return { error: createError(400, 'VALIDATION_ERROR', 'limit must be a positive integer.') };
  }
  if (limit > 50) {
    return { error: createError(400, 'VALIDATION_ERROR', 'limit must not exceed 50.') };
  }
  return { page, limit };
}

router.get(
  '/tutors',
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const pl = parsePageLimit(req);
      if (pl.error) return next(pl.error);
      const { page, limit } = pl;

      let minSalary;
      let maxSalary;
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

      const conditions = [`u.role = 'tutor'`, `tp.verification_status = 'approved'`];
      const params     = [];

      function addParam(clause, value) {
        params.push(value);
        conditions.push(clause.replace('?', `$${params.length}`));
      }

      if (req.query.search && String(req.query.search).trim()) {
        const term = `%${String(req.query.search).trim()}%`;
        params.push(term);
        const n = params.length;
        conditions.push(`(
          u.name ILIKE $${n}
          OR tp.university ILIKE $${n}
          OR tp.education ILIKE $${n}
          OR EXISTS (SELECT 1 FROM unnest(tp.subjects) s WHERE s ILIKE $${n})
          OR EXISTS (SELECT 1 FROM unnest(tp.areas) ar WHERE ar ILIKE $${n})
        )`);
      }
      if (req.query.subject)    addParam(`tp.subjects     @> ARRAY[?]::text[]`, String(req.query.subject));
      if (req.query.classLevel) addParam(`tp.class_levels @> ARRAY[?]::text[]`, String(req.query.classLevel));
      if (req.query.area)       addParam(`tp.areas        @> ARRAY[?]::text[]`, String(req.query.area));
      if (minSalary !== undefined) addParam(`tp.expected_salary >= ?`, minSalary);
      if (maxSalary !== undefined) addParam(`tp.expected_salary <= ?`, maxSalary);

      const whereClause = conditions.join(' AND ');

      const countResult = await pool.query(
        `SELECT COUNT(*) AS total ${TUTOR_SOURCE} WHERE ${whereClause}`,
        params,
      );
      const total = parseInt(countResult.rows[0].total, 10);

      const offset = (page - 1) * limit;
      params.push(limit, offset);
      const limitN  = params.length - 1;
      const offsetN = params.length;

      const { rows } = await pool.query(
        `SELECT ${TUTOR_SELECT} ${TUTOR_SOURCE}
         WHERE ${whereClause}
         ORDER BY tp.is_verified DESC, agg.review_count DESC, u.name
         LIMIT $${limitN} OFFSET $${offsetN}`,
        params,
      );

      return res.json({ items: rows.map(formatTutor), total });
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  '/tutors/:id',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT ${TUTOR_SELECT} ${TUTOR_SOURCE}
         WHERE u.id = $1
           AND u.role = 'tutor'
           AND tp.verification_status = 'approved'`,
        [req.params.id],
      );

      if (rows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tutor not found.'));
      }

      return res.json(formatTutor(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

const MAX_POST_SUBJECTS = 10;

function readPostSubjects(b) {
  const raw = b.subjects !== undefined && b.subjects !== null ? b.subjects : [b.subject];
  if (!Array.isArray(raw)) {
    return { error: 'subjects must be a list.' };
  }
  const subjects = [];
  for (const item of raw) {
    const name = typeof item === 'string' ? item.trim() : '';
    if (!name || name.length > 100) {
      return { error: 'At least one valid subject is required.' };
    }
    if (!subjects.includes(name)) subjects.push(name);
  }
  if (subjects.length === 0) {
    return { error: 'At least one valid subject is required.' };
  }
  if (subjects.length > MAX_POST_SUBJECTS) {
    return { error: `Choose at most ${MAX_POST_SUBJECTS} subjects.` };
  }
  return { subjects };
}

// An older app sends one "subject" text instead of the "subjects" list, and that still works.
// The form's minimum salary is stored in tuition_posts.salary and its
// description in tuition_posts.details (see migration 100).

router.post(
  '/posts',
  requireAuth,
  requireRole('student'),
  validate.body(['title', 'classLevel', 'area', 'daysPerWeek', 'minSalary', 'maxSalary', 'description']),
  async (req, res, next) => {
    const b = req.body;

    const title = typeof b.title === 'string' ? b.title.trim() : '';
    if (title.length < 5 || title.length > 120) {
      return next(createError(400, 'VALIDATION_ERROR', 'Title must be 5–120 characters.'));
    }
    const classLevel = typeof b.classLevel === 'string' ? b.classLevel.trim() : '';
    const area       = typeof b.area       === 'string' ? b.area.trim()       : '';
    const { subjects, error: subjectsError } = readPostSubjects(b);
    if (subjectsError) {
      return next(createError(400, 'VALIDATION_ERROR', subjectsError));
    }
    if (!classLevel || classLevel.length > 100) {
      return next(createError(400, 'VALIDATION_ERROR', 'Class level is required.'));
    }
    if (!area || area.length > 100) {
      return next(createError(400, 'VALIDATION_ERROR', 'Area is required.'));
    }

    const daysPerWeek = Number(b.daysPerWeek);
    if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
      return next(createError(400, 'VALIDATION_ERROR', 'Days per week must be an integer between 1 and 7.'));
    }
    const minSalary = Number(b.minSalary);
    const maxSalary = Number(b.maxSalary);
    if (!Number.isFinite(minSalary) || minSalary <= 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Minimum salary must be a positive number.'));
    }
    if (!Number.isFinite(maxSalary) || maxSalary <= 0) {
      return next(createError(400, 'VALIDATION_ERROR', 'Maximum salary must be a positive number.'));
    }
    if (maxSalary < minSalary) {
      return next(createError(400, 'VALIDATION_ERROR', 'Maximum salary must be at least the minimum salary.'));
    }
    const description = typeof b.description === 'string' ? b.description.trim() : '';
    if (description.length < 6 || description.length > 2000) {
      return next(createError(400, 'VALIDATION_ERROR', 'Description must be 6–2000 characters.'));
    }

    let numberOfStudents = null;
    if (b.numberOfStudents !== undefined && b.numberOfStudents !== null && b.numberOfStudents !== '') {
      const n = Number(b.numberOfStudents);
      if (!Number.isInteger(n) || n < 1 || n > 20) {
        return next(createError(400, 'VALIDATION_ERROR', 'Number of students must be an integer between 1 and 20.'));
      }
      numberOfStudents = n;
    }

    let tutorGender = null;
    if (b.tutorGender) {
      if (!TUTOR_GENDERS.includes(b.tutorGender)) {
        return next(createError(400, 'VALIDATION_ERROR', `tutorGender must be one of: ${TUTOR_GENDERS.join(', ')}.`));
      }
      tutorGender = b.tutorGender;
    }

    let teachingMethod = null;
    if (b.teachingMethod) {
      if (!TEACHING_METHODS.includes(b.teachingMethod)) {
        return next(createError(400, 'VALIDATION_ERROR', `teachingMethod must be one of: ${TEACHING_METHODS.join(', ')}.`));
      }
      teachingMethod = b.teachingMethod;
    }

    const preferredTime = typeof b.preferredTime === 'string' && b.preferredTime.trim()
      ? b.preferredTime.trim().slice(0, 60)
      : null;
    const division = typeof b.division === 'string' && b.division.trim() ? b.division.trim().slice(0, 60) : null;
    const district = typeof b.district === 'string' && b.district.trim() ? b.district.trim().slice(0, 60) : null;

    try {
      const { rows: inserted } = await pool.query(
        `INSERT INTO tuition_posts
           (student_id, title, subject, class_level, area, salary, days_per_week,
            details, status, number_of_students, tutor_gender, teaching_method,
            preferred_time, division, district, max_salary, subjects)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open', $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id`,
        [
          req.user.id, title, subjects[0], classLevel, area,
          minSalary, daysPerWeek, description,
          numberOfStudents, tutorGender, teachingMethod,
          preferredTime, division, district, maxSalary, subjects,
        ],
      );

      const { rows } = await pool.query(
        `${POST_SELECT} WHERE tp.id = $1`,
        [inserted[0].id],
      );

      return res.status(201).json(formatPost(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

// Declared before any /posts/:... route so the literal wins.

router.get(
  '/posts/mine',
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `${POST_SELECT}
         WHERE tp.student_id = $1
           AND tp.status <> 'removed'
         ORDER BY tp.created_at DESC, tp.id`,
        [req.user.id],
      );
      return res.json(rows.map(formatPost));
    } catch (err) {
      return next(err);
    }
  },
);

// There is no "filled" status in the database — accepting an application
// closes the post instead.

router.patch(
  '/posts/:id/status',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const status = req.body.status;
      if (status !== 'open' && status !== 'closed') {
        return next(createError(400, 'VALIDATION_ERROR', "status must be 'open' or 'closed'."));
      }

      const { rows: found } = await pool.query(
        `SELECT student_id, status FROM tuition_posts WHERE id = $1`,
        [req.params.id],
      );

      // Unknown id and someone else's post both answer 404, so students
      // cannot discover each other's post ids.
      if (found.length === 0 || found[0].student_id !== req.user.id) {
        return next(createError(404, 'NOT_FOUND', 'Tuition post not found.'));
      }

      if (found[0].status === 'removed') {
        return next(createError(409, 'CONFLICT', 'This post was removed and cannot change status.'));
      }
      if (found[0].status === status) {
        return next(createError(409, 'CONFLICT', `This post is already ${status}.`));
      }

      const { rowCount } = await pool.query(
        `UPDATE tuition_posts SET status = $1
         WHERE id = $2 AND status <> 'removed'`,
        [status, req.params.id],
      );
      if (rowCount === 0) {
        return next(createError(409, 'CONFLICT', 'This post can no longer change status.'));
      }

      const { rows } = await pool.query(
        `${POST_SELECT} WHERE tp.id = $1`,
        [req.params.id],
      );
      return res.json(formatPost(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

// Soft-delete one of MY posts by setting its status to 'removed'.
// The row stays in the database so existing applications are preserved,
// but GET /api/posts/mine never returns removed posts.

router.delete(
  '/posts/:id',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows: found } = await pool.query(
        `SELECT student_id, status FROM tuition_posts WHERE id = $1`,
        [req.params.id],
      );
      if (found.length === 0 || found[0].student_id !== req.user.id) {
        return next(createError(404, 'NOT_FOUND', 'Tuition post not found.'));
      }
      if (found[0].status === 'removed') {
        return next(createError(409, 'CONFLICT', 'This post is already deleted.'));
      }

      await pool.query(
        `UPDATE tuition_posts SET status = 'removed' WHERE id = $1`,
        [req.params.id],
      );
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  '/posts/:id/applications',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows: found } = await pool.query(
        `SELECT student_id FROM tuition_posts WHERE id = $1`,
        [req.params.id],
      );
      if (found.length === 0 || found[0].student_id !== req.user.id) {
        return next(createError(404, 'NOT_FOUND', 'Tuition post not found.'));
      }

      const { rows } = await pool.query(
        `${APP_SELECT}
         WHERE a.post_id = $1
         ORDER BY a.created_at DESC, a.id`,
        [req.params.id],
      );
      return res.json(rows.map(formatApplication));
    } catch (err) {
      return next(err);
    }
  },
);

// Accepting runs in ONE transaction and locks the rows, so two taps (or
// two students' requests) can never accept two tutors for one post.

router.patch(
  '/applications/:id/status',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    const status = req.body.status;
    if (status !== 'accepted' && status !== 'rejected') {
      return next(createError(400, 'VALIDATION_ERROR', "status must be 'accepted' or 'rejected'."));
    }

    try {
      const { rows: ctx } = await pool.query(
        `SELECT a.id AS app_id, a.status AS app_status,
                tp.id AS post_id, tp.student_id AS post_student, tp.status AS post_status
         FROM applications a
         JOIN tuition_posts tp ON tp.id = a.post_id
         WHERE a.id = $1`,
        [req.params.id],
      );

      if (ctx.length === 0 || ctx[0].post_student !== req.user.id) {
        return next(createError(404, 'NOT_FOUND', 'Application not found.'));
      }
      if (ctx[0].app_status !== 'pending') {
        return next(createError(409, 'CONFLICT', 'Only pending applications can be accepted or rejected.'));
      }

      const appId  = ctx[0].app_id;
      const postId = ctx[0].post_id;

      if (status === 'rejected') {
        const { rowCount } = await pool.query(
          `UPDATE applications SET status = 'rejected'
           WHERE id = $1 AND status = 'pending'`,
          [appId],
        );
        if (rowCount === 0) {
          return next(createError(409, 'CONFLICT', 'Only pending applications can be accepted or rejected.'));
        }
      } else {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');

          // Lock the post first: the single source of truth for "still open".
          const { rows: postRows } = await client.query(
            `SELECT status FROM tuition_posts WHERE id = $1 FOR UPDATE`,
            [postId],
          );
          if (postRows.length === 0 || postRows[0].status !== 'open') {
            await client.query('ROLLBACK');
            return next(createError(409, 'POST_CLOSED',
              'This post is no longer open; it cannot accept another tutor.'));
          }

          // Lock the application row: a second concurrent tap blocks here
          // until the first request finishes, then sees status <> 'pending'.
          const { rows: appRows } = await client.query(
            `SELECT status FROM applications WHERE id = $1 FOR UPDATE`,
            [appId],
          );
          if (appRows.length === 0 || appRows[0].status !== 'pending') {
            await client.query('ROLLBACK');
            return next(createError(409, 'CONFLICT',
              'Only pending applications can be accepted or rejected.'));
          }

          await client.query(
            `UPDATE applications SET status = 'accepted' WHERE id = $1`,
            [appId],
          );
          await client.query(
            `UPDATE tuition_posts SET status = 'closed' WHERE id = $1`,
            [postId],
          );
          await client.query(
            `UPDATE applications SET status = 'rejected'
             WHERE post_id = $1 AND status = 'pending' AND id <> $2`,
            [postId, appId],
          );

          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          return next(err);
        } finally {
          client.release();
        }
      }

      const { rows } = await pool.query(
        `${APP_SELECT} WHERE a.id = $1`,
        [appId],
      );
      return res.json(formatApplication(rows[0]));
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  '/saved-tutors',
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT ${TUTOR_SELECT}
          FROM saved_tutors st
          JOIN tutor_profiles tp ON tp.user_id = st.tutor_id
          JOIN users u           ON u.id = st.tutor_id
          LEFT JOIN LATERAL (
            SELECT COUNT(*) AS review_count, AVG(r.rating) AS avg_rating
            FROM reviews r
            WHERE r.tutor_id = st.tutor_id
          ) agg ON TRUE
         WHERE st.student_id = $1
         ORDER BY st.created_at DESC, st.tutor_id`,
        [req.user.id],
      );
      return res.json(rows.map(formatTutor));
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  '/saved-tutors',
  requireAuth,
  requireRole('student'),
  validate.body(['tutorId']),
  async (req, res, next) => {
    const tutorId = req.body.tutorId;
    if (typeof tutorId !== 'string' || !UUID_RE.test(tutorId)) {
      return next(createError(400, 'VALIDATION_ERROR', 'tutorId must be a UUID.'));
    }

    try {
      const { rows: tutorRows } = await pool.query(
        `SELECT u.id FROM users u WHERE u.id = $1 AND u.role = 'tutor'`,
        [tutorId],
      );
      if (tutorRows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tutor not found.'));
      }

      try {
        await pool.query(
          `INSERT INTO saved_tutors (student_id, tutor_id) VALUES ($1, $2)`,
          [req.user.id, tutorId],
        );
      } catch (insertErr) {
        if (insertErr.code === '23505') {
          return next(createError(409, 'ALREADY_SAVED', 'You have already saved this tutor.'));
        }
        throw insertErr;
      }

      const { rows } = await pool.query(
        `SELECT ${TUTOR_SELECT} ${TUTOR_SOURCE} WHERE u.id = $1`,
        [tutorId],
      );
      return res.status(201).json({ tutorId, tutor: formatTutor(rows[0]) });
    } catch (err) {
      return next(err);
    }
  },
);

router.delete(
  '/saved-tutors/:tutorId',
  validateId.param('tutorId'),
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rowCount } = await pool.query(
        `DELETE FROM saved_tutors WHERE student_id = $1 AND tutor_id = $2`,
        [req.user.id, req.params.tutorId],
      );
      if (rowCount === 0) {
        return next(createError(404, 'NOT_FOUND', 'Saved tutor not found.'));
      }
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  },
);

/**
 * Map one reviews row into the client shape.
 * student_id is intentionally omitted — callers only need the name.
 */
function formatReview(row) {
  return {
    id:          row.id,
    tutorId:     row.tutor_id,
    studentName: row.student_name,
    rating:      Number(row.rating),
    comment:     row.comment ?? '',
    createdAt:   toIso(row.created_at),
  };
}

router.get(
  '/tutors/:id/reviews',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows: tutorRows } = await pool.query(
        `SELECT u.id FROM users u
         JOIN tutor_profiles tp ON tp.user_id = u.id
         WHERE u.id = $1
           AND u.role = 'tutor'
           AND tp.verification_status = 'approved'`,
        [req.params.id],
      );
      if (tutorRows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tutor not found.'));
      }

      const { rows } = await pool.query(
        `SELECT r.id, r.tutor_id, r.rating, r.comment, r.created_at,
                u.name AS student_name
         FROM reviews r
         JOIN users u ON u.id = r.student_id
         WHERE r.tutor_id = $1
         ORDER BY r.created_at DESC, r.id`,
        [req.params.id],
      );

      return res.json(rows.map(formatReview));
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  '/tutors/:id/can-review',
  validateId,
  requireAuth,
  requireRole('student'),
  async (req, res, next) => {
    try {
      const { rows: appRows } = await pool.query(
        `SELECT a.id FROM applications a
         JOIN tuition_posts tp ON tp.id = a.post_id
         WHERE a.tutor_id  = $1
           AND tp.student_id = $2
           AND a.status    = 'accepted'
         LIMIT 1`,
        [req.params.id, req.user.id],
      );
      if (appRows.length === 0) {
        return res.json({ allowed: false });
      }

      const { rows: revRows } = await pool.query(
        `SELECT id FROM reviews WHERE tutor_id = $1 AND student_id = $2 LIMIT 1`,
        [req.params.id, req.user.id],
      );

      return res.json({ allowed: revRows.length === 0 });
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  '/tutors/:id/reviews',
  validateId,
  requireAuth,
  requireRole('student'),
  validate.body(['rating', 'comment']),
  async (req, res, next) => {
    const tutorId   = req.params.id;
    const studentId = req.user.id;

    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return next(createError(400, 'VALIDATION_ERROR', 'Rating must be an integer between 1 and 5.'));
    }
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
    if (comment.length < 10) {
      return next(createError(400, 'VALIDATION_ERROR', 'Comment must be at least 10 characters.'));
    }
    if (comment.length > 500) {
      return next(createError(400, 'VALIDATION_ERROR', 'Comment must be at most 500 characters.'));
    }

    try {
      const { rows: tutorRows } = await pool.query(
        `SELECT u.id FROM users u
         JOIN tutor_profiles tp ON tp.user_id = u.id
         WHERE u.id = $1
           AND u.role = 'tutor'
           AND tp.verification_status = 'approved'`,
        [tutorId],
      );
      if (tutorRows.length === 0) {
        return next(createError(404, 'NOT_FOUND', 'Tutor not found.'));
      }

      const { rows: appRows } = await pool.query(
        `SELECT a.id FROM applications a
         JOIN tuition_posts tp ON tp.id = a.post_id
         WHERE a.tutor_id   = $1
           AND tp.student_id = $2
           AND a.status     = 'accepted'
         LIMIT 1`,
        [tutorId, studentId],
      );
      if (appRows.length === 0) {
        return next(createError(403, 'FORBIDDEN',
          'You can only review a tutor who has been accepted on one of your posts.'));
      }

      let newRow;
      try {
        const { rows } = await pool.query(
          `INSERT INTO reviews (tutor_id, student_id, rating, comment)
           VALUES ($1, $2, $3, $4)
           RETURNING id, tutor_id, student_id, rating, comment, created_at`,
          [tutorId, studentId, rating, comment],
        );
        newRow = rows[0];
      } catch (insertErr) {
        if (insertErr.code === '23505') {
          return next(createError(409, 'ALREADY_REVIEWED',
            'You have already reviewed this tutor.'));
        }
        throw insertErr;
      }

      const { rows: aggRows } = await pool.query(
        `SELECT COUNT(*) AS review_count, AVG(rating) AS avg_rating
         FROM reviews WHERE tutor_id = $1`,
        [tutorId],
      );
      const reviewCount = parseInt(aggRows[0].review_count, 10);
      const avgRating   = Math.round(Number(aggRows[0].avg_rating) * 10) / 10;

      const { rows: nameRows } = await pool.query(
        `SELECT name FROM users WHERE id = $1`,
        [studentId],
      );

      return res.status(201).json({
        review: formatReview({ ...newRow, student_name: nameRows[0].name }),
        rating:      avgRating,
        reviewCount,
      });
    } catch (err) {
      return next(err);
    }
  },
);

const REPORT_REASONS = [
  'fake_profile',
  'scam_or_advance_fee',
  'inappropriate_content',
  'other',
];

function formatReport(row) {
  return {
    id:         row.id,
    targetType: row.target_type,
    targetId:   row.target_id,
    reason:     row.reason,
    details:    row.details ?? null,
    status:     row.status,
    createdAt:  toIso(row.created_at),
  };
}

router.post(
  '/reports',
  requireAuth,
  requireRole('student', 'tutor'),
  validate.body(['targetType', 'targetId', 'reason']),
  async (req, res, next) => {
    const { targetType, targetId, reason } = req.body;
    const details = typeof req.body.details === 'string' ? req.body.details.trim() : null;

    // Each role reports what it can see: students see tutors, tutors see posts.
    const isTutor = req.user.role === 'tutor';
    if (targetType !== (isTutor ? 'post' : 'user')) {
      return next(createError(400, 'VALIDATION_ERROR', isTutor
        ? 'targetType must be "post". Tutors can only report tuition posts.'
        : 'targetType must be "user". Students can only report tutors.'));
    }
    if (typeof targetId !== 'string' || !UUID_RE.test(targetId)) {
      return next(createError(400, 'VALIDATION_ERROR', 'targetId must be a UUID.'));
    }
    if (!REPORT_REASONS.includes(reason)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `reason must be one of: ${REPORT_REASONS.join(', ')}.`));
    }
    if (reason === 'other') {
      if (!details || details.length < 10) {
        return next(createError(400, 'VALIDATION_ERROR',
          'details must be at least 10 characters when reason is "other".'));
      }
    }

    try {
      const { rows: targetRows } = await pool.query(
        isTutor
          ? `SELECT id FROM tuition_posts WHERE id = $1 AND status <> 'removed'`
          : `SELECT id FROM users WHERE id = $1 AND role = 'tutor'`,
        [targetId],
      );
      if (targetRows.length === 0) {
        return next(createError(404, 'NOT_FOUND', isTutor
          ? 'Tuition post not found.'
          : 'The reported user is not a tutor.'));
      }

      let newRow;
      try {
        const { rows } = await pool.query(
          `INSERT INTO reports (reporter_id, target_type, target_id, reason, details)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, target_type, target_id, reason, details, status, created_at`,
          [req.user.id, targetType, targetId, reason, details],
        );
        newRow = rows[0];
      } catch (insertErr) {
        if (insertErr.code === '23505') {
          return next(createError(409, 'ALREADY_REPORTED',
            `You already have an open report against this ${isTutor ? 'post' : 'tutor'}.`));
        }
        throw insertErr;
      }

      return res.status(201).json(formatReport(newRow));
    } catch (err) {
      return next(err);
    }
  },
);

router.get(
  '/reports/mine',
  requireAuth,
  requireRole('student', 'tutor'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, target_type, target_id, reason, details, status, created_at
         FROM reports
         WHERE reporter_id = $1
         ORDER BY created_at DESC, id`,
        [req.user.id],
      );
      return res.json(rows.map(formatReport));
    } catch (err) {
      return next(err);
    }
  },
);

module.exports = router;
