-- Migration 102: add optional profile photo to users
-- Owner: Samiul (migrations 100-199)
--
-- Stores the photo as a base64 data URI (e.g. "data:image/jpeg;base64,...")
-- so no separate file storage is needed. The column is nullable — existing
-- users simply have no photo and the app falls back to initials.
--
-- Safe to re-run: ADD COLUMN IF NOT EXISTS is idempotent.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS photo TEXT;
