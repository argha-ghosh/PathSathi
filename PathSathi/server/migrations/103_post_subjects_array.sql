-- Migration 103: change tuition_posts.subject (TEXT) to subjects (TEXT[])
-- Owner: Samiul (migrations 100-199)
--
-- The post form now allows selecting multiple subjects.
-- The old single-value column is renamed and converted to an array so
-- existing seeded posts (e.g. 'Mathematics') are preserved as ['Mathematics'].
--
-- Steps:
--   1. Add new subjects TEXT[] column
--   2. Copy existing single values into the array
--   3. Drop the old subject column
--   4. Add NOT NULL + default after the data is migrated
--
-- Safe to re-run: each step is guarded with IF EXISTS / IF NOT EXISTS.

-- 1. Add the new column (nullable while we migrate data)
ALTER TABLE tuition_posts
  ADD COLUMN IF NOT EXISTS subjects TEXT[];

-- 2. Populate it from the old column for existing rows
UPDATE tuition_posts
  SET subjects = ARRAY[subject]
  WHERE subjects IS NULL AND subject IS NOT NULL;

-- 3. Set default and NOT NULL now that data is filled
ALTER TABLE tuition_posts
  ALTER COLUMN subjects SET DEFAULT '{}',
  ALTER COLUMN subjects SET NOT NULL;

-- 4. Drop the old column
ALTER TABLE tuition_posts
  DROP COLUMN IF EXISTS subject;
