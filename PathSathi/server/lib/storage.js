'use strict';

const path   = require('path');
const fs     = require('fs');
const crypto = require('crypto');

// Signed-link store: token → { filePath, expiresAt }
// In production you'd use Redis or sign the path with HMAC instead.
const TOKEN_STORE = new Map();
const TOKEN_TTL_MS = 15 * 60 * 1000;

const USE_S3 = !!(process.env.STORAGE_BUCKET && process.env.STORAGE_ENDPOINT);

const UPLOADS_DIR = path.join(__dirname, '../uploads');
if (!USE_S3) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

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

async function createCloudUrl(storedPath) {
  const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
  const { sdk, s3 } = getS3();
  return getSignedUrl(
    s3,
    new sdk.GetObjectCommand({ Bucket: process.env.STORAGE_BUCKET, Key: storedPath }),
    { expiresIn: 60 },
  );
}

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
    return safeName;
  }

  const dest = path.join(UPLOADS_DIR, safeName);
  fs.writeFileSync(dest, buffer);
  return `uploads/${safeName}`;
}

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

function createSignedLink(storedPath) {
  const token = crypto.randomBytes(24).toString('hex');
  TOKEN_STORE.set(token, {
    filePath: storedPath,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  });

  setTimeout(() => TOKEN_STORE.delete(token), TOKEN_TTL_MS + 1000);

  return token;
}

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
