// routes/moderator.js
// All moderator-only endpoints live here.
// Mounted at /api/moderator in index.js.
//
// OWNER: Shanjidul (migrations 300-399, routes in this file)
//
// Auth goes on each individual route — never on router.use().

'use strict';

const { Router } = require('express');
// const requireAuth = require('../middleware/requireAuth');
// const requireRole = require('../middleware/requireRole');
// const validate    = require('../middleware/validate');
// const pool        = require('../lib/db');

const router = Router();

// ── Placeholder ───────────────────────────────────────────────────
router.get('/ping', (req, res) => {
  res.json({ message: 'moderator router is mounted' });
});

// ── Add your routes below ─────────────────────────────────────────

module.exports = router;
