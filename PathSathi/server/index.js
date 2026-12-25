// index.js
// PathSathi API server entry point.
//
// Route ownership and URL prefixes:
//   /api/health        — liveness check
//   /api/auth          — register, login, me
//   /api/categories    — subjects and class levels
//   /api/files         — private file download via signed token
//   /api/posts         — student: tuition post CRUD            (Samiul, migrations 100-199)
//   /api/tutors        — tutor: profile, board, applications   (Argha,  migrations 200-299)
//   /api/moderation    — moderator: reports, verify, warnings  (Shanjidul, migrations 300-399)
//   /api/admin         — admin: users, stats, announcements    (Safin,  migrations 400-499)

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
app.use('/api',             healthRouter);
app.use('/api/auth',        authRouter);
app.use('/api/categories',  categoriesRouter);
app.use('/api/files',       filesRouter);
app.use('/api/posts',       studentRouter);
app.use('/api/tutors',      tutorRouter);
app.use('/api/moderation',  moderatorRouter);
app.use('/api/admin',       adminRouter);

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
