// routes/moderator.js
// Moderator endpoints — mounted at /api/moderation in server/index.js.
//
// OWNER: Shanjidul (migrations 300-399)
//
// Example URLs this file owns:
//   GET    /api/moderation/reports          list open reports
//   GET    /api/moderation/reports/:id      single report  (validateId guards this)
//   POST   /api/moderation/reports/:id/action
//   GET    /api/moderation/verify           tutors pending verification
//   GET    /api/moderation/verify/:id       single tutor docs
//   POST   /api/moderation/warnings         issue a warning
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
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
