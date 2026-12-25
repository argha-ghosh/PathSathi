// routes/admin.js
// Admin endpoints — router mounted at /api in server/index.js.
// This file writes the full path for every route it owns.
// All routes require login (except GET /api/announcements).
//
// OWNER: Safin (migrations 400-499)
//
// Full paths this file owns:
//   GET    /api/admin/stats
//   GET    /api/admin/users
//   GET    /api/admin/users/:id                  (validateId guards :id)
//   PATCH  /api/admin/users/:id/status           (validateId guards :id)
//   GET    /api/admin/moderators
//   POST   /api/admin/moderators
//   DELETE /api/admin/moderators/:id             (validateId guards :id)
//   POST   /api/admin/categories
//   PATCH  /api/admin/categories/:id             (validateId guards :id)
//   DELETE /api/admin/categories/:id             (validateId guards :id)
//   GET    /api/admin/escalations
//   GET    /api/admin/escalations/:id            (validateId guards :id)
//   PATCH  /api/admin/escalations/:id            (validateId guards :id)
//   GET    /api/admin/announcements
//   POST   /api/admin/announcements
//   DELETE /api/admin/announcements/:id          (validateId guards :id)
//   GET    /api/announcements                    public — no auth required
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
