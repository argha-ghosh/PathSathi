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
//   GET    /api/tutors/me/documents
//   POST   /api/tutors/me/documents
//   DELETE /api/tutors/me/documents/:id           (validateId guards :id)
//   GET    /api/tutors/me/preferences
//   PUT    /api/tutors/me/preferences
//   GET    /api/tutors/me/recommendations
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /me/profile) before param routes (/:id).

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
