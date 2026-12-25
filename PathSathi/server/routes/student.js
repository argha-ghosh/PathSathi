// routes/student.js
// Student endpoints — mounted at /api/posts in server/index.js.
//
// OWNER: Samiul (migrations 100-199)
//
// Example URLs this file owns:
//   POST   /api/posts              create a tuition post
//   GET    /api/posts/mine         my own posts  ← use literal "mine", not :id
//   GET    /api/posts/:id          single post   (validateId guards this)
//   PATCH  /api/posts/:id/close    close a post
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Import validateId and place it before any :id param handler so that
//     /api/posts/mine is never accidentally matched as an id.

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
