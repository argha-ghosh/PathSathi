// routes/moderator.js
// Moderator endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
// All routes require login.
//
// OWNER: Shanjidul (migrations 300-399)
//
// Full paths this file owns:
//   GET    /api/moderation/tutors/pending              ← literal before /:id
//   PATCH  /api/moderation/tutors/:id/verification     (validateId guards :id)
//   GET    /api/moderation/reports
//   PATCH  /api/moderation/reports/:id                 (validateId guards :id)
//   GET    /api/moderation/history
//   POST   /api/moderation/warnings
//   GET    /api/moderation/users/:id/warnings          (validateId guards :id)
//   PATCH  /api/moderation/warnings/:id/revoke         (validateId guards :id)
//   GET    /api/moderation/documents
//   PATCH  /api/moderation/documents/:id               (validateId guards :id)
//
// Rules:
//   - Auth goes on each individual route, never on router.use().
//   - Declare literal routes (e.g. /history, /pending) before param routes (/:id).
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
