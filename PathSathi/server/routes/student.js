// routes/student.js
// All student-only endpoints live here.
// Mounted at /api/student in index.js.
//
// OWNER: Samiul (migrations 100-199, routes in this file)
//
// Auth goes on each individual route — never on router.use().
// Example pattern:
//   router.get('/my-posts', requireAuth, requireRole('student'), async (req, res, next) => { ... });

'use strict';

const { Router } = require('express');
// const requireAuth = require('../middleware/requireAuth');
// const requireRole = require('../middleware/requireRole');
// const validate    = require('../middleware/validate');
// const pool        = require('../lib/db');

const router = Router();

// ── Placeholder ───────────────────────────────────────────────────
// Remove this route once you add real endpoints.
router.get('/ping', (req, res) => {
  res.json({ message: 'student router is mounted' });
});

// ── Add your routes below ─────────────────────────────────────────

module.exports = router;
