// routes/student.js
// Student endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
//
// OWNER: Samiul (migrations 100-199)
//
// Full paths this file owns:
//   GET    /api/tutors                   browse approved tutors (public)
//   GET    /api/tutors/:id               single tutor profile   (validateId guards :id)
//   GET    /api/posts                    list open tuition posts
//   GET    /api/posts/mine               my own posts  ← literal "mine" before /:id
//   POST   /api/posts                    create a tuition post
//   PATCH  /api/applications/:id/status  update application status (validateId guards :id)
//   GET    /api/reports                  my submitted reports
//   POST   /api/reports                  submit a report
//   GET    /api/saved-tutors             my saved tutors
//   POST   /api/saved-tutors             save a tutor
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /mine) before param routes (/:id).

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
