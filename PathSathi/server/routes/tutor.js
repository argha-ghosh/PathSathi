// routes/tutor.js
// Tutor endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
//
// OWNER: Argha (migrations 200-299)
//
// Full paths this file owns:
//   GET    /api/tutors/me/profile      my own tutor profile   ← literal before /:id
//   PUT    /api/tutors/me/profile      update my tutor profile
//   POST   /api/tutors/me/documents    upload verification documents
//   GET    /api/posts                  board of open tuition posts for tutors to browse
//   GET    /api/posts/:id              single post detail     (validateId guards :id)
//   POST   /api/posts/:id/apply        apply to a post        (validateId guards :id)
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
