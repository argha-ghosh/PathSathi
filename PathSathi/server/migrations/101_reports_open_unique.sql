-- Migration 101: partial UNIQUE index on reports to enforce one open report
-- per reporter per target.
-- Owner: Samiul (migrations 100-199)
--
-- A student may only have ONE open report against the same target at a time.
-- Once that report is actioned, dismissed or escalated, they may submit again.
--
-- Using a partial index (WHERE status = 'open') rather than a table-level
-- UNIQUE constraint so the multiple historical (non-open) reports for the
-- same pair are allowed.
--
-- Safe to re-run: CREATE UNIQUE INDEX IF NOT EXISTS is idempotent.

CREATE UNIQUE INDEX IF NOT EXISTS reports_one_open_per_target
  ON reports (reporter_id, target_type, target_id)
  WHERE status = 'open';
