// routes/moderator.js
// Moderator endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
// All routes require login and the 'moderator' role on each route.
//
// OWNER: Shanjidul (migrations 300-399)
//
// Full paths implemented (Part A — midterm API wiring):
//   GET    /api/moderation/dashboard
//   GET    /api/moderation/tutors/pending              ← literal before /:id
//   PATCH  /api/moderation/tutors/:id/verification     (validateId guards :id)
//   GET    /api/moderation/reports
//   PATCH  /api/moderation/reports/:id                 (validateId guards :id)
//   GET    /api/moderation/history
//
// Full paths implemented (Part B — new features):
//   POST   /api/moderation/warnings
//   GET    /api/moderation/users/:id/warnings          (validateId guards :id)
//   PATCH  /api/moderation/warnings/:id/revoke         (validateId guards :id)
//   GET    /api/moderation/documents
//   PATCH  /api/moderation/documents/:id               (validateId guards :id)
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /history, /pending) before param routes (/:id).
//   - Import validateId and use it before :id param handlers.

'use strict';

const { Router } = require('express');
const requireAuth = require('../middleware/requireAuth');
const requireRole = require('../middleware/requireRole');
const validateId = require('../middleware/validateId');
const pool = require('../lib/db');
const storage = require('../lib/storage');
const { createError } = require('../lib/errorHandler');

const router = Router();

// ── Constants & Helpers ───────────────────────────────────────────

const VALID_DECISIONS = ['approved', 'rejected'];
const VALID_REPORT_STATUSES = ['open', 'actioned', 'dismissed', 'escalated'];
const VALID_TARGET_TYPES = ['post', 'user'];
const VALID_REPORT_ACTIONS = ['dismiss', 'remove', 'warn', 'escalate'];
const WARNABLE_ROLES = ['student', 'tutor'];
const VALID_SEVERITIES = ['low', 'medium', 'high'];
const WARNINGS_BEFORE_ESCALATION = 3;
const VALID_DOC_STATUSES = ['pending', 'approved', 'rejected'];
const VALID_DOC_TYPES = ['nid', 'student_id', 'certificate'];
const DOC_TYPE_NAMES = { nid: 'National ID', student_id: 'Student ID', certificate: 'Certificate' };

// Same rule as middleware/validateId.js, for an id sent in the body.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MIN_NOTE_LEN = 10;
const MAX_NOTE_LEN = 500;

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function parsePositiveInt(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  const s = String(raw);
  if (!/^\d+$/.test(s)) return NaN;
  return parseInt(s, 10);
}

/**
 * Map a tutor_profiles row joined with users into camelCase JSON.
 * id is the tutor's user_id (matches :id in PATCH /tutors/:id/verification).
 */
function formatPendingTutor(row) {
  return {
    id:                 row.user_id,
    userId:             row.user_id,
    profileId:          row.profile_id,
    name:               row.name,
    email:              row.email,
    phone:              row.phone ?? null,
    accountStatus:      row.account_status,
    bio:                row.bio ?? '',
    education:          row.education ?? '',
    experience:         row.experience ?? '',
    subjects:           row.subjects ?? [],
    classLevels:        row.class_levels ?? [],
    areas:              row.areas ?? [],
    expectedSalary:     row.expected_salary !== null && row.expected_salary !== undefined
                          ? Number(row.expected_salary)
                          : null,
    availability:       row.availability ?? '',
    university:         row.university ?? null,
    department:         row.department ?? null,
    studyYear:          row.study_year ?? null,
    verificationStatus: row.verification_status,
    rejectionReason:    row.rejection_reason ?? null,
    isVerified:         Boolean(row.is_verified),
    createdAt:          toIso(row.created_at),
  };
}

/**
 * Shared SELECT for reports joined safely with LEFT JOIN so deleted posts
 * or users never cause crashes or disappear from the moderation queue.
 */
const REPORT_SELECT = `
  SELECT
    r.id,
    r.reporter_id,
    rep.name      AS reporter_name,
    r.target_type,
    r.target_id,
    r.reason,
    r.details,
    r.status,
    r.created_at,
    tp.id         AS post_exists_id,
    tp.title      AS post_title,
    tp.details    AS post_details,
    tp.status     AS post_status,
    tp.student_id AS post_owner_id,
    po.name       AS post_owner_name,
    po.role       AS post_owner_role,
    tu.id         AS target_user_exists_id,
    tu.name       AS target_user_name,
    tu.role       AS target_user_role,
    tu.status     AS target_user_status
  FROM reports r
  LEFT JOIN users rep        ON rep.id = r.reporter_id
  LEFT JOIN tuition_posts tp ON r.target_type = 'post' AND tp.id = r.target_id
  LEFT JOIN users po         ON po.id = tp.student_id
  LEFT JOIN users tu         ON r.target_type = 'user' AND tu.id = r.target_id
`;

function formatReport(row) {
  const isPost = row.target_type === 'post';
  const targetMissing = isPost ? !row.post_exists_id : !row.target_user_exists_id;

  return {
    id:               row.id,
    reporterId:       row.reporter_id,
    reporterName:     row.reporter_name ?? 'Deleted user',
    targetType:       row.target_type,
    targetId:         row.target_id,
    targetMissing,
    postTitle:        isPost ? (row.post_title ?? null) : null,
    postDetails:      isPost ? (row.post_details ?? null) : null,
    postStatus:       isPost ? (row.post_status ?? null) : null,
    targetUserId:     isPost ? (row.post_owner_id ?? null) : (row.target_user_exists_id ?? null),
    targetUserName:   isPost ? (row.post_owner_name ?? null) : (row.target_user_name ?? null),
    targetUserRole:   isPost ? (row.post_owner_role ?? null) : (row.target_user_role ?? null),
    targetUserStatus: isPost ? null : (row.target_user_status ?? null),
    reason:           row.reason,
    details:          row.details ?? '',
    status:           row.status,
    createdAt:        toIso(row.created_at),
  };
}

function formatHistoryTargetName(row) {
  if (row.target_type === 'user' || row.target_type === 'tutor') {
    return row.target_user_name ?? 'Deleted user';
  }
  if (row.target_type === 'post') {
    return row.target_post_title ?? 'Deleted post';
  }
  if (row.target_type === 'report') {
    if (!row.target_report_id) return 'Deleted report';
    if (row.target_report_type === 'post') {
      return row.target_report_post_title ?? row.target_report_reason ?? 'Deleted post';
    }
    if (row.target_report_type === 'user') {
      return row.target_report_user_name ?? row.target_report_reason ?? 'Deleted user';
    }
    return row.target_report_reason ?? 'Report';
  }
  return 'Unknown target';
}

function formatHistoryItem(row) {
  return {
    id:            row.id,
    moderatorId:   row.moderator_id,
    moderatorName: row.moderator_name ?? 'Unknown moderator',
    action:        row.action,
    targetType:    row.target_type,
    targetId:      row.target_id,
    targetName:    formatHistoryTargetName(row),
    note:          row.note ?? '',
    createdAt:     toIso(row.created_at),
  };
}

function formatWarning(row) {
  return {
    id:            row.id,
    userId:        row.user_id,
    moderatorId:   row.moderator_id,
    moderatorName: row.moderator_name ?? null,
    reason:        row.reason,
    severity:      row.severity,
    status:        row.status,
    createdAt:     toIso(row.created_at),
  };
}

async function countActiveWarnings(client, userId) {
  const { rows } = await client.query(
    `SELECT COUNT(*) AS active FROM warnings WHERE user_id = $1 AND status = 'active'`,
    [userId],
  );
  return Number(rows[0].active);
}

/**
 * Give a user one warning. Runs inside the caller's transaction and is used by
 * both POST /moderation/warnings and the "warn" action on a report.
 *
 * Strike rule: with 3 or more active warnings the user is escalated to the
 * admin automatically, unless they already have an open escalation.
 *
 * FOR UPDATE locks the user row, so if two moderators warn the same user at
 * the same moment, the second one waits and then counts correctly. Without the
 * lock both could count 3 and create two escalations.
 */
async function issueWarningInTx(client, {
  userId, moderatorId, reason, severity = 'medium', reportId = null,
}) {
  const { rows: userRows } = await client.query(
    `SELECT id, name, role
     FROM users
     WHERE id = $1
     FOR UPDATE`,
    [userId],
  );

  if (userRows.length === 0) {
    throw createError(404, 'NOT_FOUND', 'Target user no longer exists.');
  }
  if (!WARNABLE_ROLES.includes(userRows[0].role)) {
    throw createError(400, 'VALIDATION_ERROR', 'Only students and tutors can be warned.');
  }

  const { rows: inserted } = await client.query(
    `INSERT INTO warnings (user_id, moderator_id, reason, severity, status)
     VALUES ($1, $2, $3, $4, 'active')
     RETURNING id, user_id, moderator_id, reason, severity, status, created_at,
               (SELECT name FROM users WHERE id = $2) AS moderator_name`,
    [userId, moderatorId, reason, severity],
  );

  const activeWarnings = await countActiveWarnings(client, userId);

  let escalationId = null;
  if (activeWarnings >= WARNINGS_BEFORE_ESCALATION) {
    // INSERT ... SELECT ... WHERE NOT EXISTS: adds nothing if a case is open.
    const { rows: escalated } = await client.query(
      `INSERT INTO escalations (user_id, report_id, source, reason, status)
       SELECT $1, $2, 'auto', $3, 'open'
       WHERE NOT EXISTS (
         SELECT 1 FROM escalations WHERE user_id = $1 AND status = 'open'
       )
       RETURNING id`,
      [userId, reportId, `User reached ${activeWarnings} active warnings. Latest: ${reason}`],
    );
    escalationId = escalated[0]?.id ?? null;
  }

  return {
    warning: formatWarning(inserted[0]),
    activeWarnings,
    escalated: escalationId !== null,
    escalationId,
  };
}

/**
 * Map a tutor_documents row (joined with the tutor) into camelCase JSON.
 * file_path never leaves the server: the app only gets a 15-minute link.
 */
function formatReviewDocument(row) {
  return {
    id:            row.id,
    tutorId:       row.tutor_id,
    tutorName:     row.tutor_name,
    tutorEmail:    row.tutor_email,
    tutorVerified: Boolean(row.is_verified),
    docType:       row.doc_type,
    status:        row.status,
    reviewComment: row.review_comment ?? null,
    uploadedAt:    toIso(row.uploaded_at),
    fileKind:      /\.pdf$/i.test(row.file_path) ? 'pdf' : 'image',
    fileUrl:       `/api/files/${storage.createSignedLink(row.file_path)}`,
  };
}

const DOCUMENT_SELECT = `
  SELECT
    d.id, d.tutor_id, d.doc_type, d.file_path, d.status, d.review_comment, d.uploaded_at,
    u.name  AS tutor_name,
    u.email AS tutor_email,
    tp.is_verified
  FROM tutor_documents d
  JOIN users u                ON u.id = d.tutor_id
  LEFT JOIN tutor_profiles tp ON tp.user_id = d.tutor_id
`;

// ── GET /api/moderation/dashboard ─────────────────────────────────
// Returns the 7 summary counts shown on the Moderator Dashboard.

router.get(
  '/moderation/dashboard',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(`
        SELECT
          (SELECT COUNT(*) FROM tutor_profiles WHERE verification_status = 'pending')   AS pending_verifications,
          (SELECT COUNT(*) FROM tutor_profiles WHERE verification_status = 'approved')  AS approved_tutors,
          (SELECT COUNT(*) FROM tutor_documents WHERE status = 'pending')               AS pending_documents,
          (SELECT COUNT(*) FROM reports WHERE status = 'open')                          AS open_reports,
          (SELECT COUNT(*) FROM reports WHERE status <> 'open')                         AS processed_reports,
          (SELECT COUNT(*) FROM reports WHERE status = 'escalated')                     AS escalated_cases,
          (SELECT COUNT(*) FROM moderation_actions)                                     AS actions_recorded
      `);

      const r = rows[0];
      return res.json({
        pendingVerifications: Number(r.pending_verifications),
        approvedTutors:       Number(r.approved_tutors),
        pendingDocuments:     Number(r.pending_documents),
        openReports:          Number(r.open_reports),
        processedReports:     Number(r.processed_reports),
        escalatedCases:       Number(r.escalated_cases),
        actionsRecorded:      Number(r.actions_recorded),
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ── GET /api/moderation/tutors/pending ────────────────────────────
// Literal route declared before /moderation/tutors/:id/verification.
// Lists tutors waiting for verification, oldest first.

router.get(
  '/moderation/tutors/pending',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT
           tp.id AS profile_id,
           tp.user_id,
           u.name,
           u.email,
           u.phone,
           u.status AS account_status,
           u.created_at,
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
           tp.is_verified,
           tp.university,
           tp.department,
           tp.study_year
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE tp.verification_status = 'pending'
         ORDER BY u.created_at ASC, tp.user_id`,
      );

      return res.json(rows.map(formatPendingTutor));
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/moderation/tutors/:id/verification ─────────────────
// :id is the tutor's user id (tutor_profiles.user_id).
// Body: { decision: 'approved' | 'rejected', reason?: string }
//
// Rules:
//   - Only pending tutors can be decided (409 otherwise).
//   - Reject requires a reason (10–500 chars trimmed).
//   - Changes verification_status and rejection_reason ONLY — never is_verified.
//   - Writes a moderation_actions row in the same transaction.

router.patch(
  '/moderation/tutors/:id/verification',
  validateId,
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const tutorUserId = req.params.id;
    const moderatorId = req.user.id;
    const { decision, reason } = req.body ?? {};

    if (!VALID_DECISIONS.includes(decision)) {
      return next(createError(
        400,
        'VALIDATION_ERROR',
        `decision must be one of: ${VALID_DECISIONS.join(', ')}.`,
      ));
    }

    let cleanReason = '';
    if (reason !== undefined && reason !== null) {
      if (typeof reason !== 'string') {
        return next(createError(400, 'VALIDATION_ERROR', 'reason must be a string.'));
      }
      cleanReason = reason.trim();
    }

    if (decision === 'rejected') {
      if (cleanReason.length < MIN_NOTE_LEN || cleanReason.length > MAX_NOTE_LEN) {
        return next(createError(
          400,
          'VALIDATION_ERROR',
          `Rejection reason must be between ${MIN_NOTE_LEN} and ${MAX_NOTE_LEN} characters.`,
        ));
      }
    } else if (cleanReason.length > MAX_NOTE_LEN) {
      return next(createError(
        400,
        'VALIDATION_ERROR',
        `Note must be at most ${MAX_NOTE_LEN} characters.`,
      ));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: existing } = await client.query(
        `SELECT tp.user_id, tp.verification_status
         FROM tutor_profiles tp
         WHERE tp.user_id = $1
         FOR UPDATE`,
        [tutorUserId],
      );

      if (existing.length === 0) {
        await client.query('ROLLBACK');
        return next(createError(404, 'NOT_FOUND', 'Tutor profile not found.'));
      }

      if (existing[0].verification_status !== 'pending') {
        await client.query('ROLLBACK');
        return next(createError(
          409,
          'CONFLICT',
          'Only pending tutor applications can be decided.',
        ));
      }

      const rejectionReasonValue = decision === 'rejected' ? cleanReason : null;

      await client.query(
        `UPDATE tutor_profiles
         SET verification_status = $1,
             rejection_reason    = $2
         WHERE user_id = $3`,
        [decision, rejectionReasonValue, tutorUserId],
      );

      const actionName = decision === 'approved' ? 'approved_tutor' : 'rejected_tutor';
      const actionNote = cleanReason || (decision === 'approved' ? 'Approved tutor application.' : '');

      await client.query(
        `INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, note)
         VALUES ($1, $2, 'tutor', $3, $4)`,
        [moderatorId, actionName, tutorUserId, actionNote],
      );

      const { rows: updated } = await client.query(
        `SELECT
           tp.id AS profile_id,
           tp.user_id,
           u.name,
           u.email,
           u.phone,
           u.status AS account_status,
           u.created_at,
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
           tp.is_verified,
           tp.university,
           tp.department,
           tp.study_year
         FROM tutor_profiles tp
         JOIN users u ON u.id = tp.user_id
         WHERE tp.user_id = $1`,
        [tutorUserId],
      );

      await client.query('COMMIT');
      return res.json(formatPendingTutor(updated[0]));
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

// ── GET /api/moderation/reports ───────────────────────────────────
// Optional query filters: status, targetType.
// Uses LEFT JOINs so deleted posts/users never crash the response.

router.get(
  '/moderation/reports',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const conditions = [];
    const params = [];

    if (req.query.status !== undefined && req.query.status !== '') {
      const status = String(req.query.status);
      if (!VALID_REPORT_STATUSES.includes(status)) {
        return next(createError(
          400,
          'VALIDATION_ERROR',
          `status must be one of: ${VALID_REPORT_STATUSES.join(', ')}.`,
        ));
      }
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }

    if (req.query.targetType !== undefined && req.query.targetType !== '') {
      const targetType = String(req.query.targetType);
      if (!VALID_TARGET_TYPES.includes(targetType)) {
        return next(createError(
          400,
          'VALIDATION_ERROR',
          `targetType must be one of: ${VALID_TARGET_TYPES.join(', ')}.`,
        ));
      }
      params.push(targetType);
      conditions.push(`r.target_type = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    try {
      const { rows } = await pool.query(
        `${REPORT_SELECT}
         ${whereClause}
         ORDER BY r.created_at DESC, r.id DESC`,
        params,
      );

      return res.json(rows.map(formatReport));
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/moderation/reports/:id ─────────────────────────────
// Body: { action: 'dismiss' | 'remove' | 'warn' | 'escalate', note?: string }
//
// Rules:
//   - Only open reports can be decided (409 otherwise).
//   - note is required (10–500 chars) for 'warn' and 'escalate'; optional (≤500) for 'dismiss' and 'remove'.
//   - remove: only for posts (400 for user reports); sets post status to 'removed'.
//   - warn: inserts a warning for the reported user or post owner (the 3rd
//     active warning also escalates the user — see issueWarningInTx).
//   - escalate: inserts an escalations row with source = 'moderator'.
//   - Report status becomes 'dismissed', 'actioned' (remove/warn), or 'escalated'.
//   - Writes a moderation_actions row in the same transaction.

router.patch(
  '/moderation/reports/:id',
  validateId,
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const reportId = req.params.id;
    const moderatorId = req.user.id;
    const { action, note } = req.body ?? {};

    if (!VALID_REPORT_ACTIONS.includes(action)) {
      return next(createError(
        400,
        'VALIDATION_ERROR',
        `action must be one of: ${VALID_REPORT_ACTIONS.join(', ')}.`,
      ));
    }

    let cleanNote = '';
    if (note !== undefined && note !== null) {
      if (typeof note !== 'string') {
        return next(createError(400, 'VALIDATION_ERROR', 'note must be a string.'));
      }
      cleanNote = note.trim();
    }

    if (action === 'warn' || action === 'escalate') {
      if (cleanNote.length < MIN_NOTE_LEN || cleanNote.length > MAX_NOTE_LEN) {
        return next(createError(
          400,
          'VALIDATION_ERROR',
          `Note must be between ${MIN_NOTE_LEN} and ${MAX_NOTE_LEN} characters.`,
        ));
      }
    } else if (cleanNote.length > MAX_NOTE_LEN) {
      return next(createError(
        400,
        'VALIDATION_ERROR',
        `Note must be at most ${MAX_NOTE_LEN} characters.`,
      ));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: existing } = await client.query(
        `SELECT id, target_type, target_id, status
         FROM reports
         WHERE id = $1
         FOR UPDATE`,
        [reportId],
      );

      if (existing.length === 0) {
        await client.query('ROLLBACK');
        return next(createError(404, 'NOT_FOUND', 'Report not found.'));
      }

      const report = existing[0];
      if (report.status !== 'open') {
        await client.query('ROLLBACK');
        return next(createError(
          409,
          'CONFLICT',
          'Only open reports can be processed.',
        ));
      }

      let nextStatus;
      let actionName;
      let defaultNote;
      let extra = {};

      if (action === 'dismiss') {
        nextStatus = 'dismissed';
        actionName = 'dismissed_report';
        defaultNote = 'Dismissed report.';
      } else if (action === 'remove') {
        if (report.target_type !== 'post') {
          await client.query('ROLLBACK');
          return next(createError(
            400,
            'VALIDATION_ERROR',
            'Only post reports can remove content.',
          ));
        }
        const { rowCount } = await client.query(
          `UPDATE tuition_posts
           SET status = 'removed'
           WHERE id = $1`,
          [report.target_id],
        );
        if (rowCount === 0) {
          await client.query('ROLLBACK');
          return next(createError(404, 'NOT_FOUND', 'The reported post no longer exists.'));
        }
        nextStatus = 'actioned';
        actionName = 'removed_post';
        defaultNote = 'Removed reported tuition post.';
      } else if (action === 'warn') {
        let targetUserId;
        if (report.target_type === 'user') {
          targetUserId = report.target_id;
        } else {
          const { rows: postRows } = await client.query(
            `SELECT student_id FROM tuition_posts WHERE id = $1`,
            [report.target_id],
          );
          if (postRows.length === 0) {
            await client.query('ROLLBACK');
            return next(createError(404, 'NOT_FOUND', 'The reported post no longer exists.'));
          }
          targetUserId = postRows[0].student_id;
        }

        const warnResult = await issueWarningInTx(client, {
          userId: targetUserId,
          moderatorId,
          reason: cleanNote,
          severity: 'medium',
          reportId: report.id,
        });

        extra = warnResult;
        nextStatus = 'actioned';
        actionName = 'warned_user';
        defaultNote = cleanNote;
      } else if (action === 'escalate') {
        let targetUserId;
        if (report.target_type === 'user') {
          targetUserId = report.target_id;
        } else {
          const { rows: postRows } = await client.query(
            `SELECT student_id FROM tuition_posts WHERE id = $1`,
            [report.target_id],
          );
          if (postRows.length === 0) {
            await client.query('ROLLBACK');
            return next(createError(404, 'NOT_FOUND', 'The reported post no longer exists.'));
          }
          targetUserId = postRows[0].student_id;
        }

        const { rows: userRows } = await client.query(
          `SELECT id FROM users WHERE id = $1`,
          [targetUserId],
        );
        if (userRows.length === 0) {
          await client.query('ROLLBACK');
          return next(createError(404, 'NOT_FOUND', 'Target user no longer exists.'));
        }

        const { rows: escRows } = await client.query(
          `INSERT INTO escalations (user_id, report_id, source, reason, status)
           VALUES ($1, $2, 'moderator', $3, 'open')
           RETURNING id, user_id, report_id, source, reason, status, created_at`,
          [targetUserId, report.id, cleanNote],
        );

        const esc = escRows[0];
        extra = {
          escalation: {
            id:        esc.id,
            userId:    esc.user_id,
            reportId:  esc.report_id,
            source:    esc.source,
            reason:    esc.reason,
            status:    esc.status,
            createdAt: toIso(esc.created_at),
          },
        };
        nextStatus = 'escalated';
        actionName = 'escalated_report';
        defaultNote = cleanNote;
      }

      await client.query(
        `UPDATE reports
         SET status = $1
         WHERE id = $2`,
        [nextStatus, reportId],
      );

      await client.query(
        `INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, note)
         VALUES ($1, $2, 'report', $3, $4)`,
        [moderatorId, actionName, reportId, cleanNote || defaultNote],
      );

      const { rows: updated } = await client.query(
        `${REPORT_SELECT}
         WHERE r.id = $1`,
        [reportId],
      );

      await client.query('COMMIT');
      return res.json({
        report: formatReport(updated[0]),
        action: actionName,
        ...extra,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

// ── GET /api/moderation/history ───────────────────────────────────
// Lists moderation_actions newest first with paging and joined names.
// Query params: page (default 1), limit (default 20, max 50).

router.get(
  '/moderation/history',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const page = parsePositiveInt(req.query.page, 1);
    const limit = parsePositiveInt(req.query.limit, 20);

    if (!Number.isFinite(page) || page < 1) {
      return next(createError(400, 'VALIDATION_ERROR', 'page must be a positive integer.'));
    }
    if (!Number.isFinite(limit) || limit < 1 || limit > 50) {
      return next(createError(400, 'VALIDATION_ERROR', 'limit must be between 1 and 50.'));
    }

    const offset = (page - 1) * limit;

    try {
      const countRes = await pool.query('SELECT COUNT(*) AS total FROM moderation_actions');
      const total = parseInt(countRes.rows[0].total, 10);

      const { rows } = await pool.query(
        `SELECT
           ma.id,
           ma.moderator_id,
           mod_u.name  AS moderator_name,
           ma.action,
           ma.target_type,
           ma.target_id,
           ma.note,
           ma.created_at,
           tu.name     AS target_user_name,
           tp.title    AS target_post_title,
           r.id        AS target_report_id,
           r.reason    AS target_report_reason,
           r.target_type AS target_report_type,
           rtp.title   AS target_report_post_title,
           rtu.name    AS target_report_user_name
         FROM moderation_actions ma
         LEFT JOIN users mod_u       ON mod_u.id = ma.moderator_id
         LEFT JOIN users tu          ON ma.target_type IN ('user', 'tutor') AND tu.id = ma.target_id
         LEFT JOIN tuition_posts tp  ON ma.target_type = 'post' AND tp.id = ma.target_id
         LEFT JOIN reports r         ON ma.target_type = 'report' AND r.id = ma.target_id
         LEFT JOIN tuition_posts rtp ON r.target_type = 'post' AND rtp.id = r.target_id
         LEFT JOIN users rtu         ON r.target_type = 'user' AND rtu.id = r.target_id
         ORDER BY ma.created_at DESC, ma.id DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset],
      );

      return res.json({
        items: rows.map(formatHistoryItem),
        total,
        page,
        limit,
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ══════════════════════════════════════════════════════════════════
// Warning (strike) system (N1)
// ══════════════════════════════════════════════════════════════════

// ── POST /api/moderation/warnings ─────────────────────────────────
// Body: { userId, reason (10–500 chars), severity: 'low' | 'medium' | 'high' }
// 201 { warning, activeWarnings, escalated, escalationId }
// 400 bad input · 404 user not found

router.post(
  '/moderation/warnings',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const { userId, reason, severity } = req.body ?? {};

    if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
      return next(createError(400, 'VALIDATION_ERROR', 'userId must be a valid user id.'));
    }
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (cleanReason.length < MIN_NOTE_LEN || cleanReason.length > MAX_NOTE_LEN) {
      return next(createError(400, 'VALIDATION_ERROR',
        `reason must be between ${MIN_NOTE_LEN} and ${MAX_NOTE_LEN} characters.`));
    }
    if (!VALID_SEVERITIES.includes(severity)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `severity must be one of: ${VALID_SEVERITIES.join(', ')}.`));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const result = await issueWarningInTx(client, {
        userId,
        moderatorId: req.user.id,
        reason: cleanReason,
        severity,
      });

      await client.query(
        `INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, note)
         VALUES ($1, 'warned_user', 'user', $2, $3)`,
        [req.user.id, userId, cleanReason],
      );

      await client.query('COMMIT');
      return res.status(201).json(result);
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

// ── GET /api/moderation/users/:id/warnings ────────────────────────
// Full warning history of one student or tutor, newest first.
// 200 { user, warnings, activeCount, hasOpenEscalation }

router.get(
  '/moderation/users/:id/warnings',
  validateId,
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    try {
      const { rows: users } = await pool.query(
        `SELECT u.id, u.name, u.email, u.role, u.status,
                EXISTS (
                  SELECT 1 FROM escalations e WHERE e.user_id = u.id AND e.status = 'open'
                ) AS has_open_escalation
         FROM users u
         WHERE u.id = $1`,
        [req.params.id],
      );
      // Moderators and admins can't be warned, so they have no warning page.
      if (users.length === 0 || !WARNABLE_ROLES.includes(users[0].role)) {
        return next(createError(404, 'NOT_FOUND', 'Student or tutor not found.'));
      }

      const { rows } = await pool.query(
        `SELECT w.id, w.user_id, w.moderator_id, m.name AS moderator_name,
                w.reason, w.severity, w.status, w.created_at
         FROM warnings w
         LEFT JOIN users m ON m.id = w.moderator_id
         WHERE w.user_id = $1
         ORDER BY w.created_at DESC, w.id`,
        [req.params.id],
      );

      const u = users[0];
      return res.json({
        user: { id: u.id, name: u.name, email: u.email, role: u.role, status: u.status },
        warnings: rows.map(formatWarning),
        activeCount: rows.filter((w) => w.status === 'active').length,
        hasOpenEscalation: Boolean(u.has_open_escalation),
      });
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/moderation/warnings/:id/revoke ─────────────────────
// A revoked warning stays in the history but no longer counts as a strike.
// 200 { warning, activeWarnings } · 404 not found · 409 already revoked

router.patch(
  '/moderation/warnings/:id/revoke',
  validateId,
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // The status check is inside the UPDATE, so two taps can't both succeed.
      const { rows: updated } = await client.query(
        `UPDATE warnings
         SET status = 'revoked'
         WHERE id = $1 AND status = 'active'
         RETURNING id, user_id, moderator_id, reason, severity, status, created_at,
                   (SELECT name FROM users WHERE id = warnings.moderator_id) AS moderator_name`,
        [req.params.id],
      );

      if (updated.length === 0) {
        const { rows: found } = await client.query(
          'SELECT id FROM warnings WHERE id = $1',
          [req.params.id],
        );
        await client.query('ROLLBACK');
        return next(found.length === 0
          ? createError(404, 'NOT_FOUND', 'Warning not found.')
          : createError(409, 'CONFLICT', 'This warning has already been revoked.'));
      }

      const warning = updated[0];
      await client.query(
        `INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, note)
         VALUES ($1, 'revoked_warning', 'user', $2, $3)`,
        [req.user.id, warning.user_id, `Revoked warning: ${warning.reason}`],
      );
      const activeWarnings = await countActiveWarnings(client, warning.user_id);

      await client.query('COMMIT');
      return res.json({ warning: formatWarning(warning), activeWarnings });
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

// ══════════════════════════════════════════════════════════════════
// Document verification review (N2)
// ══════════════════════════════════════════════════════════════════

// ── GET /api/moderation/documents ─────────────────────────────────
// Query: status (default pending), docType (optional). Oldest first, so the
// tutor who has waited longest is reviewed first.

router.get(
  '/moderation/documents',
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const status = req.query.status ? String(req.query.status) : 'pending';
    const docType = req.query.docType ? String(req.query.docType) : null;

    if (!VALID_DOC_STATUSES.includes(status)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `status must be one of: ${VALID_DOC_STATUSES.join(', ')}.`));
    }
    if (docType && !VALID_DOC_TYPES.includes(docType)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `docType must be one of: ${VALID_DOC_TYPES.join(', ')}.`));
    }

    try {
      const { rows } = await pool.query(
        `${DOCUMENT_SELECT}
         WHERE d.status = $1
           AND ($2::text IS NULL OR d.doc_type = $2)
         ORDER BY d.uploaded_at ASC, d.id`,
        [status, docType],
      );
      return res.json(rows.map(formatReviewDocument));
    } catch (err) {
      return next(err);
    }
  },
);

// ── PATCH /api/moderation/documents/:id ───────────────────────────
// Body: { decision: 'approved' | 'rejected', comment?: string }
//   - Reject needs a comment (10–500 chars); approve does not.
//   - Only pending documents can be decided (409 otherwise).
//   - One approved ID (nid or student_id) + one approved certificate
//     → tutor_profiles.is_verified becomes true in the same transaction.
// 200 { document, tutorVerified }

router.patch(
  '/moderation/documents/:id',
  validateId,
  requireAuth,
  requireRole('moderator'),
  async (req, res, next) => {
    const { decision, comment } = req.body ?? {};

    if (!VALID_DECISIONS.includes(decision)) {
      return next(createError(400, 'VALIDATION_ERROR',
        `decision must be one of: ${VALID_DECISIONS.join(', ')}.`));
    }
    if (comment !== undefined && comment !== null && typeof comment !== 'string') {
      return next(createError(400, 'VALIDATION_ERROR', 'comment must be a string.'));
    }
    const cleanComment = (comment ?? '').trim();
    if (decision === 'rejected' && cleanComment.length < MIN_NOTE_LEN) {
      return next(createError(400, 'VALIDATION_ERROR',
        `A comment of at least ${MIN_NOTE_LEN} characters is required to reject a document.`));
    }
    if (cleanComment.length > MAX_NOTE_LEN) {
      return next(createError(400, 'VALIDATION_ERROR',
        `Comment must be at most ${MAX_NOTE_LEN} characters.`));
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Lock the tutor's profile first. If the ID and the certificate are
      // approved at the same moment, the second approval waits and sees the first.
      await client.query(
        `SELECT tp.id
         FROM tutor_profiles tp
         JOIN tutor_documents d ON d.tutor_id = tp.user_id
         WHERE d.id = $1
         FOR UPDATE OF tp`,
        [req.params.id],
      );

      const { rows: updated } = await client.query(
        `UPDATE tutor_documents
         SET status = $2, review_comment = $3, reviewed_by = $4
         WHERE id = $1 AND status = 'pending'
         RETURNING tutor_id, doc_type`,
        [req.params.id, decision, cleanComment || null, req.user.id],
      );

      if (updated.length === 0) {
        const { rows: found } = await client.query(
          'SELECT id FROM tutor_documents WHERE id = $1',
          [req.params.id],
        );
        await client.query('ROLLBACK');
        return next(found.length === 0
          ? createError(404, 'NOT_FOUND', 'Document not found. The tutor may have deleted it.')
          : createError(409, 'CONFLICT', 'This document has already been reviewed.'));
      }

      const { tutor_id: tutorId, doc_type: docType } = updated[0];

      if (decision === 'approved') {
        await client.query(
          `UPDATE tutor_profiles
           SET is_verified = TRUE
           WHERE user_id = $1
             AND EXISTS (SELECT 1 FROM tutor_documents
                         WHERE tutor_id = $1 AND status = 'approved'
                           AND doc_type IN ('nid', 'student_id'))
             AND EXISTS (SELECT 1 FROM tutor_documents
                         WHERE tutor_id = $1 AND status = 'approved'
                           AND doc_type = 'certificate')`,
          [tutorId],
        );
      }

      const typeName = DOC_TYPE_NAMES[docType];
      await client.query(
        `INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, note)
         VALUES ($1, $2, 'tutor', $3, $4)`,
        [
          req.user.id,
          decision === 'approved' ? 'approved_document' : 'rejected_document',
          tutorId,
          cleanComment ? `${typeName}: ${cleanComment}` : typeName,
        ],
      );

      const { rows } = await client.query(`${DOCUMENT_SELECT} WHERE d.id = $1`, [req.params.id]);

      await client.query('COMMIT');
      return res.json({
        document: formatReviewDocument(rows[0]),
        tutorVerified: Boolean(rows[0].is_verified),
      });
    } catch (err) {
      await client.query('ROLLBACK');
      return next(err);
    } finally {
      client.release();
    }
  },
);

module.exports = router;
