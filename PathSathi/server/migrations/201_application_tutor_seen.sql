-- Migration 201: remember when a tutor has seen an accepted application
-- Owner: Argha (migrations 200-299)
--
-- Used by the tutor "accepted" notifications:
--   tutor_seen_at IS NULL     → the tutor has not seen this acceptance yet
--   tutor_seen_at has a time  → the tutor has seen it (notification hidden)
--
-- Only the tutor routes read or write this column. The student accept route
-- does not need to change: a newly accepted application simply starts NULL.
--
-- Safe to re-run: ADD COLUMN IF NOT EXISTS is idempotent.

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS tutor_seen_at TIMESTAMPTZ;
