// index.js
// PathSathi API server entry point.
//
// Every member router is mounted at /api.
// Each member writes the full path in their own file.
//
// Route ownership:
//   /api/health        — liveness check (this file)
//   /api/auth          — register, login, me (routes/auth.js)
//   /api/categories    — subjects and class levels (routes/categories.js)
//   /api/files         — private file download via signed token (routes/files.js)
//
//   student.js   (Samiul, migrations 100-199):
//     /api/tutors, /api/tutors/:id, /api/posts, /api/posts/mine,
//     /api/applications/:id/status, /api/reports, /api/saved-tutors
//
//   tutor.js     (Argha, migrations 200-299):
//     /api/tutors/me/profile, /api/tutors/me/documents,
//     /api/posts, /api/posts/:id
//
//   moderator.js (Shanjidul, migrations 300-399):
//     /api/moderation/reports, /api/moderation/warnings
//
//   admin.js     (Safin, migrations 400-499):
//     /api/admin/stats, /api/admin/users, /api/announcements

'use strict';

require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const { errorHandler } = require('./lib/errorHandler');

// ── Route modules ────────────────────────────────────────────────
const healthRouter     = require('./routes/health');
const authRouter       = require('./routes/auth');
const categoriesRouter = require('./routes/categories');
const filesRouter      = require('./routes/files');
const studentRouter    = require('./routes/student');
const tutorRouter      = require('./routes/tutor');
const moderatorRouter  = require('./routes/moderator');
const adminRouter      = require('./routes/admin');

const app = express();

// ── Global middleware ────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── Mount routes ─────────────────────────────────────────────────
app.use('/api',            healthRouter);
app.use('/api/auth',       authRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/files',      filesRouter);
// Each role router defines its own full path segments (e.g. /posts, /tutors)
// and uses requireAuth + requireRole per route, so mounting all at /api is safe.
app.use('/api',            studentRouter);
app.use('/api',            tutorRouter);
app.use('/api',            moderatorRouter);
app.use('/api',            adminRouter);

// ── 404 for unmatched routes ─────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found.` });
});

// ── Central error handler (must be last) ─────────────────────────
app.use(errorHandler);

// ── Start ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`PathSathi API listening on http://localhost:${PORT}`);
});
