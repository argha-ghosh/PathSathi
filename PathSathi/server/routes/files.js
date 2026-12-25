// routes/files.js
// GET /api/files/:token
// Serves a private file identified by a short-lived signed token.
// The token is obtained from the relevant resource endpoint (e.g. document detail).

'use strict';

const path = require('path');
const fs   = require('fs');
const { Router } = require('express');
const { resolveToken, USE_S3, UPLOADS_DIR } = require('../lib/storage');
const { createError } = require('../lib/errorHandler');

const router = Router();

router.get('/:token', async (req, res, next) => {
  const entry = resolveToken(req.params.token);

  if (!entry) {
    return next(createError(404, 'NOT_FOUND', 'File link has expired or does not exist.'));
  }

  if (USE_S3) {
    // Generate a presigned GET URL and redirect
    try {
      const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      const s3 = new S3Client({
        region: process.env.AWS_REGION || 'ap-southeast-1',
        endpoint: process.env.STORAGE_ENDPOINT,
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        },
      });
      const url = await getSignedUrl(
        s3,
        new GetObjectCommand({ Bucket: process.env.STORAGE_BUCKET, Key: entry.filePath }),
        { expiresIn: 60 },
      );
      return res.redirect(url);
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
