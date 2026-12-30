-- The existing 'education' column is kept and kept in sync by the PUT
-- /api/tutors/me/profile route, because the student-facing screens read
-- tutor_profiles.education directly.

ALTER TABLE tutor_profiles
  ADD COLUMN IF NOT EXISTS university  TEXT,
  ADD COLUMN IF NOT EXISTS department  TEXT,
  ADD COLUMN IF NOT EXISTS study_year  TEXT;
