// routes/categories.js
// GET /api/categories          — all categories, optionally filtered by ?type=subject|class_level
// GET /api/categories/:type    — shorthand for ?type=

'use strict';

const { Router } = require('express');
const pool = require('../lib/db');

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { type } = req.query;

    let query  = 'SELECT id, type, name FROM categories';
    const params = [];

    if (type) {
      query += ' WHERE type = $1';
      params.push(type);
    }

    query += ' ORDER BY type, name';

    const { rows } = await pool.query(query, params);
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
