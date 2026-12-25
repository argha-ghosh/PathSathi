// routes/tutor.js
// Tutor endpoints — mounted at /api/tutors in server/index.js.
//
// OWNER: Argha (migrations 200-299)
//
// Example URLs this file owns:
//   GET    /api/tutors             browse approved tutors (public)
//   GET    /api/tutors/me          my own profile         ← literal "me", not :id
//   PUT    /api/tutors/me          update my profile
//   GET    /api/tutors/:id         single tutor profile   (validateId guards this)
//   GET    /api/tutors/board       open tuition posts for tutors to browse
//   POST   /api/tutors/apply/:id   apply to a post        (validateId guards :id)
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /me, /board) before param routes (/:id).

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
