-- Migration 103: a tuition post can ask for more than one subject
--
-- Before: tuition_posts.subject  TEXT    (one subject only)
-- Now:    tuition_posts.subjects TEXT[]  (one or more subjects)
--
-- Every old post keeps its subject: it is copied into the new list.
-- The old subject column stays and holds the first subject of the list,
-- so an app that was installed before this change still works.

ALTER TABLE tuition_posts
  ADD COLUMN IF NOT EXISTS subjects TEXT[];

UPDATE tuition_posts
SET subjects = ARRAY[subject]
WHERE subjects IS NULL;

ALTER TABLE tuition_posts
  ALTER COLUMN subjects SET NOT NULL,
  ADD CONSTRAINT tuition_posts_subjects_not_empty CHECK (cardinality(subjects) >= 1);
