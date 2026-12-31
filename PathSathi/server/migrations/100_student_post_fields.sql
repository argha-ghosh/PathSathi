ALTER TABLE tuition_posts
  ADD COLUMN IF NOT EXISTS number_of_students INT,
  ADD COLUMN IF NOT EXISTS tutor_gender       TEXT,
  ADD COLUMN IF NOT EXISTS teaching_method    TEXT,
  ADD COLUMN IF NOT EXISTS preferred_time    TEXT,
  ADD COLUMN IF NOT EXISTS division          TEXT,
  ADD COLUMN IF NOT EXISTS district          TEXT,
  ADD COLUMN IF NOT EXISTS max_salary        NUMERIC(10,2);
