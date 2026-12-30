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

// ── S3 helpers ───────────────────────────────────────────────────
// One client for save, remove and signed links. The SDK is loaded only when
// cloud storage is switched on, so local development starts faster.
let s3Client = null;
function getS3() {
  const sdk = require('@aws-sdk/client-s3');
  if (!s3Client) {
    s3Client = new sdk.S3Client({
      region: process.env.AWS_REGION || 'ap-southeast-1',
      endpoint: process.env.STORAGE_ENDPOINT,
      // https://endpoint/bucket/key — works with R2, Supabase and MinIO.
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }
  return { sdk, s3: s3Client };
}

// Without a content type the phone downloads the file instead of showing it.
const CONTENT_TYPES = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.pdf': 'application/pdf',
};
function contentTypeOf(filename) {
  return CONTENT_TYPES[path.extname(filename).toLowerCase()] ?? 'application/octet-stream';
}

// The seed's sample files are part of the repository, so they are always on
// disk, even when uploads go to the cloud.
function isSampleFile(storedPath) {
  return String(storedPath).replace(/\\/g, '/').startsWith('uploads/samples/');
}

/** Short-lived cloud URL for one file (60 seconds). */
async function createCloudUrl(storedPath) {
  const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
  const { sdk, s3 } = getS3();
  return getSignedUrl(
    s3,
    new sdk.GetObjectCommand({ Bucket: process.env.STORAGE_BUCKET, Key: storedPath }),
    { expiresIn: 60 },
  );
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
    const { sdk, s3 } = getS3();
    await s3.send(new sdk.PutObjectCommand({
      Bucket: process.env.STORAGE_BUCKET,
      Key: safeName,
      Body: buffer,
      ContentType: contentTypeOf(safeName),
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
    const { sdk, s3 } = getS3();
    await s3.send(new sdk.DeleteObjectCommand({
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

module.exports = {
  save, remove, createSignedLink, resolveToken, createCloudUrl, isSampleFile, USE_S3, UPLOADS_DIR,
};
