// lib/storage.js
// File storage abstraction.
//
// Development (default): files are saved under server/uploads/ on disk.
//   The directory is private (not served statically).
//   Access is only possible through GET /api/files/:token.
//
// Production: when STORAGE_BUCKET and STORAGE_ENDPOINT are set in .env,
//   files are stored in an S3-compatible bucket (AWS S3, Cloudflare R2, etc.).
//   The token still goes through the same route so URLs don't change.

'use strict';

const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');

// Signed-link store: token → { filePath, expiresAt }
// In production you'd use Redis or sign the path with HMAC instead.
const TOKEN_STORE = new Map();
const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

const USE_S3 = !!(process.env.STORAGE_BUCKET && process.env.STORAGE_ENDPOINT);

const UPLOADS_DIR = path.join(__dirname, '../uploads');
if (!USE_S3) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// ── save ─────────────────────────────────────────────────────────
/**
 * Save a file buffer/stream to storage.
 * @param {Buffer} buffer     File contents
 * @param {string} filename   Desired filename (will be namespaced with a random prefix)
 * @returns {Promise<string>} Stored path / key (opaque — pass to remove/createLink)
 */
async function save(buffer, filename) {
  const prefix = crypto.randomBytes(8).toString('hex');
  const safeName = `${prefix}_${path.basename(filename)}`;

  if (USE_S3) {
    // Lazy-load AWS SDK so the server starts without it in dev
    const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
    const s3 = new S3Client({
      region: process.env.AWS_REGION || 'ap-southeast-1',
      endpoint: process.env.STORAGE_ENDPOINT,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
    await s3.send(new PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET,
      Key: safeName,
      Body: buffer,
    }));
    return safeName; // S3 key
  }

  // Local disk
  const dest = path.join(UPLOADS_DIR, safeName);
  fs.writeFileSync(dest, buffer);
  return `uploads/${safeName}`; // relative path stored in DB
}

// ── remove ───────────────────────────────────────────────────────
/**
 * Delete a previously saved file.
 * @param {string} storedPath  Value returned by save()
 */
async function remove(storedPath) {
  if (USE_S3) {
    const { S3Client, DeleteObjectCommand } = require('@aws-sdk/client-s3');
    const s3 = new S3Client({
      region: process.env.AWS_REGION || 'ap-southeast-1',
      endpoint: process.env.STORAGE_ENDPOINT,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
    await s3.send(new DeleteObjectCommand({
      Bucket: process.env.STORAGE_BUCKET,
      Key: storedPath,
    }));
    return;
  }

  const fullPath = path.join(__dirname, '..', storedPath);
  if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
}

// ── createSignedLink ─────────────────────────────────────────────
/**
 * Create a short-lived token that lets anyone download the file for TTL_MS.
 * @param {string} storedPath  Value returned by save()
 * @returns {string}           Opaque token for GET /api/files/:token
 */
function createSignedLink(storedPath) {
  const token = crypto.randomBytes(24).toString('hex');
  TOKEN_STORE.set(token, {
    filePath: storedPath,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });

  // Auto-clean expired tokens lazily
  setTimeout(() => TOKEN_STORE.delete(token), TOKEN_TTL_MS + 1000);

  return token;
}

// ── resolveToken ─────────────────────────────────────────────────
/**
 * Resolve a token to a stored path, or null if expired/unknown.
 * @param {string} token
 * @returns {{ filePath: string } | null}
 */
function resolveToken(token) {
  const entry = TOKEN_STORE.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    TOKEN_STORE.delete(token);
    return null;
  }
  return entry;
}

module.exports = { save, remove, createSignedLink, resolveToken, USE_S3, UPLOADS_DIR };
