// routes/admin.js
// Admin endpoints — mounted at /api/admin in server/index.js.
//
// OWNER: Safin (migrations 400-499)
//
// Example URLs this file owns:
//   GET    /api/admin/stats               platform statistics
//   GET    /api/admin/users               list all users
//   PATCH  /api/admin/users/:id/status    ban / suspend a user  (validateId guards :id)
//   GET    /api/admin/announcements       list announcements
//   POST   /api/admin/announcements       create announcement
//   DELETE /api/admin/announcements/:id   (validateId guards :id)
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
