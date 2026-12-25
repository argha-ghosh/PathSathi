// routes/student.js
// Student endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
// All routes require login.
//
// OWNER: Samiul (migrations 100-199)
//
// Full paths this file owns:
//   GET    /api/tutors
//   GET    /api/tutors/:id                      (validateId guards :id)
//   POST   /api/posts
//   GET    /api/posts/mine                      ← literal before /:id
//   GET    /api/posts/:id/applications          (validateId guards :id)
//   PATCH  /api/applications/:id/status         (validateId guards :id)
//   GET    /api/saved-tutors
//   POST   /api/saved-tutors
//   DELETE /api/saved-tutors/:tutorId           (validateId.param('tutorId') guards :tutorId)
//   GET    /api/tutors/:id/reviews              (validateId guards :id)
//   POST   /api/tutors/:id/reviews              (validateId guards :id)
//   POST   /api/reports
//   GET    /api/reports/mine
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /mine, /reports/mine) before param routes (/:id).
//   - Use validateId.param('tutorId') for :tutorId params.

'use strict';

const { Router } = require('express');
// const requireAuth  = require('../middleware/requireAuth');
// const requireRole  = require('../middleware/requireRole');
// const validate     = require('../middleware/validate');
// const validateId   = require('../middleware/validateId');
// const pool         = require('../lib/db');

const router = Router();

// ── Add your routes below ─────────────────────────────────────────

module.exports = router;
