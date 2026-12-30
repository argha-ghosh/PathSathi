// routes/files.js
// GET /api/files/:token
// Serves a private file identified by a short-lived signed token.
// The token is obtained from the relevant resource endpoint (e.g. document detail).

'use strict';

const path = require('path');
const fs   = require('fs');
const { Router } = require('express');
const { resolveToken, createCloudUrl, isSampleFile, USE_S3 } = require('../lib/storage');
const { createError } = require('../lib/errorHandler');

const router = Router();

router.get('/:token', async (req, res, next) => {
  const entry = resolveToken(req.params.token);

  if (!entry) {
    return next(createError(404, 'NOT_FOUND', 'File link has expired or does not exist.'));
  }

  if (USE_S3 && !isSampleFile(entry.filePath)) {
    // Send the phone to a short-lived cloud URL
    try {
      return res.redirect(await createCloudUrl(entry.filePath));
    } catch (err) {
      return next(err);
    }
  }

  // Local disk
  const fullPath = path.join(__dirname, '..', entry.filePath);

  if (!fs.existsSync(fullPath)) {
    return next(createError(404, 'NOT_FOUND', 'File not found on disk.'));
  }

  return res.sendFile(fullPath);
});

module.exports = router;
