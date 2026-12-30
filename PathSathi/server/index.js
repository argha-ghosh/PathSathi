'use strict';

require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const { errorHandler } = require('./lib/errorHandler');

const healthRouter     = require('./routes/health');
const authRouter       = require('./routes/auth');
const categoriesRouter = require('./routes/categories');
const filesRouter      = require('./routes/files');
const studentRouter    = require('./routes/student');
const tutorRouter      = require('./routes/tutor');
const moderatorRouter  = require('./routes/moderator');
const adminRouter      = require('./routes/admin');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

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

app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found.` });
});

// Must be registered last
app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`PathSathi API listening on http://localhost:${PORT}`);
});
