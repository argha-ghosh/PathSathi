-- Migration 103_a: put tuition_posts.subject back if it is missing
--
-- Our shared database once ran a different version of migration 103
-- (103_post_subjects_array.sql). It added the subjects list but deleted the
-- old subject column, and the server and 103_post_subjects.sql need it.
--
-- The "a" in the name makes this file run before 103_post_subjects.sql.
-- A database that still has the subject column is not changed.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'tuition_posts' AND column_name = 'subject'
  ) THEN
    ALTER TABLE tuition_posts ADD COLUMN subject TEXT;
    -- The first subject of the list goes back into the old column.
    UPDATE tuition_posts SET subject = subjects[1];
    ALTER TABLE tuition_posts
      ALTER COLUMN subject SET NOT NULL,
      ALTER COLUMN subjects DROP DEFAULT;
  END IF;
END $$;
