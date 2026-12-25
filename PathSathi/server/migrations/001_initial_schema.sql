-- Migration 001: initial schema
-- All 14 core tables for PathSathi.
-- Ranges reserved:
--   001–099  shared / starter (Argha)
--   100–199  Samiul
--   200–299  Argha feature work
--   300–399  Shanjidul
--   400–499  Safin

-- ── 1. users ─────────────────────────────────────────────────────
CREATE TABLE users (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT        NOT NULL,
  email         TEXT        NOT NULL UNIQUE,
  password_hash TEXT        NOT NULL,
  phone         TEXT,
  role          TEXT        NOT NULL DEFAULT 'student'
                            CHECK (role IN ('student', 'tutor', 'moderator', 'admin')),
  status        TEXT        NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'suspended', 'banned')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 2. tutor_profiles ────────────────────────────────────────────
CREATE TABLE tutor_profiles (
  id                  UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID    NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
  bio                 TEXT,
  education           TEXT,
  experience          TEXT,
  subjects            TEXT[]  NOT NULL DEFAULT '{}',
  class_levels        TEXT[]  NOT NULL DEFAULT '{}',
  areas               TEXT[]  NOT NULL DEFAULT '{}',
  expected_salary     NUMERIC(10,2),
  availability        TEXT,
  verification_status TEXT    NOT NULL DEFAULT 'pending'
                              CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  rejection_reason    TEXT,
  is_verified         BOOLEAN NOT NULL DEFAULT FALSE
);

-- ── 3. categories ────────────────────────────────────────────────
CREATE TABLE categories (
  id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('subject', 'class_level')),
  name TEXT NOT NULL,
  UNIQUE (type, name)
);

-- ── 4. tuition_posts ─────────────────────────────────────────────
CREATE TABLE tuition_posts (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title         TEXT        NOT NULL,
  subject       TEXT        NOT NULL,
  class_level   TEXT        NOT NULL,
  area          TEXT        NOT NULL,
  salary        NUMERIC(10,2) NOT NULL,
  days_per_week INT         NOT NULL CHECK (days_per_week BETWEEN 1 AND 7),
  details       TEXT,
  status        TEXT        NOT NULL DEFAULT 'open'
                            CHECK (status IN ('open', 'closed', 'removed')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 5. applications ──────────────────────────────────────────────
CREATE TABLE applications (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id    UUID        NOT NULL REFERENCES tuition_posts (id) ON DELETE CASCADE,
  tutor_id   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  message    TEXT,
  status     TEXT        NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (post_id, tutor_id)
);

-- ── 6. reviews ───────────────────────────────────────────────────
CREATE TABLE reviews (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  student_id UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  rating     INT         NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tutor_id, student_id)
);

-- ── 7. saved_tutors ──────────────────────────────────────────────
CREATE TABLE saved_tutors (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  tutor_id   UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, tutor_id)
);

-- ── 8. reports ───────────────────────────────────────────────────
CREATE TABLE reports (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  target_type TEXT        NOT NULL CHECK (target_type IN ('post', 'user')),
  target_id   UUID        NOT NULL,
  reason      TEXT        NOT NULL,
  details     TEXT,
  status      TEXT        NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'actioned', 'dismissed', 'escalated')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 9. warnings ──────────────────────────────────────────────────
CREATE TABLE warnings (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  moderator_id UUID        NOT NULL REFERENCES users (id),
  reason       TEXT        NOT NULL,
  severity     TEXT        NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  status       TEXT        NOT NULL DEFAULT 'active'
                           CHECK (status IN ('active', 'revoked')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 10. tutor_documents ──────────────────────────────────────────
CREATE TABLE tutor_documents (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id       UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  doc_type       TEXT        NOT NULL CHECK (doc_type IN ('nid', 'student_id', 'certificate')),
  file_path      TEXT        NOT NULL,
  status         TEXT        NOT NULL DEFAULT 'pending'
                             CHECK (status IN ('pending', 'approved', 'rejected')),
  review_comment TEXT,
  reviewed_by    UUID        REFERENCES users (id),
  uploaded_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 11. tutor_preferences ────────────────────────────────────────
CREATE TABLE tutor_preferences (
  tutor_id     UUID    PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  subjects     TEXT[]  NOT NULL DEFAULT '{}',
  class_levels TEXT[]  NOT NULL DEFAULT '{}',
  areas        TEXT[]  NOT NULL DEFAULT '{}',
  min_salary   NUMERIC(10,2),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 12. moderation_actions ───────────────────────────────────────
CREATE TABLE moderation_actions (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  moderator_id UUID        NOT NULL REFERENCES users (id),
  action       TEXT        NOT NULL,
  target_type  TEXT        NOT NULL,
  target_id    UUID        NOT NULL,
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 13. escalations ──────────────────────────────────────────────
CREATE TABLE escalations (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  report_id   UUID        REFERENCES reports (id) ON DELETE SET NULL,
  source      TEXT        NOT NULL CHECK (source IN ('auto', 'moderator')),
  reason      TEXT        NOT NULL,
  status      TEXT        NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'resolved')),
  resolution  TEXT,
  note        TEXT,
  resolved_by UUID        REFERENCES users (id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 14. announcements ────────────────────────────────────────────
CREATE TABLE announcements (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id   UUID        NOT NULL REFERENCES users (id),
  title      TEXT        NOT NULL,
  body       TEXT        NOT NULL,
  audience   TEXT        NOT NULL CHECK (audience IN ('all', 'student', 'tutor')),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
