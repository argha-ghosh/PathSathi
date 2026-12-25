-- Migration 100: add the student post-form fields to tuition_posts
-- Owner: Samiul (migrations 100-199)
--
-- The midterm post form collects more information than migration 001
-- stored. These columns are all nullable so existing seeded rows and the
-- Tutor module keep working unchanged.
--
-- Mapping from the form (client) to the database:
--   numberOfStudents → number_of_students
--   tutorGender      → tutor_gender
--   teachingMethod   → teaching_method
--   preferredTime    → preferred_time
--   division          → division
--   district          → district
--   maxSalary        → max_salary   (form minimum salary still goes to salary)
--
-- Safe to re-run: ADD COLUMN IF NOT EXISTS is idempotent.

ALTER TABLE tuition_posts
  ADD COLUMN IF NOT EXISTS number_of_students INT,
  ADD COLUMN IF NOT EXISTS tutor_gender       TEXT,
  ADD COLUMN IF NOT EXISTS teaching_method    TEXT,
  ADD COLUMN IF NOT EXISTS preferred_time    TEXT,
  ADD COLUMN IF NOT EXISTS division          TEXT,
  ADD COLUMN IF NOT EXISTS district          TEXT,
  ADD COLUMN IF NOT EXISTS max_salary        NUMERIC(10,2);
