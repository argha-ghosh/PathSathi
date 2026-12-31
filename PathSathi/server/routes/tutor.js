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

const VALID_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function formatProfile(row) {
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

    const rawDays = Array.isArray(availability) ? availability : [];
    const cleanDays = rawDays.filter((d) => VALID_DAYS.includes(d));
    const availabilityStr = cleanDays.join(',');

    // Derive the education string so student-facing screens keep working.
    const educationStr = `${department.trim()}, ${university.trim()} (${year.trim()})`;

    const bioStr        = typeof bio === 'string'        ? bio.trim()        : '';
    const experienceStr = typeof experience === 'string' ? experience.trim() : '';

    // If the tutor is currently rejected, saving the profile resets them to
    // pending so the moderator reviews the updated submission.
    // If already pending or approved, the status is left alone.

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: current } = await client.query(
        'SELECT verification_status FROM tutor_profiles WHERE user_id = $1',
        [req.user.id],
      );

      if (current.length === 0) {
        await client.query('ROLLBACK');
        return next(createError(404, 'NOT_FOUND', 'Tutor profile not found.'));
      }

      const currentStatus = current[0].verification_status;
      const newStatus        = currentStatus === 'rejected' ? 'pending' : currentStatus;
      const newRejection     = currentStatus === 'rejected' ? null : undefined;

      await client.query(
        'UPDATE users SET name = $1 WHERE id = $2',
        [name.trim(), req.user.id],
      );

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

router.get(
  '/posts',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    try {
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

      const conditions = [`tp.status = $1`];
      const params     = ['open'];

      function addParam(clause, value) {
        params.push(value);
        conditions.push(clause.replace('?', `$${params.length}`));
      }

      if (req.query.search && String(req.query.search).trim()) {
        const term = `%${String(req.query.search).trim()}%`;
        params.push(term);
        const n = params.length;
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

      const countResult = await pool.query(
        `SELECT COUNT(*) AS total
         FROM tuition_posts tp
         WHERE ${whereClause}`,
        params,
      );
      const total = parseInt(countResult.rows[0].total, 10);

      const offset = (page - 1) * limit;
      params.push(limit, offset);
      const limitN  = params.length - 1;
      const offsetN = params.length;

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

router.post(
  '/posts/:id/applications',
  validateId,
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const postId  = req.params.id;
    const tutorId = req.user.id;              // never trust the body for identity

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
        throw insertErr;
      }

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

router.get(
  '/applications/mine',
  requireAuth,
  requireRole('tutor'),
  async (req, res, next) => {
    const VALID_STATUSES = ['pending', 'accepted', 'rejected'];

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

// The DELETE query itself includes the ownership and status check in its
// WHERE clause.  This means the student who owns the post accepting the
// application at the exact same moment cannot race: if status is no longer
// 'pending' by the time our DELETE executes, 0 rows are affected → 409.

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

const DOC_TYPES     = ['nid', 'student_id', 'certificate'];
const MAX_DOC_BYTES = 5 * 1024 * 1024;

// multer keeps the upload in memory (req.file.buffer) so we can check its
// bytes before anything is written to disk. Only one file, at most 5 MB.
const uploadOneDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOC_BYTES, files: 1, fields: 5 },
}).single('file');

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

// The ownership and pending checks are inside the DELETE itself, so a
// moderator approving the document at the same moment cannot race us.
// If nothing was deleted, a second query tells us why (404 vs 409).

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

const MAX_PREF_SALARY = 10_000_000;   // keeps values well inside NUMERIC(10,2)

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

// Score (computed in SQL), one point each:
//   subject       – always 1 (every candidate matches a subject)
//   class level   – post's class level is in my classLevels
//   area          – post's area is in my areas
//   salary        – post's salary ≥ my minSalary
// A preference I left empty can never match, and it is not counted in
// maxScore either, so maxScore = 1 + (number of optional preferences set).
// Order: score high → low, then newest, then id (stable paging).

// The FROM / WHERE part is shared by the COUNT query and the page query,
// so both always agree on which posts count.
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

      const maxScore = 1
        + (prefs.classLevels.length > 0 ? 1 : 0)
        + (prefs.areas.length       > 0 ? 1 : 0)
        + (prefs.minSalary !== null     ? 1 : 0);

      const { rows: countRows } = await pool.query(
        `SELECT COUNT(*) AS total ${RECOMMENDATION_FROM_WHERE}`,
        [tutorId],
      );
      const total = parseInt(countRows[0].total, 10);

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

// When a student accepts my application, the student route only sets
// applications.status = 'accepted'. Migration 201 added tutor_seen_at:
//   NULL  → I have not seen this acceptance yet → show a notification
//   time  → I have seen it → no notification

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SEEN_IDS = 50;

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

// Only those ids are marked, so an acceptance that arrives a second later
// is not hidden before I see it. Only MY accepted applications change.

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
