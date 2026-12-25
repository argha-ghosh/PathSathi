// routes/health.js
// GET /api/health — simple liveness check with DB ping.

'use strict';

const { Router } = require('express');
const pool = require('../lib/db');

const router = Router();

router.get('/health', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT NOW() AS now');
    res.json({ status: 'ok', db: 'connected', time: rows[0].now });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
