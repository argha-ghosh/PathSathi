-- Migration 200: add structured profile fields to tutor_profiles
-- Owner: Argha (migrations 200-299)
--
-- Adds three nullable columns so the tutor module can store university,
-- department and study year as discrete values instead of burying them
-- in the free-text 'education' column.
--
-- The existing 'education' column is kept and kept in sync by the PUT
-- /api/tutors/me/profile route, because the student-facing screens read
-- tutor_profiles.education directly.
--
-- Safe to re-run: ALTER TABLE ... ADD COLUMN IF NOT EXISTS is idempotent.

ALTER TABLE tutor_profiles
  ADD COLUMN IF NOT EXISTS university  TEXT,
  ADD COLUMN IF NOT EXISTS department  TEXT,
  ADD COLUMN IF NOT EXISTS study_year  TEXT;
