// routes/moderator.js
// Moderator endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
//
// OWNER: Shanjidul (migrations 300-399)
//
// Full paths this file owns:
//   GET    /api/moderation/reports          list open reports
//   GET    /api/moderation/reports/:id      single report  (validateId guards :id)
//   POST   /api/moderation/reports/:id/action  act on a report
//   POST   /api/moderation/warnings         issue a warning to a user
//   GET    /api/moderation/warnings         list issued warnings
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes before param routes (/:id).
//   - Import validateId and use it before :id param handlers.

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
