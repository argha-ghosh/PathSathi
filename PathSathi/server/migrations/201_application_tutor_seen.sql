--   tutor_seen_at IS NULL     → the tutor has not seen this acceptance yet
--   tutor_seen_at has a time  → the tutor has seen it (notification hidden)

ALTER TABLE applications
  ADD COLUMN IF NOT EXISTS tutor_seen_at TIMESTAMPTZ;
